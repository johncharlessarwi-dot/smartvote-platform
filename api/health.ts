/** Public, non-sensitive platform health endpoint. */
export default function handler(_req: any, res: any) {
  res.setHeader("Cache-Control", "no-store");
  return res.status(200).json({
    status: "ok",
    service: "smartvote-platform",
    runtime: "vercel",
  });
}
