/** Readiness endpoint reports configuration presence without exposing secret values. */
export default function handler(_req: any, res: any) {
  const checks = {
    databaseUrl: Boolean(process.env.DATABASE_URL?.trim()),
    appOrigin: Boolean(process.env.APP_ORIGIN?.trim()),
    appUrl: Boolean(process.env.APP_URL?.trim()),
    transactionalEmail: Boolean(
      process.env.RESEND_API_KEY?.trim() && process.env.EMAIL_FROM?.trim()
    ),
    mfaEncryptionKey: /^[a-fA-F0-9]{64}$/.test(
      process.env.MFA_ENCRYPTION_KEY?.trim() ?? ""
    ),
    ballotEncryptionKey: /^[a-fA-F0-9]{64}$/.test(
      process.env.BALLOT_ENCRYPTION_KEY?.trim() ?? ""
    ),
    ballotIntegrityKey: /^[a-fA-F0-9]{64}$/.test(
      process.env.BALLOT_INTEGRITY_KEY?.trim() ?? ""
    ),
  };

  const missing = Object.entries(checks)
    .filter(([, configured]) => !configured)
    .map(([name]) => name);

  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");

  return res.status(missing.length === 0 ? 200 : 503).json({
    status: missing.length === 0 ? "ready" : "not_ready",
    service: "smartvote-platform",
    checks,
    missing,
    note: "This endpoint checks configuration presence only; it does not verify database connectivity or email delivery.",
  });
}
