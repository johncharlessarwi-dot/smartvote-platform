import dispatch from "./dispatch";

/**
 * Delegate readiness checks to the shared Express bundle. Importing Prisma
 * directly in this standalone Vercel function bypasses the API bundle setup.
 */
export default function handler(req: any, res: any) {
  req.query = { ...(req.query ?? {}), __path: "ready" };
  return dispatch(req, res);
}
