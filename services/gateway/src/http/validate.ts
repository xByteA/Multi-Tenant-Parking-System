import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";

export function validateBody<TSchema extends ZodType>(
  schema: TSchema,
): (
  request: Request,
  response: Response,
  next: NextFunction,
) => void {
  return (request, response, next): void => {
    const result = schema.safeParse(request.body);
    if (!result.success) {
      response.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid request",
        },
      });
      return;
    }
    request.body = result.data;
    next();
  };
}
