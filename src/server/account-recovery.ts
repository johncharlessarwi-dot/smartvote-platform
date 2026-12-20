import { createHash, randomBytes } from "node:crypto";
import { Router, type Request, type Response } from "express";
import { databaseConfigured, prisma } from "./db";
import { hashPassword, validatePasswordPolicy } from "./password";
import { buildPasswordResetEmail, emailDeliveryConfigured, sendTransactionalEmail } from "./mailer";
import { requireTrustedOrigin } from "./auth";

const router = Router();
router.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

const RESET_TTL_MS = 30 * 60 * 1000;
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

router.post("/auth/password-reset/request", requireTrustedOrigin, async (req: Request, res: Response) => {
  if (!databaseConfigured || !emailDeliveryConfigured()) {
    res.status(503).json({ error: "Password recovery is temporarily unavailable." });
    return;
  }

  const body = bodyRecord(req.body);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!validEmail(email)) {
    res.status(400).json({ error: "Enter a valid email address." });
    return;
  }

  try {
    const ipAllowed = await consumePublicAttempt(`password-reset-ip:${req.ip ?? "unknown"}`, 20);
    const emailAllowed = await consumePublicAttempt(`password-reset-email:${sha256(email)}`, 3);
    if (!ipAllowed) {
      res.status(429).json({ error: "Too many password recovery requests. Try again later." });
      return;
    }

    // Email-specific throttling intentionally has the same 202 response as an unknown address.
    if (emailAllowed) {
      const user = await prisma.user.findFirst({
        where: { email, emailVerifiedAt: { not: null }, disabledAt: null },
        select: { id: true, email: true },
      });

      if (user) {
        const token = randomBytes(32).toString("base64url");
        await prisma.$transaction(async (transaction) => {
          await transaction.passwordResetToken.deleteMany({ where: { userId: user.id } });
          await transaction.passwordResetToken.create({
            data: {
              userId: user.id,
              tokenHash: sha256(token),
              expiresAt: new Date(Date.now() + RESET_TTL_MS),
            },
          });
        });

        try {
          await sendTransactionalEmail(buildPasswordResetEmail(user.email, token));
        } catch {
          console.error("SmartVote password reset email delivery failed.");
        }
      }
    }

    res.status(202).json({
      message: "If a verified SmartVote account matches that email, password reset instructions will be sent.",
    });
  } catch {
    res.status(503).json({ error: "Password recovery is temporarily unavailable." });
  }
});

router.post("/auth/password-reset/confirm", requireTrustedOrigin, async (req: Request, res: Response) => {
  if (!databaseConfigured) {
    res.status(503).json({ error: "Password recovery requires configured database storage." });
    return;
  }

  const body = bodyRecord(req.body);
  const token = typeof body?.token === "string" ? body.token.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token) || !validatePasswordPolicy(password)) {
    res.status(400).json({ error: "Provide a valid reset token and a 12–256 character password." });
    return;
  }

  try {
    const tokenHash = sha256(token);
    const existing = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      select: { id: true, userId: true, expiresAt: true },
    });
    if (!existing) {
      res.status(404).json({ error: "Password reset link is invalid or has already been used." });
      return;
    }
    if (existing.expiresAt <= new Date()) {
      await prisma.passwordResetToken.deleteMany({ where: { id: existing.id } });
      res.status(410).json({ error: "Password reset link has expired. Request a new one." });
      return;
    }

    const passwordHash = await hashPassword(password);
    const reset = await prisma.$transaction(async (transaction) => {
      const claimed = await transaction.passwordResetToken.deleteMany({
        where: { id: existing.id, tokenHash, expiresAt: { gt: new Date() } },
      });
      if (claimed.count !== 1) return false;

      const passwordUpdated = await transaction.user.updateMany({
        where: { id: existing.userId, disabledAt: null },
        data: { passwordHash },
      });
      if (passwordUpdated.count !== 1) return false;
      await transaction.passwordResetToken.deleteMany({ where: { userId: existing.userId } });
      await transaction.session.updateMany({
        where: { userId: existing.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      const membership = await transaction.membership.findFirst({
        where: { userId: existing.userId, status: "ACTIVE" },
        select: { organizationId: true },
      });
      await transaction.auditLog.create({
        data: {
          organizationId: membership?.organizationId ?? null,
          userId: existing.userId,
          action: "PASSWORD_RESET_COMPLETED",
          targetType: "User",
          targetId: existing.userId,
        },
      });
      return true;
    });

    if (!reset) {
      res.status(409).json({ error: "Password reset link has already been used or expired." });
      return;
    }

    res.status(200).json({
      reset: true,
      message: "Password updated. All previous sessions have been signed out; sign in with your new password.",
    });
  } catch {
    res.status(503).json({ error: "Password could not be updated. Please request a new reset link." });
  }
});

export { router as accountRecoveryRouter };
