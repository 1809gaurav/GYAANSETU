import { Router } from "express";
import { createAuthRouter } from "./auth";
import { createGyanSarthiRouter } from "./gyansarthi";
import { healthRouter } from "./health";
import { createUserDataRouter } from "./user-data";
import type { AppServices } from "../services/contracts";

export function createApiRouter(services?: AppServices) {
  const apiRouter = Router();

  apiRouter.use(healthRouter);
  if (services) {
    apiRouter.use("/auth", createAuthRouter(services.auth, services.jwtSecret));
    apiRouter.use(createUserDataRouter(services.userData, services.jwtSecret));
    apiRouter.use(
      "/gyansarthi",
      createGyanSarthiRouter(services.gyanSarthi, services.jwtSecret),
    );
  }

  return apiRouter;
}
