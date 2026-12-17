import {
  createGrpcServer,
  startGrpcServer,
  stopGrpcServer,
} from "@parking/grpc-kit";
import { createReservationContainer } from "./container.js";
import {
  createReservationGrpcAdapter,
  reservationGrpcServiceDefinition,
} from "./grpc/reservation.handler.js";
import { startExpiryJob } from "./expiry-job.js";

const container = createReservationContainer();
const server = createGrpcServer({
  nodeEnv: container.env.NODE_ENV,
  port: container.env.GRPC_PORT,
});

server.addService(
  reservationGrpcServiceDefinition,
  createReservationGrpcAdapter(container.handler),
);

const expiryJob = startExpiryJob(
  container.service,
  container.logger,
  container.env.EXPIRY_JOB_INTERVAL_SECONDS,
);

async function shutdown(): Promise<void> {
  expiryJob.stop();
  await stopGrpcServer(server);
  await container.close();
  container.logger.info("Reservation service stopped");
}

process.once("SIGTERM", () => {
  void shutdown();
});
process.once("SIGINT", () => {
  void shutdown();
});

startGrpcServer(server, {
  nodeEnv: container.env.NODE_ENV,
  port: container.env.GRPC_PORT,
}).then(() => {
  container.logger.info(
    { port: container.env.GRPC_PORT },
    "Reservation service started",
  );
}).catch((error: unknown) => {
  container.logger.error({ error }, "Reservation service failed to start");
  process.exitCode = 1;
});
