import {
  createGrpcServer,
  startGrpcServer,
  stopGrpcServer,
} from "@parking/grpc-kit";
import { createOperatorContainer } from "./container.js";
import {
  createOperatorGrpcAdapter,
  operatorGrpcServiceDefinition,
} from "./grpc/operator.handler.js";

const container = createOperatorContainer();
const server = createGrpcServer({
  nodeEnv: container.env.NODE_ENV,
  port: container.env.GRPC_PORT,
});

server.addService(
  operatorGrpcServiceDefinition,
  createOperatorGrpcAdapter(container.handler),
);

async function shutdown(): Promise<void> {
  await stopGrpcServer(server);
  await container.close();
  container.logger.info("Operator service stopped");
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
    "Operator service started",
  );
}).catch((error: unknown) => {
  container.logger.error({ error }, "Operator service failed to start");
  process.exitCode = 1;
});
