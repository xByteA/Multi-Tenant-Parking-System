import { createGatewayContainer } from "./container.js";
import { createGatewayApp } from "./app.js";

const container = createGatewayContainer();
const app = createGatewayApp(container);
const server = app.listen(container.env.PORT, () => {
  container.logger.info(
    { port: container.env.PORT },
    "Gateway started",
  );
});

async function shutdown(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  container.logger.info("Gateway stopped");
}

process.once("SIGTERM", () => {
  void shutdown();
});
process.once("SIGINT", () => {
  void shutdown();
});
