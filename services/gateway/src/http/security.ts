import cors from "cors";
import express, { type Express } from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";

export function applySecurity(
  app: Express,
  corsOrigin: string,
): void {
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(cors({
    origin: corsOrigin.split(",").map((origin) => origin.trim()),
    credentials: true,
  }));
  app.use(express.json({ limit: "10kb" }));
  app.use(
    "/api/v1/auth",
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 20,
      standardHeaders: "draft-7",
      legacyHeaders: false,
    }),
  );
}
