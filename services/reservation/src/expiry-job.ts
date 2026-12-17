import type { Logger } from "pino";
import type { ReservationsService } from "./domain/reservations.service.js";

export interface ExpiryJob {
  readonly stop: () => void;
}

export function startExpiryJob(
  service: ReservationsService,
  logger: Logger,
  intervalSeconds: number,
): ExpiryJob {
  const interval = setInterval(() => {
    void service.expireOverdue().catch((error: unknown) => {
      logger.error({ error }, "Reservation expiry job failed");
    });
  }, intervalSeconds * 1000);
  interval.unref();
  return {
    stop: (): void => {
      clearInterval(interval);
    },
  };
}
