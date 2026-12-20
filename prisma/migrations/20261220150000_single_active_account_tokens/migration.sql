DELETE FROM "EmailVerificationToken" older
USING "EmailVerificationToken" newer
WHERE older."userId" = newer."userId"
  AND (
    older."createdAt" < newer."createdAt"
    OR (older."createdAt" = newer."createdAt" AND older."id" < newer."id")
  );

DELETE FROM "PasswordResetToken" older
USING "PasswordResetToken" newer
WHERE older."userId" = newer."userId"
  AND (
    older."createdAt" < newer."createdAt"
    OR (older."createdAt" = newer."createdAt" AND older."id" < newer."id")
  );

DROP INDEX IF EXISTS "EmailVerificationToken_userId_expiresAt_idx";
DROP INDEX IF EXISTS "PasswordResetToken_userId_expiresAt_idx";

CREATE UNIQUE INDEX "EmailVerificationToken_userId_key" ON "EmailVerificationToken"("userId");
CREATE UNIQUE INDEX "PasswordResetToken_userId_key" ON "PasswordResetToken"("userId");
