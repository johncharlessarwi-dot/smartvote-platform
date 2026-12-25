/** Delegate the readiness request to the shared Express application bundle. */
import { createRequire } from "node:module";

const require = createRequire(`${process.cwd()}/api/ready.js`);

export default function handler(req: any, res: any) {
  try {
    const loaded: any = require("../dist/server.cjs");
    const app = loaded.default ?? loaded;
    if (typeof app !== "function") {
      throw new Error("The bundled Express application did not export a request handler.");
    }
    req.url = "/api/ready";
    return app(req, res);
  } catch (error) {
    console.error("SmartVote readiness API initialization failed:", error);
    return res.status(503).json({
      error: "SmartVote readiness check is temporarily unavailable.",
      code: "READINESS_INITIALIZATION_FAILED",
    });
  }
}
