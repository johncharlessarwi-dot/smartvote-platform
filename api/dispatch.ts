/** Dispatch all nested /api/* requests through the shared Express application. */
import { createRequire } from "node:module";

const require = createRequire(`${process.cwd()}/api/_dispatch.js`);

export default function handler(req: any, res: any) {
  try {
    const rawPath = req.query?.__path;
    const routePath = Array.isArray(rawPath) ? rawPath.join("/") : String(rawPath ?? "");
    const safePath = routePath.replace(/^\/+/, "");
    const query = { ...(req.query ?? {}) };
    delete query.__path;

    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (Array.isArray(value)) {
        for (const item of value) search.append(key, String(item));
      } else if (value !== undefined && value !== null) {
        search.append(key, String(value));
      }
    }

    const queryString = search.toString();
    req.url = `/api/${safePath}${queryString ? `?${queryString}` : ""}`;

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
