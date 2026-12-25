export type RuntimeEnvironment = Record<string, string | undefined>;

function parseUrl(value: string | undefined): URL | null {
  if (!value?.trim()) return null;
  try {
    return new URL(value.trim());
  } catch {
    return null;
  }
}

function isPostgresUrl(value: string | undefined): boolean {
  const parsed = parseUrl(value);
  return Boolean(
    parsed &&
    (parsed.protocol === "postgres:" || parsed.protocol === "postgresql:") &&
    parsed.hostname &&
    parsed.hostname.toLowerCase() !== "host" &&
    !(parsed.username.toLowerCase() === "user" && parsed.password.toLowerCase() === "password") &&
    !/[<>{}]/.test(value ?? ""),
  );
}

function isHexKey(value: string | undefined): boolean {
  return /^[a-fA-F0-9]{64}$/.test(value?.trim() ?? "");
}

/**
 * Checks whether required production configuration is present and internally
 * consistent. This deliberately does not expose secret values or test providers.
 */
export function inspectRuntimeConfiguration(env: RuntimeEnvironment) {
  const appUrl = parseUrl(env.APP_URL);
  const appOrigin = parseUrl(env.APP_ORIGIN);
  const encryptionKey = env.BALLOT_ENCRYPTION_KEY?.trim() ?? "";
  const integrityKey = env.BALLOT_INTEGRITY_KEY?.trim() ?? "";

  const checks = {
    productionMode: env.NODE_ENV?.trim() === "production",
    databaseUrl: isPostgresUrl(env.DATABASE_URL),
    appUrlHttps: appUrl?.protocol === "https:",
    appOriginHttps: appOrigin?.protocol === "https:",
    applicationOriginsMatch: Boolean(appUrl && appOrigin && appUrl.origin === appOrigin.origin),
    transactionalEmailConfigured: Boolean(
      env.RESEND_API_KEY?.trim() && env.EMAIL_FROM?.trim() && appUrl?.protocol === "https:",
    ),
    mfaEncryptionKey: isHexKey(env.MFA_ENCRYPTION_KEY),
    ballotEncryptionKey: isHexKey(encryptionKey),
    ballotIntegrityKey: isHexKey(integrityKey),
    ballotKeysAreDistinct: isHexKey(encryptionKey) && isHexKey(integrityKey) &&
      encryptionKey.toLowerCase() !== integrityKey.toLowerCase(),
    adminMfaRequired: env.REQUIRE_ADMIN_MFA?.trim().toLowerCase() === "true",
  };

  const missing = Object.entries(checks)
    .filter(([, configured]) => !configured)
    .map(([name]) => name);

  return { checks, missing };
}
