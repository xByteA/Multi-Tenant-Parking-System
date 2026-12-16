import {
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from "@parking/grpc-kit";
import type {
  PasswordHasher,
  TokenSigner,
  UsersRepository,
} from "./ports.js";
import type {
  LoginInput,
  RegisterInput,
  User,
  UserWithPassword,
} from "./user.types.js";

export class AuthService {
  public constructor(
    private readonly users: UsersRepository,
    private readonly hasher: PasswordHasher,
    private readonly signer: TokenSigner,
  ) {}

  public async register(input: RegisterInput): Promise<{ user: User; token: string }> {
    const email = normalizeEmail(input.email);
    const passwordHash = await this.hasher.hash(input.password);
    try {
      const user = await this.users.create(
        { ...input, email },
        passwordHash,
      );
      return { user, token: await this.signer.sign(user) };
    } catch (error: unknown) {
      if (error instanceof ConflictError) {
        throw error;
      }
      throw error;
    }
  }

  public async login(input: LoginInput): Promise<{ user: User; token: string }> {
    const email = normalizeEmail(input.email);
    const user = await this.users.findByEmail(email);
    if (!user) {
      throw invalidCredentials();
    }
    const valid = await this.hasher.verify(input.password, user.passwordHash);
    if (!valid) {
      throw invalidCredentials();
    }
    const publicUser = toPublicUser(user);
    return { user: publicUser, token: await this.signer.sign(publicUser) };
  }

  public async getUser(id: string): Promise<User> {
    const user = await this.users.findById(id);
    if (!user) {
      throw new NotFoundError("USER_NOT_FOUND", "User not found");
    }
    return user;
  }

  public async findByEmail(email: string): Promise<User> {
    const user = await this.users.findByEmail(normalizeEmail(email));
    if (!user) {
      throw new NotFoundError("USER_NOT_FOUND", "User not found");
    }
    return toPublicUser(user);
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function invalidCredentials(): UnauthorizedError {
  return new UnauthorizedError("INVALID_CREDENTIALS", "Invalid credentials");
}

function toPublicUser(user: UserWithPassword): User {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    createdAt: user.createdAt,
  };
}
