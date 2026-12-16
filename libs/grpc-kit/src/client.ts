import {
  createChannel,
  createClientFactory,
  type Channel,
  ChannelCredentials,
  Metadata,
} from "nice-grpc";

export const DEFAULT_GRPC_DEADLINE_MS = 3000;
export const REQUEST_ID_HEADER = "x-request-id";

export interface GrpcClientOptions {
  readonly deadlineMs?: number;
  readonly requestId?: string;
}

export function createGrpcChannel(address: string): Channel {
  return createChannel(address, ChannelCredentials.createInsecure());
}

export function createGrpcClientFactory(
  requestId?: string,
): ReturnType<typeof createClientFactory> {
  return createClientFactory().use(async function* requestContext(
    call,
    options,
  ) {
    const metadata = options.metadata ?? new Metadata();
    if (requestId) {
      metadata.set(REQUEST_ID_HEADER, requestId);
    }
    const signal = options.signal ?? AbortSignal.timeout(DEFAULT_GRPC_DEADLINE_MS);
    return yield* call.next(call.request, {
      ...options,
      metadata,
      signal,
    });
  });
}
