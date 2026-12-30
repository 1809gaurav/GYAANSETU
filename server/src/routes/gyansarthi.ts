import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { HttpError } from "../errors/http-error";
import {
  getAuthenticatedUserId,
  requireAuthentication,
} from "../middleware/authenticate";
import { withValidatedBody } from "../middleware/validated-body";
import type { GyanSarthiService } from "../services/contracts";

const GLOBAL_RATE_LIMIT_PER_MINUTE = 30;
const askSchema = z
  .object({
    question: z.string().trim().min(1).max(1000),
    language: z.enum(["english", "hindi"]),
  })
  .strict();

export function createGyanSarthiRouter(
  service: GyanSarthiService,
  jwtSecret: Uint8Array,
  globalLimit = GLOBAL_RATE_LIMIT_PER_MINUTE,
) {
  const router = Router();
  router.use(requireAuthentication(jwtSecret));
  router.use(
    rateLimit({
      windowMs: 60_000,
      limit: globalLimit,
      keyGenerator: () => "gyansarthi-global",
      standardHeaders: "draft-8",
      legacyHeaders: false,
      handler: (_request, _response, next) => {
        next(
          new HttpError(
            429,
            "GYANSARTHI_RATE_LIMITED",
            "Please try again later.",
          ),
        );
      },
    }),
  );

  router.post(
    "/ask",
    withValidatedBody(askSchema, async (body, request, response) => {
      const result = await service.ask(
        getAuthenticatedUserId(request),
        body.question,
        body.language,
      );
      response.json(result);
    }),
  );

  return router;
}
