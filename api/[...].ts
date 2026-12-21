/** Catch every nested /api/* path and dispatch it to the bundled Express application. */
export default async function handler(req: any, res: any) {
  try {
    const loaded: any = await import("../dist/server.cjs");
    const app = loaded.default?.default ?? loaded.default;
    if (typeof app !== "function") {
      throw new Error("The bundled Express application did not export a request handler.");
    }
    return app(req, res);
  } catch (error) {
    console.error("SmartVote API initialization failed:", error);
    return res.status(503).json({
      error: "SmartVote API is temporarily unavailable.",
      code: "API_INITIALIZATION_FAILED",
    });
  }
}
