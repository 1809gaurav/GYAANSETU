import type { RequestHandler } from "express";
import { HttpError } from "../errors/http-error";

const ALLOWED_METHODS = "GET,POST,PUT,PATCH,DELETE,OPTIONS";
const ALLOWED_HEADERS = "Content-Type,Authorization";

export function corsMiddleware(origins: readonly string[]): RequestHandler {
  const allowlist = new Set(origins);

  return (request, response, next) => {
    const origin = request.get("origin");

    if (origin && !allowlist.has(origin)) {
      return next(
        new HttpError(403, "ORIGIN_NOT_ALLOWED", "Origin not allowed"),
      );
    }

    if (origin) {
      response.vary("Origin");
      response.setHeader("Access-Control-Allow-Origin", origin);
      response.setHeader("Access-Control-Allow-Credentials", "true");
      response.setHeader("Access-Control-Allow-Methods", ALLOWED_METHODS);
      response.setHeader("Access-Control-Allow-Headers", ALLOWED_HEADERS);
      response.setHeader("Access-Control-Max-Age", "600");
    }

    if (request.method === "OPTIONS") {
      return response.sendStatus(204);
    }

    next();
  };
}
