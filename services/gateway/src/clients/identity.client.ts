import {
  createGrpcChannel,
  createGrpcClientFactory,
} from "@parking/grpc-kit";
import { IdentityServiceDefinition } from "@parking/proto-gen";
import type {
  AuthResponse,
  FindUserByEmailRequest,
  GetUserRequest,
  LoginRequest,
  RegisterRequest,
  User,
} from "@parking/proto-gen";

export class IdentityClient {
  private readonly client: {
    register(request: RegisterRequest): Promise<AuthResponse>;
    login(request: LoginRequest): Promise<AuthResponse>;
    getUser(request: GetUserRequest): Promise<User>;
    findUserByEmail(request: FindUserByEmailRequest): Promise<User>;
  };

  public constructor(address: string, requestId?: string) {
    const channel = createGrpcChannel(address);
    this.client = createGrpcClientFactory(requestId).create(
      IdentityServiceDefinition,
      channel,
    );
  }

  public async register(request: RegisterRequest): Promise<AuthResponse> {
    return this.client.register(request);
  }

  public async login(request: LoginRequest): Promise<AuthResponse> {
    return this.client.login(request);
  }

  public async getUser(request: GetUserRequest): Promise<User> {
    return this.client.getUser(request);
  }

  public async findUserByEmail(
    request: FindUserByEmailRequest,
  ): Promise<User> {
    return this.client.findUserByEmail(request);
  }
}
