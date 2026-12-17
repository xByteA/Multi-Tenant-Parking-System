import { z } from "zod";
import { loadConfig } from "@parking/config";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  CORS_ORIGIN: z.string().min(1),
  JWT_PUBLIC_KEY: z.string().min(1),
  IDENTITY_ADDR: z.string().min(1),
  OPERATOR_ADDR: z.string().min(1),
  PARKING_ADDR: z.string().min(1),
  RESERVATION_ADDR: z.string().min(1),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
  SERVICE_NAME: z.string().default("gateway"),
});

export type GatewayEnv = z.infer<typeof envSchema>;

export function loadGatewayEnv(): GatewayEnv {
  return loadConfig(envSchema);
}
