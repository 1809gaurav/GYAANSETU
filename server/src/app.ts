import express, { type Express } from "express";
import { rateLimit } from "express-rate-limit";
import type { ServerConfig } from "./config";
import { HttpError } from "./errors/http-error";
import { corsMiddleware } from "./middleware/cors";
import { errorHandler } from "./middleware/error-handler";
import { createApiRouter } from "./routes";
import type { AppServices } from "./services/contracts";

const JSON_BODY_LIMIT = "32kb";
const DEVICE_PROGRESS_BODY_LIMIT = "3mb";
const DEFAULT_RATE_LIMIT = {
  windowMs: 15 * 60 * 1000,
  limit: 120,
};

export function createApp(
  config: ServerConfig,
  rateLimitOptions = DEFAULT_RATE_LIMIT,
  services?: AppServices,
): Express {
  const app = express();

  app.disable("x-powered-by");
  // Trust only Render's single ingress hop so forwarded client IPs reach rate limits.
  app.set("trust proxy", 1);
  app.use(corsMiddleware(config.corsOrigins));
  app.use(
    "/api",
    rateLimit({
      ...rateLimitOptions,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      skip: (request) => request.path === "/health",
      handler: (_request, _response, next) => {
        next(new HttpError(429, "RATE_LIMITED", "Too many requests"));
      },
    }),
  );
  app.use(
    "/api/device-progress/import",
    express.json({ limit: DEVICE_PROGRESS_BODY_LIMIT }),
  );
  app.use(express.json({ limit: JSON_BODY_LIMIT }));
  app.use("/api", createApiRouter(services));
  app.use("/api", (_request, _response, next) => {
    next(new HttpError(404, "NOT_FOUND", "Route not found"));
  });
  app.use((_request, _response, next) => {
    next(new HttpError(404, "NOT_FOUND", "Route not found"));
  });
  app.use(errorHandler);

  return app;
}
