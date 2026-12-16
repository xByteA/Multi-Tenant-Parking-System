import {
  createGrpcServer,
  startGrpcServer,
  stopGrpcServer,
} from "@parking/grpc-kit";
import {
  createIdentityGrpcAdapter,
  identityGrpcServiceDefinition,
} from "./grpc/identity.handler.js";
import { createIdentityContainer } from "./container.js";

const container = createIdentityContainer();
const server = createGrpcServer({
  nodeEnv: container.env.NODE_ENV,
  port: container.env.GRPC_PORT,
});

server.addService(
  identityGrpcServiceDefinition,
  createIdentityGrpcAdapter(container.handler),
);

async function shutdown(): Promise<void> {
  await stopGrpcServer(server);
  await container.close();
  container.logger.info("Identity service stopped");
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
    "Identity service started",
  );
}).catch((error: unknown) => {
  container.logger.error({ error }, "Identity service failed to start");
  process.exitCode = 1;
});
