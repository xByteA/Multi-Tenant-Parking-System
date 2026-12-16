import {
  Server,
  ServerCredentials,
  type ServerOptions,
} from "@grpc/grpc-js";
import type { PackageDefinition } from "@grpc/proto-loader";
import { HealthImplementation } from "grpc-health-check";
import { ReflectionService } from "@grpc/reflection";

export interface ServerBootstrapOptions {
  readonly nodeEnv: string;
  readonly port: number;
  readonly host?: string;
  readonly serverOptions?: ServerOptions;
  readonly reflectionPackage?: PackageDefinition;
}

export function createGrpcServer(options: ServerBootstrapOptions): Server {
  const server = new Server(options.serverOptions);
  const health = new HealthImplementation({
    "": "SERVING",
  });
  health.addToServer(server);

  if (options.nodeEnv !== "production" && options.reflectionPackage) {
    const reflection = new ReflectionService(options.reflectionPackage);
    reflection.addToServer(server);
  }
  return server;
}

export async function startGrpcServer(
  server: Server,
  options: ServerBootstrapOptions,
): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    server.bindAsync(
      `${options.host ?? "0.0.0.0"}:${options.port}`,
      ServerCredentials.createInsecure(),
      (error) => (error ? reject(error) : resolve()),
    );
  });
}

export async function stopGrpcServer(server: Server): Promise<void> {
  await new Promise<void>((resolve) => {
    server.tryShutdown(() => resolve());
  });
}
