import { Router } from "express";
import { getHealth } from "../services/health-service";

export const healthRouter = Router();

healthRouter.get("/health", (_request, response) => {
  response.json(getHealth());
});
