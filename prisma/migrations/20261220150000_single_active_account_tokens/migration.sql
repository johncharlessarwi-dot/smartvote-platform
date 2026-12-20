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

CREATE UNIQUE INDEX "EmailVerificationToken_userId_key" ON "EmailVerificationToken"("userId");
CREATE UNIQUE INDEX "PasswordResetToken_userId_key" ON "PasswordResetToken"("userId");
