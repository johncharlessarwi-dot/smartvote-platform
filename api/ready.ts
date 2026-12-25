import { getRuntimeReadiness } from "../src/server/readiness";

/** Production preflight: never returns secret values and never sends a test email. */
export default async function handler(_req: any, res: any) {
  const readiness = await getRuntimeReadiness();
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  return res.status(readiness.status === "ready" ? 200 : 503).json(readiness);
}
