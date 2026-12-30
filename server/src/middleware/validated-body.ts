import type { NextFunction, Request, RequestHandler, Response } from "express";
import { z } from "zod";

type ValidatedBodyHandler<T> = (
  body: T,
  request: Request,
  response: Response,
  next: NextFunction,
) => void | Promise<void>;

export function boundedString(maxLength: number) {
  if (!Number.isSafeInteger(maxLength) || maxLength < 1) {
    throw new Error("String maximum length must be a positive integer");
  }
  return z.string().trim().min(1).max(maxLength);
}

export function withValidatedBody<T extends z.ZodType>(
  schema: T,
  handler: ValidatedBodyHandler<z.output<T>>,
): RequestHandler {
  return (request, response, next) => {
    const result = schema.safeParse(request.body);
    if (!result.success) {
      next(result.error);
      return;
    }

    Promise.resolve(handler(result.data, request, response, next)).catch(next);
  };
}
