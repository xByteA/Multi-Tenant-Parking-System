import { z } from "zod";
import { loadConfig } from "@parking/config";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  GRPC_PORT: z.coerce.number().int().positive().default(50051),
  DATABASE_URL: z.string().min(1),
  JWT_PRIVATE_KEY: z.string().min(1),
  JWT_EXPIRES_IN: z.string().default("1h"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
  SERVICE_NAME: z.string().default("identity"),
});

export type IdentityEnv = z.infer<typeof envSchema>;

export function loadIdentityEnv(): IdentityEnv {
  return loadConfig(envSchema);
}
