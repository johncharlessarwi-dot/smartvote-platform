/** Invoke the bundled Express application in the Vercel Node.js runtime. */
import { createRequire } from "node:module";

const require = createRequire(`${process.cwd()}/api/index.js`);

export default function handler(req: any, res: any) {
  try {
    const loaded: any = require("../dist/server.cjs");
    const app = loaded.default ?? loaded;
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
