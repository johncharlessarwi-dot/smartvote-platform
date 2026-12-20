import { createHash } from "node:crypto";
import { Router, type RequestHandler, type Response } from "express";
import { prisma } from "./db";
import {
  requireSession,
  requireTrustedOrigin,
  type AuthenticatedRequest,
} from "./auth";
import {
  consumeTotpCodeForUser,
  encryptMfaSecret,
  generateRecoveryCodes,
  generateTotpSecret,
  hashRecoveryCode,
  mfaEncryptionConfigured,
  totpProvisioningUri,
  verifyMfaCodeForUser,
} from "./mfa";

const router = Router();
router.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

const requireMfaManager: RequestHandler = async (req, res, next) => {
  const auth = (req as AuthenticatedRequest).authContext;
  if (!auth) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }
  try {
    const membership = await prisma.membership.findFirst({
      where: {
        userId: auth.userId,
        organizationId: auth.activeOrganizationId,
        status: "ACTIVE",
        role: { in: ["OWNER", "ADMIN"] },
        organization: { is: { status: "ACTIVE" } },
      },
      select: { role: true },
    });
    if (!membership) {
      res.status(403).json({ error: "Only an active organization OWNER or ADMIN can manage MFA." });
      return;
    }
    next();
  } catch {
    res.status(503).json({ error: "MFA authorization is temporarily unavailable." });
  }
};

async function consumeMfaAttempt(userId: string, ip: string): Promise<boolean> {
  const keyHash = createHash("sha256").update(`mfa:${userId}:${ip}`).digest("hex");
  const resetAt = new Date(Date.now() + 15 * 60 * 1000);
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
  return (rows[0]?.count ?? 6) <= 5;
}

function authContext(req: AuthenticatedRequest) {
  return req.authContext!;
}

function bodyRecord(body: unknown): Record<string, unknown> | null {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return null;
  return body as Record<string, unknown>;
}

router.get("/auth/mfa/status", requireSession, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: authContext(req).userId },
      select: { mfaEnabled: true },
    });
    if (!user) {
      res.status(404).json({ error: "Account not found." });
      return;
    }
    res.json({
      enabled: user.mfaEnabled,
      requiredForAdminActions: process.env.REQUIRE_ADMIN_MFA === "true",
      setupAvailable: mfaEncryptionConfigured(),
    });
  } catch {
    res.status(503).json({ error: "MFA status is temporarily unavailable." });
  }
});

router.post(
  "/auth/mfa/setup",
  requireTrustedOrigin,
  requireSession,
  requireMfaManager,
  async (req: AuthenticatedRequest, res: Response) => {
    if (!mfaEncryptionConfigured()) {
      res.status(503).json({ error: "MFA_ENCRYPTION_KEY must be configured before enabling MFA." });
      return;
    }
    try {
      const context = authContext(req);
      if (!(await consumeMfaAttempt(context.userId, req.ip ?? "unknown"))) {
        res.status(429).json({ error: "Too many MFA setup attempts. Try again after 15 minutes." });
        return;
      }
      const userId = context.userId;
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { email: true, mfaEnabled: true },
      });
      if (!user) {
        res.status(404).json({ error: "Account not found." });
        return;
      }
      if (user.mfaEnabled) {
        res.status(409).json({ error: "MFA is already enabled. Disable it before starting a new setup." });
        return;
      }

      const secret = generateTotpSecret();
      const encrypted = encryptMfaSecret(secret);
      await prisma.$transaction(async (transaction) => {
        await transaction.user.update({
          where: { id: userId },
          data: { mfaSecretEncrypted: encrypted },
        });
        await transaction.mfaRecoveryCode.deleteMany({ where: { userId } });
        await transaction.auditLog.create({
          data: {
            organizationId: authContext(req).activeOrganizationId,
            userId,
            action: "MFA_SETUP_STARTED",
            targetType: "User",
            targetId: userId,
          },
        });
      });

      res.status(201).json({
        secret,
        otpauthUri: totpProvisioningUri(user.email, secret),
        algorithm: "SHA1",
        digits: 6,
        periodSeconds: 30,
        message: "Add this secret to an authenticator app, then verify a current six-digit code to enable MFA. The secret is shown only in this setup response.",
      });
    } catch {
      res.status(503).json({ error: "MFA setup could not be started." });
    }
  },
);

