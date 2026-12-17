import { z } from "zod";
import * as grpc from "@grpc/grpc-js";
import type { CallContext } from "nice-grpc-common";
import {
  appErrorToGrpcError,
  ValidationError,
  type AppError,
} from "@parking/grpc-kit";
import {
  AuthResponse,
  RegisterRequest as RegisterMessage,
  LoginRequest as LoginMessage,
  AuthResponse as AuthResponseMessage,
  GetUserRequest as GetUserMessage,
  FindUserByEmailRequest as FindUserByEmailMessage,
  User as UserMessage,
  User as ProtoUser,
  type IdentityServiceImplementation,
} from "@parking/proto-gen";
import type { AuthService } from "../domain/auth.service.js";
import type { User } from "../domain/user.types.js";

const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  phone: z.union([
    z.literal(""),
    z.string().regex(/^\+20[0-9]{10}$/),
  ]),
  password: z.string().min(8).max(72),
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(8).max(72),
});

export function createIdentityHandler(
  service: AuthService,
): IdentityServiceImplementation {
  return {
    register: async (request): Promise<AuthResponse> => {
      return handleAppError(async () => {
        const input = parse(registerSchema, request);
        const result = await service.register(input);
        return toAuthResponse(result.user, result.token);
      });
    },
    login: async (request): Promise<AuthResponse> => {
      return handleAppError(async () => {
        const input = parse(loginSchema, request);
        const result = await service.login(input);
        return toAuthResponse(result.user, result.token);
      });
    },
    getUser: async (request): Promise<ProtoUser> => {
      return handleAppError(async () => {
        const id = z.string().uuid().parse(request.id);
        const user = await service.getUser(id);
        return toProtoUser(user);
      });
    },
    findUserByEmail: async (request): Promise<ProtoUser> => {
      return handleAppError(async () => {
        const email = z.string().trim().email().parse(request.email);
        const user = await service.findByEmail(email);
        return toProtoUser(user);
      });
    },
  };
}

export async function handleAppError<T>(
  action: () => Promise<T>,
): Promise<T> {
  try {
    return await action();
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      const validation = new ValidationError(
        "VALIDATION_ERROR",
        "Invalid request",
      );
      throw appErrorToGrpcError(validation);
    }
    if (isAppError(error)) {
      throw appErrorToGrpcError(error);
    }
    throw error;
  }
}

function parse<TSchema extends z.ZodType>(
  schema: TSchema,
  value: unknown,
): z.infer<TSchema> {
  const result = schema.safeParse(value);
  if (result.success) {
    return result.data;
  }
  throw new ValidationError(
    "VALIDATION_ERROR",
    "Invalid request",
  );
}

function toProtoUser(user: User): ProtoUser {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role === "PLATFORM_ADMIN"
      ? 2
      : 1,
  };
}

function toAuthResponse(user: User, token: string): AuthResponse {
  return { user: toProtoUser(user), token };
}

function isAppError(error: unknown): error is AppError {
  return error instanceof Error &&
    typeof (error as Partial<AppError>).code === "string";
}

export const identityGrpcServiceDefinition: grpc.ServiceDefinition = {
  register: createMethodDefinition(
    "/parking.v1.IdentityService/Register",
    RegisterMessage,
    AuthResponseMessage,
  ),
  login: createMethodDefinition(
    "/parking.v1.IdentityService/Login",
    LoginMessage,
    AuthResponseMessage,
  ),
  getUser: createMethodDefinition(
    "/parking.v1.IdentityService/GetUser",
    GetUserMessage,
    UserMessage,
  ),
  findUserByEmail: createMethodDefinition(
    "/parking.v1.IdentityService/FindUserByEmail",
    FindUserByEmailMessage,
    UserMessage,
  ),
};

export function createIdentityGrpcAdapter(
  implementation: IdentityServiceImplementation,
): grpc.UntypedServiceImplementation {
  return {
    register: createUnaryHandler(
      implementation.register,
    ),
    login: createUnaryHandler(
      implementation.login,
    ),
    getUser: createUnaryHandler(
      implementation.getUser,
    ),
    findUserByEmail: createUnaryHandler(
      implementation.findUserByEmail,
    ),
  };
}

interface MessageFns<T> {
  encode(message: T): { finish(): Uint8Array };
  decode(input: Uint8Array): T;
}

function createMethodDefinition<Request, Response>(
  path: string,
  requestType: MessageFns<Request>,
  responseType: MessageFns<Response>,
): grpc.MethodDefinition<Request, Response> {
  return {
    path,
    requestStream: false,
    responseStream: false,
    requestSerialize: (value: Request) =>
      Buffer.from(requestType.encode(value).finish()),
    requestDeserialize: (value: Buffer) =>
      requestType.decode(new Uint8Array(value)),
    responseSerialize: (value: Response) =>
      Buffer.from(responseType.encode(value).finish()),
    responseDeserialize: (value: Buffer) =>
      responseType.decode(new Uint8Array(value)),
  };
}

function createUnaryHandler<Request, Response>(
  action: (
    request: Request,
    context: CallContext,
  ) => Promise<Response>,
): grpc.handleUnaryCall<Request, Response> {
  return (
    call: grpc.ServerUnaryCall<Request, Response>,
    callback: grpc.sendUnaryData<Response>,
  ): void => {
    void action(call.request, {} as CallContext).then(
      (response) => callback(null, response),
      (error: unknown) =>
        callback(error as grpc.ServerErrorResponse, null),
    );
  };
}
