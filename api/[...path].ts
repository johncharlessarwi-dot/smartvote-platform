/** Invoke the shared Express application and report initialization failures safely. */
export default async function handler(req: any, res: any) {
  try {
    const { default: app } = await import("../server.ts");
    return app(req, res);
  } catch (error) {
    console.error("SmartVote API initialization failed:", error);
    return res.status(503).json({
      error: "SmartVote API is temporarily unavailable.",
      code: "API_INITIALIZATION_FAILED",
    });
  }
}