router.post(
  "/auth/mfa/enable",
  requireTrustedOrigin,
  requireSession,
  requireMfaManager,
  async (req: AuthenticatedRequest, res: Response) => {
    const body = bodyRecord(req.body);
    const code = typeof body?.code === "string" ? body.code.trim() : "";
    if (!/^\d{6}$/.test(code)) {
      res.status(400).json({ error: "Enter the current six-digit authenticator code." });
      return;
    }

    try {
      const context = authContext(req);
      if (!(await consumeMfaAttempt(context.userId, req.ip ?? "unknown"))) {
        res.status(429).json({ error: "Too many MFA verification attempts. Try again after 15 minutes." });
        return;
      }
      const user = await prisma.user.findUnique({
        where: { id: context.userId },
        select: { mfaEnabled: true, mfaSecretEncrypted: true },
      });
      if (!user || !user.mfaSecretEncrypted) {
        res.status(409).json({ error: "Start MFA setup before enabling it." });
        return;
      }
      if (user.mfaEnabled) {
        res.status(409).json({ error: "MFA is already enabled." });
        return;
      }
      if (!(await consumeTotpCodeForUser(context.userId, user.mfaSecretEncrypted, code, false))) {
        res.status(401).json({ error: "Authenticator code is invalid or expired." });
        return;
      }

      const recoveryCodes = generateRecoveryCodes();
      await prisma.$transaction(async (transaction) => {
        await transaction.user.update({
          where: { id: context.userId },
          data: { mfaEnabled: true },
        });
        await transaction.mfaRecoveryCode.deleteMany({ where: { userId: context.userId } });
        await transaction.mfaRecoveryCode.createMany({
          data: recoveryCodes.map((recoveryCode) => ({
            userId: context.userId,
            codeHash: hashRecoveryCode(recoveryCode),
          })),
        });
        await transaction.session.updateMany({
          where: {
            userId: context.userId,
            revokedAt: null,
            id: { not: context.sessionId },
          },
          data: { revokedAt: new Date() },
        });
        await transaction.auditLog.create({
          data: {
            organizationId: context.activeOrganizationId,
            userId: context.userId,
            action: "MFA_ENABLED",
            targetType: "User",
            targetId: context.userId,
          },
        });
      });

      res.json({
        enabled: true,
        recoveryCodes,
        message: "MFA enabled. Save these recovery codes now; they are shown only once. Other active sessions have been revoked.",
      });
    } catch {
      res.status(503).json({ error: "MFA could not be enabled." });
    }
  },
);

router.post(
  "/auth/mfa/disable",
  requireTrustedOrigin,
  requireSession,
  requireMfaManager,
  async (req: AuthenticatedRequest, res: Response) => {
    const body = bodyRecord(req.body);
    const code = typeof body?.code === "string" ? body.code.trim() : "";
    if (!code) {
      res.status(400).json({ error: "Enter a current authenticator code or unused recovery code." });
      return;
    }

    try {
      const context = authContext(req);
      if (!(await consumeMfaAttempt(context.userId, req.ip ?? "unknown"))) {
        res.status(429).json({ error: "Too many MFA verification attempts. Try again after 15 minutes." });
        return;
      }
      const user = await prisma.user.findUnique({
        where: { id: context.userId },
        select: { mfaEnabled: true, mfaSecretEncrypted: true },
      });
      if (!user?.mfaEnabled) {
        res.status(409).json({ error: "MFA is not enabled." });
        return;
      }
      if (!(await verifyMfaCodeForUser(context.userId, user.mfaSecretEncrypted, code))) {
        res.status(401).json({ error: "Authenticator or recovery code is invalid." });
        return;
      }

      await prisma.$transaction(async (transaction) => {
        await transaction.user.update({
          where: { id: context.userId },
          data: { mfaEnabled: false, mfaSecretEncrypted: null },
        });
        await transaction.mfaRecoveryCode.deleteMany({ where: { userId: context.userId } });
        await transaction.auditLog.create({
          data: {
            organizationId: context.activeOrganizationId,
            userId: context.userId,
            action: "MFA_DISABLED",
            targetType: "User",
            targetId: context.userId,
          },
        });
      });

      res.json({ enabled: false, message: "MFA disabled for this account." });
    } catch {
      res.status(503).json({ error: "MFA could not be disabled." });
    }
  },
);

export { router as mfaRouter };
