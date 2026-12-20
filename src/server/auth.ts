import { createHash, randomBytes } from "node:crypto";
import { Router, type NextFunction, type Request, type Response, type RequestHandler } from "express";
import type { MembershipRole } from "@prisma/client";
import { databaseConfigured, prisma } from "./db";
import { verifyPassword } from "./password";
import { verifyMfaCodeForUser } from "./mfa";

const router = Router();
router.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_LIMIT = 10;
const SECURE_COOKIE = process.env.NODE_ENV !== "development";
const COOKIE_NAME = SECURE_COOKIE ? "__Host-smartvote_session" : "smartvote_session";

export type AuthenticatedRequest = Request & {
  authContext?: { userId: string; sessionId: string; activeOrganizationId: string };
  tenantRole?: MembershipRole;
};

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function readCookie(req: Request, name: string): string | null {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return null;

  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    if (part.slice(0, separator).trim() !== name) continue;
    try {
      return decodeURIComponent(part.slice(separator + 1).trim());
    } catch {
      return null;
    }
  }
  return null;
}

function writeSessionCookie(res: Response, token: string, maxAgeMs: number): void {
  const secure = SECURE_COOKIE ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${Math.floor(maxAgeMs / 1000)}${secure}`,
  );
}

function clearSessionCookie(res: Response): void {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure}`,
  );
}

function originIsTrusted(req: Request): boolean {
  const origin = req.get("origin");
  if (!origin) return false;

  try {
    const received = new URL(origin);
    const configured = process.env.APP_ORIGIN;
    if (configured) return received.origin === new URL(configured).origin;
    if (process.env.NODE_ENV !== "development") return false;
    return received.host === req.get("host");
  } catch {
    return false;
  }
}

export function requireTrustedOrigin(req: Request, res: Response, next: NextFunction): void {
  if (!originIsTrusted(req)) {
    res.status(403).json({ error: "Request origin is not allowed." });
    return;
  }
  next();
}

async function consumeLoginAttempt(key: string, limit = LOGIN_LIMIT): Promise<boolean> {
  const keyHash = sha256(key);
  const resetAt = new Date(Date.now() + LOGIN_WINDOW_MS);
  const rows = await prisma.$queryRaw<Array<{ count: number }>>`
    INSERT INTO "RateLimitBucket" ("keyHash", "count", "resetAt", "updatedAt")
    VALUES (${keyHash}, 1, ${resetAt}, NOW())
    ON CONFLICT ("keyHash") DO UPDATE SET
      "count" = CASE
        WHEN "RateLimitBucket"."resetAt" <= NOW() THEN 1
        ELSE "RateLimitBucket"."count" + 1
      END,
      "resetAt" = CASE
        WHEN "RateLimitBucket"."resetAt" <= NOW() THEN EXCLUDED."resetAt"
        ELSE "RateLimitBucket"."resetAt"
      END,
      "updatedAt" = NOW()
    RETURNING "count"
  `;
  return (rows[0]?.count ?? limit + 1) <= limit;
}

export async function requireSession(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  if (!databaseConfigured) {
    res.status(503).json({ error: "Authentication is unavailable until DATABASE_URL is configured and migrations are applied." });
    return;
  }

  const token = readCookie(req, COOKIE_NAME);
  if (!token || token.length < 32 || token.length > 128) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  try {
    const session = await prisma.session.findFirst({
      where: {
        tokenHash: sha256(token),
        revokedAt: null,
        expiresAt: { gt: new Date() },
        user: { is: { disabledAt: null } },
        organization: { is: { status: "ACTIVE" } },
      },
      select: { id: true, userId: true, activeOrganizationId: true },
    });

    if (!session) {
      clearSessionCookie(res);
      res.status(401).json({ error: "Session is invalid or expired." });
      return;
    }

    const activeMembership = await prisma.membership.findFirst({
      where: {
        userId: session.userId,
        organizationId: session.activeOrganizationId,
        status: "ACTIVE",
      },
      select: { id: true },
    });
    if (!activeMembership) {
      await prisma.session.update({ where: { id: session.id }, data: { revokedAt: new Date() } });
      clearSessionCookie(res);
      res.status(403).json({ error: "Active organization membership is required." });
      return;
    }

    req.authContext = { userId: session.userId, sessionId: session.id, activeOrganizationId: session.activeOrganizationId };
    next();
  } catch {
    res.status(503).json({ error: "Authentication storage is temporarily unavailable." });
  }
}

