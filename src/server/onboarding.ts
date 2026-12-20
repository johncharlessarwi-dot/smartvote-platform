import { createHash, randomBytes } from "node:crypto";
import { Router, type Request, type Response } from "express";
import type { OrganizationType } from "@prisma/client";
import { databaseConfigured, prisma } from "./db";
import { hashPassword, validatePasswordPolicy } from "./password";
import { buildVerificationEmail, emailDeliveryConfigured, sendTransactionalEmail } from "./mailer";
import { requireTrustedOrigin } from "./auth";

const router = Router();
const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;
const RATE_WINDOW_MS = 60 * 60 * 1000;

function bodyRecord(body: unknown): Record<string, unknown> | null {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return null;
  return body as Record<string, unknown>;
}

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function validEmail(value: unknown): value is string {
  return typeof value === "string" && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function validSlug(value: unknown): value is string {
  return typeof value === "string" && /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(value);
}

function uniqueConstraint(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

async function consumePublicAttempt(key: string, limit: number): Promise<boolean> {
  const keyHash = sha256(key);
  const resetAt = new Date(Date.now() + RATE_WINDOW_MS);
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

function rateLimitKey(req: Request, action: string): string {
  // Do not trust forwarded IP headers unless a separately reviewed proxy trust policy is configured.
  return `${action}:${req.ip ?? req.socket.remoteAddress ?? "unknown"}`;
}

router.post("/organizations/register", requireTrustedOrigin, async (req: Request, res: Response) => {
  if (!databaseConfigured) {
    res.status(503).json({ error: "Organization registration requires a configured PostgreSQL database and applied migrations." });
    return;
  }
  if (!emailDeliveryConfigured()) {
    res.status(503).json({ error: "Organization registration is temporarily unavailable until transactional email is configured." });
    return;
  }

  const body = bodyRecord(req.body);
  const organizationName = typeof body?.organizationName === "string" ? body.organizationName.trim() : "";
  const organizationSlug = typeof body?.organizationSlug === "string" ? body.organizationSlug.trim().toLowerCase() : "";
  const organizationType = typeof body?.organizationType === "string" ? body.organizationType.toUpperCase() : "";
  const fullName = typeof body?.fullName === "string" ? body.fullName.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (
    organizationName.length < 2 || organizationName.length > 120 ||
    !validSlug(organizationSlug) ||
    !["UNIVERSITY", "COMPANY", "NGO", "OTHER"].includes(organizationType) ||
    fullName.length < 2 || fullName.length > 120 ||
    !validEmail(email) ||
    !validatePasswordPolicy(password)
  ) {
    res.status(400).json({ error: "Provide a valid organization name, URL slug, organization type, owner name, email and a 12–256 character password." });
    return;
  }

  try {
    if (!(await consumePublicAttempt(rateLimitKey(req, "organization-signup"), 5))) {
      res.status(429).json({ error: "Too many organization registration attempts. Try again later." });
      return;
    }

    const token = randomBytes(32).toString("base64url");
    const tokenHash = sha256(token);
    const passwordHash = await hashPassword(password);
    const created = await prisma.$transaction(async (transaction) => {
      const organization = await transaction.organization.create({
        data: {
          name: organizationName,
          slug: organizationSlug,
          type: organizationType as OrganizationType,
          contactEmail: email,
          status: "PENDING_VERIFICATION",
        },
        select: { id: true, name: true, slug: true },
      });
      const user = await transaction.user.create({
        data: {
          fullName,
          email,
          passwordHash,
        },
        select: { id: true },
      });
      await transaction.membership.create({
        data: { userId: user.id, organizationId: organization.id, role: "OWNER", status: "ACTIVE" },
      });
      await transaction.subscription.create({
        data: { organizationId: organization.id, plan: "FREE", status: "TRIALING" },
      });
      await transaction.emailVerificationToken.create({
        data: { userId: user.id, tokenHash, expiresAt: new Date(Date.now() + VERIFICATION_TTL_MS) },
      });
      await transaction.auditLog.create({
        data: {
          organizationId: organization.id,
          userId: user.id,
          action: "ORGANIZATION_SIGNUP_REQUESTED",
          targetType: "Organization",
          targetId: organization.id,
          metadata: { organizationSlug },
        },
      });
      return { organization, user };
    });

    try {
      await sendTransactionalEmail(buildVerificationEmail(email, token));
    } catch {
      console.error("SmartVote organization verification email delivery failed.");
      res.status(503).json({
        error: "The organization account was created but its verification email could not be delivered. Retry verification after checking the email service configuration.",
        code: "VERIFICATION_DELIVERY_FAILED",
      });
      return;
    }

    res.status(202).json({
      message: "Organization created. Check the owner email for a one-time verification link before signing in.",
      organization: created.organization,
      verificationExpiresInHours: 24,
    });
  } catch (error) {
    if (uniqueConstraint(error)) {
      res.status(409).json({ error: "The organization slug or owner email is already registered." });
      return;
    }
    console.error("SmartVote organization registration failed.");
    res.status(503).json({ error: "Organization registration could not be completed. Please retry." });
  }
});

router.post("/auth/verification/resend", requireTrustedOrigin, async (req: Request, res: Response) => {
  if (!databaseConfigured || !emailDeliveryConfigured()) {
    res.status(503).json({ error: "Email verification is temporarily unavailable." });
    return;
  }

  const body = bodyRecord(req.body);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const organizationSlug = typeof body?.organizationSlug === "string" ? body.organizationSlug.trim().toLowerCase() : "";
  if (!validEmail(email) || !validSlug(organizationSlug)) {
    res.status(400).json({ error: "Enter a valid email and organization slug." });
    return;
  }

  try {
    if (!(await consumePublicAttempt(rateLimitKey(req, "verification-resend"), 5))) {
      res.status(429).json({ error: "Too many verification requests. Try again later." });
      return;
    }

    const membership = await prisma.membership.findFirst({
      where: {
        role: "OWNER",
        status: "ACTIVE",
        organization: { is: { slug: organizationSlug, status: "PENDING_VERIFICATION" } },
        user: { is: { email, emailVerifiedAt: null, disabledAt: null } },
      },
      select: { userId: true, user: { select: { email: true } } },
    });

    if (membership) {
      const token = randomBytes(32).toString("base64url");
      await prisma.$transaction(async (transaction) => {
        await transaction.emailVerificationToken.deleteMany({ where: { userId: membership.userId } });
        await transaction.emailVerificationToken.create({
          data: {
            userId: membership.userId,
            tokenHash: sha256(token),
            expiresAt: new Date(Date.now() + VERIFICATION_TTL_MS),
          },
        });
      });
      await sendTransactionalEmail(buildVerificationEmail(membership.user.email, token));
    }

    res.status(202).json({ message: "If an unverified owner account matches those details, a verification email will be sent." });
  } catch {
    res.status(503).json({ error: "Verification email could not be sent. Please retry later." });
  }
});

router.post("/auth/verify-email", requireTrustedOrigin, async (req: Request, res: Response) => {
  if (!databaseConfigured) {
    res.status(503).json({ error: "Email verification requires configured database storage." });
    return;
  }

  const body = bodyRecord(req.body);
  const token = typeof body?.token === "string" ? body.token.trim() : "";
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) {
    res.status(400).json({ error: "A valid verification token is required." });
    return;
  }

  try {
    const tokenHash = sha256(token);
    const existing = await prisma.emailVerificationToken.findUnique({
      where: { tokenHash },
      select: { id: true, userId: true, expiresAt: true },
    });
    if (!existing) {
      res.status(404).json({ error: "Verification link is invalid or has already been used." });
      return;
    }
    if (existing.expiresAt <= new Date()) {
      await prisma.emailVerificationToken.deleteMany({ where: { id: existing.id } });
      res.status(410).json({ error: "Verification link has expired. Request a new one." });
      return;
    }

    const verified = await prisma.$transaction(async (transaction) => {
      const claimed = await transaction.emailVerificationToken.deleteMany({
        where: { id: existing.id, tokenHash, expiresAt: { gt: new Date() } },
      });
      if (claimed.count !== 1) return false;

      await transaction.user.update({
        where: { id: existing.userId },
        data: { emailVerifiedAt: new Date() },
      });
      await transaction.emailVerificationToken.deleteMany({ where: { userId: existing.userId } });
      const membership = await transaction.membership.findFirst({
        where: { userId: existing.userId, role: "OWNER", status: "ACTIVE" },
        select: { organizationId: true },
      });
      if (membership) {
        await transaction.organization.updateMany({
          where: { id: membership.organizationId, status: "PENDING_VERIFICATION" },
          data: { status: "ACTIVE" },
        });
      }
      await transaction.auditLog.create({
        data: {
          organizationId: membership?.organizationId ?? null,
          userId: existing.userId,
          action: "EMAIL_VERIFIED",
          targetType: "User",
          targetId: existing.userId,
        },
      });
      return true;
    });

    if (!verified) {
      res.status(409).json({ error: "Verification link has already been used or expired." });
      return;
    }
    res.status(200).json({ verified: true, message: "Email verified. You can now sign in to your organization." });
  } catch {
    res.status(503).json({ error: "Email verification could not be completed. Please retry." });
  }
});

export { router as onboardingRouter };
