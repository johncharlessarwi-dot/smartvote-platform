import { inspectRuntimeConfiguration, type RuntimeEnvironment } from "../config/runtime-readiness";
import { databaseConfigured, prisma } from "./db";

export async function getRuntimeReadiness(env: RuntimeEnvironment = process.env) {
  const configuration = inspectRuntimeConfiguration(env);
  let databaseConnectivity = false;
  let databaseMigrationsApplied = false;
  let databaseSchemaReady = false;

  if (databaseConfigured && configuration.checks.databaseUrl) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      databaseConnectivity = true;
    } catch {
      databaseConnectivity = false;
    }
  }

  if (databaseConnectivity) {
    try {
      const migrationRows = await prisma.$queryRaw<Array<{ total: number; unfinished: number }>>`
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (
            WHERE "finished_at" IS NULL AND "rolled_back_at" IS NULL
          )::int AS unfinished
        FROM "_prisma_migrations"
      `;
      databaseMigrationsApplied = (migrationRows[0]?.total ?? 0) > 0 &&
        (migrationRows[0]?.unfinished ?? 1) === 0;
    } catch {
      databaseMigrationsApplied = false;
    }

    try {
      const schemaRows = await prisma.$queryRaw<Array<Record<string, boolean>>>`
        SELECT
          to_regclass('"Organization"') IS NOT NULL AS organization,
          to_regclass('"User"') IS NOT NULL AS app_user,
          to_regclass('"Election"') IS NOT NULL AS election,
          to_regclass('"Ballot"') IS NOT NULL AS ballot,
          to_regclass('"VoterParticipation"') IS NOT NULL AS participation,
          to_regclass('"AuditLog"') IS NOT NULL AS audit_log,
          to_regclass('"RateLimitBucket"') IS NOT NULL AS rate_limit_bucket
      `;
      databaseSchemaReady = Boolean(schemaRows[0]) &&
        Object.values(schemaRows[0]).every(Boolean);
    } catch {
      databaseSchemaReady = false;
    }
  }

  const checks = {
    ...configuration.checks,
    databaseConnectivity,
    databaseMigrationsApplied,
    databaseSchemaReady,
  };
  const missing = Object.entries(checks)
    .filter(([, configured]) => !configured)
    .map(([name]) => name);

  return {
    status: missing.length === 0 ? "ready" : "not_ready",
    service: "smartvote-platform",
    checks,
    missing,
    note: "Database connectivity, migration history and core schema tables are checked. Email credentials are checked for presence only; no test email is sent. This check does not certify election security or ballot secrecy.",
  } as const;
}
