import type { Request, Response } from "express";
import app from "../server.ts";

export default function handler(req: Request, res: Response) {
  const url = new URL(req.url || "/", "http://localhost");
  if (url.pathname === "/api/portal") {
    const apiPath = url.searchParams.get("__portal_path");
    if (!apiPath) {
      res.statusCode = 404;
      res.end();
      return;
    }
    url.pathname = `/api/${apiPath}`;
    url.searchParams.delete("__portal_path");
    req.url = url.pathname + url.search;
  }

  if (!/^\/api\/health\/?$/i.test(url.pathname) && (!process.env.DATABASE_URL || !process.env.JWT_SECRET)) {
    res.statusCode = 503;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: "The hosted HR portal needs database and authentication configuration." }));
    return;
  }

  app(req, res);
}
