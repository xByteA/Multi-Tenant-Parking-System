import { z } from "zod";
import { loadConfig } from "@parking/config";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  GRPC_PORT: z.coerce.number().int().positive().default(50051),
  DATABASE_URL: z.string().min(1),
  PARKING_ADDR: z.string().min(1),
  OPERATOR_ADDR: z.string().min(1),
  EXPIRY_JOB_INTERVAL_SECONDS: z.coerce.number().int().positive().default(60),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
  SERVICE_NAME: z.string().default("reservation"),
});

export type ReservationEnv = z.infer<typeof envSchema>;

export function loadReservationEnv(): ReservationEnv {
  return loadConfig(envSchema);
}
