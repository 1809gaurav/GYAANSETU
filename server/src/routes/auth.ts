import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { HttpError } from "../errors/http-error";
import {
  requireAuthentication,
  getAuthenticatedUserId,
} from "../middleware/authenticate";
import { withValidatedBody } from "../middleware/validated-body";
import type { AuthService } from "../services/contracts";

const REFRESH_COOKIE = "gyansetu_refresh";
const REFRESH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: "strict" as const,
  path: "/api/auth",
};
const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_request, _response, next) => {
    next(new HttpError(429, "AUTH_RATE_LIMITED", "Too many auth attempts"));
  },
});

const credentialsSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254),
    password: z.string().min(8).max(128),
  })
  .strict();

function getRefreshCookie(request: {
  headers: { cookie?: string };
}): string | undefined {
  const cookieHeader = request.headers.cookie;
  if (!cookieHeader) return undefined;

  for (const pair of cookieHeader.split(";")) {
    const [name, ...valueParts] = pair.trim().split("=");
    if (name === REFRESH_COOKIE) return valueParts.join("=");
  }
  return undefined;
}

function setRefreshCookie(
  response: Parameters<Parameters<Router["post"]>[1]>[1],
  refreshToken: string,
): void {
  response.cookie(REFRESH_COOKIE, refreshToken, {
    ...REFRESH_COOKIE_OPTIONS,
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
}

function clearRefreshCookie(
  response: Parameters<Parameters<Router["post"]>[1]>[1],
): void {
  response.clearCookie(REFRESH_COOKIE, REFRESH_COOKIE_OPTIONS);
}

export function createAuthRouter(
  authService: AuthService,
  jwtSecret: Uint8Array,
) {
  const router = Router();
  router.use(authRateLimit);

  router.post(
    "/register",
    withValidatedBody(credentialsSchema, async (body, _request, response) => {
      const session = await authService.register(body.email, body.password);
      setRefreshCookie(response, session.refreshToken);
      response.status(201).json({
        accessToken: session.accessToken,
        user: session.user,
      });
    }),
  );

  router.post(
    "/login",
    withValidatedBody(credentialsSchema, async (body, _request, response) => {
      const session = await authService.login(body.email, body.password);
      if (!session) {
        throw new HttpError(
          401,
          "INVALID_CREDENTIALS",
          "Email or password is incorrect",
        );
      }

      setRefreshCookie(response, session.refreshToken);
      response.json({ accessToken: session.accessToken, user: session.user });
    }),
  );

  router.post(
    "/refresh",
    withValidatedBody(
      z.object({}).strict(),
      async (_body, request, response) => {
        const session = await authService.refresh(getRefreshCookie(request));
        if (!session) {
          clearRefreshCookie(response);
          throw new HttpError(
            401,
            "UNAUTHORIZED",
            "Authentication is required",
          );
        }

        setRefreshCookie(response, session.refreshToken);
        response.json({ accessToken: session.accessToken, user: session.user });
      },
    ),
  );

  router.post(
    "/logout",
    withValidatedBody(
      z.object({}).strict(),
      async (_body, request, response) => {
        await authService.logout(getRefreshCookie(request));
        clearRefreshCookie(response);
        response.sendStatus(204);
      },
    ),
  );

  router.get(
    "/me",
    requireAuthentication(jwtSecret),
    async (request, response, next) => {
      try {
        const user = await authService.getUser(getAuthenticatedUserId(request));
        if (!user) {
          throw new HttpError(
            401,
            "UNAUTHORIZED",
            "Authentication is required",
          );
        }
        response.json({ user });
      } catch (error) {
        next(error);
      }
    },
  );

  router.delete(
    "/account",
    requireAuthentication(jwtSecret),
    async (request, response, next) => {
      try {
        await authService.deleteAccount(getAuthenticatedUserId(request));
        clearRefreshCookie(response);
        response.sendStatus(204);
      } catch (error) {
        next(error);
      }
    },
  );

  return router;
}
