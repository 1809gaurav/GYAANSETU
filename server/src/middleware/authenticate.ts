import type { Request, RequestHandler } from "express";
import { HttpError } from "../errors/http-error";
import { verifyAccessToken } from "../services/access-tokens";

function getUserId(request: Request): string | null {
  const authorization = request.get("authorization");
  const match = authorization?.match(/^Bearer ([A-Za-z0-9._-]+)$/);
  return match?.[1] ?? null;
}

export function requireAuthentication(secret: Uint8Array): RequestHandler {
  return (request, _response, next) => {
    const token = getUserId(request);
    if (!token) {
      next(new HttpError(401, "UNAUTHORIZED", "Authentication is required"));
      return;
    }

    void verifyAccessToken(token, secret)
      .then((userId) => {
        if (!userId) {
          next(
            new HttpError(401, "UNAUTHORIZED", "Authentication is required"),
          );
          return;
        }

        request.auth = { userId };
        next();
      })
      .catch(next);
  };
}

export function getAuthenticatedUserId(request: Request): string {
  if (!request.auth) {
    throw new HttpError(401, "UNAUTHORIZED", "Authentication is required");
  }
  return request.auth.userId;
}
