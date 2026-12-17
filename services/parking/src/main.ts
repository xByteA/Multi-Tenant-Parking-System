import {
  createGrpcServer,
  startGrpcServer,
  stopGrpcServer,
} from "@parking/grpc-kit";
import { createParkingContainer } from "./container.js";
import {
  createParkingGrpcAdapter,
  parkingGrpcServiceDefinition,
} from "./grpc/parking.handler.js";

const container = createParkingContainer();
const server = createGrpcServer({
  nodeEnv: container.env.NODE_ENV,
  port: container.env.GRPC_PORT,
});

server.addService(
  parkingGrpcServiceDefinition,
  createParkingGrpcAdapter(container.handler),
);

async function shutdown(): Promise<void> {
  await stopGrpcServer(server);
  await container.close();
  container.logger.info("Parking service stopped");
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
    "Parking service started",
  );
}).catch((error: unknown) => {
  container.logger.error({ error }, "Parking service failed to start");
  process.exitCode = 1;
});