export function requireTenantRole(...allowedRoles: MembershipRole[]): RequestHandler {
  return async (req, res, next) => {
    const authenticated = (req as AuthenticatedRequest).authContext;
    if (!authenticated) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }

    try {
      const membership = await prisma.membership.findFirst({
        where: {
          userId: authenticated.userId,
          organizationId: authenticated.activeOrganizationId,
          status: "ACTIVE",
          organization: { is: { status: "ACTIVE" } },
        },
        select: { role: true, user: { select: { mfaEnabled: true } } },
      });

      if (!membership) {
        res.status(403).json({ error: "An active organization membership is required." });
        return;
      }
      if (!allowedRoles.includes(membership.role)) {
        res.status(403).json({ error: "Your organization role cannot perform this action." });
        return;
      }
      if (
        process.env.REQUIRE_ADMIN_MFA === "true" &&
        (membership.role === "OWNER" || membership.role === "ADMIN") &&
        !membership.user.mfaEnabled
      ) {
        res.status(403).json({
          code: "MFA_SETUP_REQUIRED",
          error: "Set up multi-factor authentication before using privileged organization actions.",
        });
        return;
      }

      (req as AuthenticatedRequest).tenantRole = membership.role;
      next();
    } catch {
      res.status(503).json({ error: "Organization authorization is temporarily unavailable." });
    }
  };
}

router.post("/auth/login", requireTrustedOrigin, async (req: Request, res: Response) => {
  if (!databaseConfigured) {
    res.status(503).json({ error: "Sign-in is unavailable until DATABASE_URL is configured and migrations are applied." });
    return;
  }

  const body = req.body as Record<string, unknown> | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const organizationSlug = typeof body?.organizationSlug === "string"
    ? body.organizationSlug.trim().toLowerCase()
    : "";

  if (
    !email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    !password || password.length > 256 ||
    !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(organizationSlug)
  ) {
    res.status(400).json({ error: "Enter a valid email, password and organization slug." });
    return;
  }

  try {
    const [emailAllowed, ipAllowed] = await Promise.all([
      consumeLoginAttempt(`email:${email}`),
      consumeLoginAttempt(`ip:${req.ip ?? "unknown"}`, 100),
    ]);
    if (!emailAllowed || !ipAllowed) {
      res.status(429).json({ error: "Too many sign-in attempts. Try again after 15 minutes." });
      return;
    }

    const membership = await prisma.membership.findFirst({
      where: {
        status: "ACTIVE",
        organization: { is: { slug: organizationSlug, status: "ACTIVE" } },
        user: { is: { email, disabledAt: null } },
      },
      include: {
        user: true,
        organization: { select: { id: true, name: true, slug: true } },
      },
    });

    if (
      !membership ||
      !membership.user.emailVerifiedAt ||
      !(await verifyPassword(password, membership.user.passwordHash))
    ) {
      res.status(401).json({ error: "Email, password or organization is incorrect, or the account is not verified." });
      return;
    }

    if (membership.user.mfaEnabled) {
      const mfaCode = typeof body?.mfaCode === "string" ? body.mfaCode.trim() : "";
      const validMfa = await verifyMfaCodeForUser(
        membership.userId,
        membership.user.mfaSecretEncrypted,
        mfaCode,
      );
      if (!validMfa) {
        res.status(401).json({
          code: "MFA_REQUIRED",
          error: mfaCode ? "Authenticator or recovery code is invalid." : "Enter your authenticator or recovery code.",
        });
        return;
      }
    }

    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    const session = await prisma.$transaction(async (transaction) => {
      const createdSession = await transaction.session.create({
        data: {
          userId: membership.userId,
          activeOrganizationId: membership.organizationId,
          tokenHash: sha256(token),
          expiresAt,
        },
      });

      await transaction.auditLog.create({
        data: {
          organizationId: membership.organizationId,
          userId: membership.userId,
          action: "AUTH_LOGIN",
          targetType: "Session",
          targetId: createdSession.id,
        },
      });
      return createdSession;
    });

    writeSessionCookie(res, token, SESSION_TTL_MS);
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json({
      user: {
        id: membership.user.id,
        fullName: membership.user.fullName,
        email: membership.user.email,
      },
      organization: membership.organization,
      role: membership.role,
      sessionExpiresAt: expiresAt.toISOString(),
    });
  } catch (error) {
    console.error("SmartVote sign-in failed:", error);
    res.status(503).json({ error: "Sign-in service is temporarily unavailable." });
  }
});

