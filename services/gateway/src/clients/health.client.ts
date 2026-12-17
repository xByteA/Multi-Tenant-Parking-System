import {
  credentials,
  loadPackageDefinition,
  type Client,
  type ServiceClientConstructor,
} from "@grpc/grpc-js";
import { loadSync } from "@grpc/proto-loader";
import { protoPath } from "grpc-health-check";

interface HealthCheckRequest {
  readonly service: string;
}

interface HealthCheckResponse {
  readonly status: "UNKNOWN" | "SERVING" | "NOT_SERVING";
}

interface HealthClientSurface extends Client {
  check(
    request: HealthCheckRequest,
    callback: (
      error: Error | null,
      response: HealthCheckResponse,
    ) => void,
  ): void;
}

export class HealthClient {
  private readonly clients: readonly HealthClientSurface[];

  public constructor(addresses: readonly string[]) {
    const definition = loadSync(protoPath, {
      keepCase: false,
      longs: String,
      enums: String,
      defaults: true,
      oneofs: true,
    });
    const grpcObject = loadPackageDefinition(definition);
    const healthPackage = grpcObject["grpc"] as {
      health?: { v1?: { Health?: ServiceClientConstructor } };
    };
    const healthConstructor = healthPackage.health?.v1?.Health;
    if (!healthConstructor) {
      throw new Error("Health service definition not found");
    }
    this.clients = addresses.map(
      (address) =>
        new healthConstructor(
          address,
          credentials.createInsecure(),
        ) as unknown as HealthClientSurface,
    );
  }

  public async allServing(): Promise<boolean> {
    const checks = await Promise.all(
      this.clients.map((client) => checkHealth(client)),
    );
    return checks.every(Boolean);
  }
}

async function checkHealth(client: HealthClientSurface): Promise<boolean> {
  try {
    const result = await callCheck(client, { service: "" });
    return result.status === "SERVING";
  } catch (error: unknown) {
    void error;
    return false;
  }
}

function callCheck(
  client: HealthClientSurface,
  request: HealthCheckRequest,
): Promise<HealthCheckResponse> {
  return new Promise((resolve, reject) => {
    const method = client.check as unknown as (
      request: HealthCheckRequest,
      callback: (
        error: Error | null,
        response: HealthCheckResponse,
      ) => void,
    ) => void;
    method.call(client, request, (error, response) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(response);
    });
  });
}
