import { inspectRuntimeConfiguration, type RuntimeEnvironment } from "../config/runtime-readiness";
import { databaseConfigured, prisma } from "./db";

export async function getRuntimeReadiness(env: RuntimeEnvironment = process.env) {
  const configuration = inspectRuntimeConfiguration(env);
  let databaseConnectivity = false;

  if (databaseConfigured && configuration.checks.databaseUrl) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      databaseConnectivity = true;
    } catch {
      databaseConnectivity = false;
    }
  }

  const checks = { ...configuration.checks, databaseConnectivity };
  const missing = Object.entries(checks)
    .filter(([, configured]) => !configured)
    .map(([name]) => name);

  return {
    status: missing.length === 0 ? "ready" : "not_ready",
    service: "smartvote-platform",
    checks,
    missing,
    note: "Database connectivity is tested. Email credentials are checked for presence only; no test email is sent. This check does not certify election security or ballot secrecy.",
  } as const;
}