router.post("/auth/logout", requireTrustedOrigin, async (req: Request, res: Response) => {
  clearSessionCookie(res);
  if (!databaseConfigured) {
    res.status(503).json({ error: "Session storage is not configured." });
    return;
  }

  const token = readCookie(req, COOKIE_NAME);
  if (token) {
    try {
      const session = await prisma.session.findFirst({
        where: { tokenHash: sha256(token), revokedAt: null },
        select: { id: true, userId: true, activeOrganizationId: true },
      });

      if (session) {
        await prisma.$transaction(async (transaction) => {
          await transaction.session.update({
            where: { id: session.id },
            data: { revokedAt: new Date() },
          });
          await transaction.auditLog.create({
            data: {
              organizationId: session.activeOrganizationId,
              userId: session.userId,
              action: "AUTH_LOGOUT",
              targetType: "Session",
              targetId: session.id,
            },
          });
        });
      }
    } catch {
      res.status(503).json({ error: "Session revocation could not be confirmed. Please retry." });
      return;
    }
  }
  res.status(204).end();
});

router.get("/auth/me", requireSession, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.authContext!.userId },
      select: {
        id: true,
        fullName: true,
        email: true,
        memberships: {
          where: { organizationId: req.authContext!.activeOrganizationId, status: "ACTIVE", organization: { is: { status: "ACTIVE" } } },
          select: {
            role: true,
            organization: { select: { id: true, name: true, slug: true } },
          },
        },
      },
    });
    if (!user) {
      res.status(401).json({ error: "Account is unavailable." });
      return;
    }
    res.setHeader("Cache-Control", "no-store");
    res.json({ user: { id: user.id, fullName: user.fullName, email: user.email }, memberships: user.memberships });
  } catch {
    res.status(503).json({ error: "Account service is temporarily unavailable." });
  }
});

router.post("/tenant/context", requireTrustedOrigin, requireSession, async (req: AuthenticatedRequest, res: Response) => {
  const slug = req.get("x-organization-slug")?.trim().toLowerCase();
  if (!slug || !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(slug)) {
    res.status(400).json({ error: "A valid x-organization-slug header is required." });
    return;
  }

  try {
    const membership = await prisma.membership.findFirst({
      where: {
        userId: req.authContext!.userId,
        status: "ACTIVE",
        organization: { is: { slug, status: "ACTIVE" } },
      },
      select: {
        role: true,
        organization: { select: { id: true, name: true, slug: true, type: true } },
      },
    });

    if (!membership) {
      res.status(403).json({ error: "You do not have an active membership in this organization." });
      return;
    }

    await prisma.session.update({
      where: { id: req.authContext!.sessionId },
      data: { activeOrganizationId: membership.organization.id },
    });

    res.setHeader("Cache-Control", "no-store");
    res.json({ organization: membership.organization, role: membership.role });
  } catch {
    res.status(503).json({ error: "Tenant context is temporarily unavailable." });
  }
});

export { router as authRouter };
