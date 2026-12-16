import pino, { type Logger, type LoggerOptions } from "pino";

const redactionPaths: string[] = [
  "password",
  "*.password",
  "token",
  "*.token",
  "authorization",
  "*.authorization",
  "private_key",
  "*.private_key",
  "privateKey",
  "*.privateKey",
];

export function createLogger(
  name: string,
  options: LoggerOptions = {},
): Logger {
  return pino({
    ...options,
    name,
    redact: {
      paths: redactionPaths,
      censor: "[Redacted]",
    },
  });
}
