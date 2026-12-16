import { describe, expect, it } from "vitest";
import { ConflictError, UnauthorizedError } from "@parking/grpc-kit";
import { AuthService } from "./auth.service.js";
import type {
  PasswordHasher,
  TokenSigner,
  UsersRepository,
} from "./ports.js";
import type {
  RegisterInput,
  User,
  UserWithPassword,
} from "./user.types.js";

class InMemoryUsers implements UsersRepository {
  public readonly users = new Map<string, UserWithPassword>();

  public async create(
    input: RegisterInput,
    passwordHash: string,
  ): Promise<User> {
    if (this.users.has(input.email)) {
      throw new ConflictError(
        "EMAIL_ALREADY_REGISTERED",
        "Email already registered",
      );
    }
    const user: UserWithPassword = {
      id: crypto.randomUUID(),
      fullName: input.fullName,
      email: input.email,
      phone: input.phone,
      role: "USER",
      createdAt: new Date(),
      passwordHash,
    };
    this.users.set(input.email, user);
    return user;
  }

  public async findById(id: string): Promise<User | null> {
    for (const user of this.users.values()) {
      if (user.id === id) {
        return publicUser(user);
      }
    }
    return null;
  }

  public async findByEmail(email: string): Promise<UserWithPassword | null> {
    return this.users.get(email) ?? null;
  }
}

class FakeHasher implements PasswordHasher {
  public async hash(password: string): Promise<string> {
    return `hash:${password}`;
  }

  public async verify(
    password: string,
    passwordHash: string,
  ): Promise<boolean> {
    return passwordHash === `hash:${password}`;
  }
}

class FakeSigner implements TokenSigner {
  public async sign(user: User): Promise<string> {
    return `token:${user.id}`;
  }
}

function publicUser(user: UserWithPassword): User {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    createdAt: user.createdAt,
  };
}

function createService(): { service: AuthService; users: InMemoryUsers } {
  const users = new InMemoryUsers();
  return {
    users,
    service: new AuthService(users, new FakeHasher(), new FakeSigner()),
  };
}

const registration: RegisterInput = {
  fullName: "Test Driver",
  email: " Driver@Example.com ",
  phone: "+201234567890",
  password: "password123",
};

describe("AuthService", () => {
  it("registers a user and normalizes email", async () => {
    const { service, users } = createService();
    const result = await service.register(registration);
    expect(result.user.email).toBe("driver@example.com");
    expect(users.users.has("driver@example.com")).toBe(true);
  });

  it("returns a conflict for duplicate email", async () => {
    const { service } = createService();
    await service.register(registration);
    await expect(service.register(registration)).rejects.toBeInstanceOf(
      ConflictError,
    );
  });

  it("logs in with valid credentials", async () => {
    const { service } = createService();
    await service.register(registration);
    const result = await service.login({
      email: " DRIVER@EXAMPLE.COM ",
      password: "password123",
    });
    expect(result.token).toMatch(/^token:/);
  });

  it("returns the generic unauthorized error for a wrong password", async () => {
    const { service } = createService();
    await service.register(registration);
    await expect(
      service.login({
        email: "driver@example.com",
        password: "wrong-password",
      }),
    ).rejects.toMatchObject({
      name: "UnauthorizedError",
      code: "INVALID_CREDENTIALS",
      message: "Invalid credentials",
    } satisfies Partial<UnauthorizedError>);
  });

  it("returns the same generic error for an unknown email", async () => {
    const { service } = createService();
    await expect(
      service.login({
        email: "unknown@example.com",
        password: "password123",
      }),
    ).rejects.toMatchObject({
      name: "UnauthorizedError",
      code: "INVALID_CREDENTIALS",
      message: "Invalid credentials",
    } satisfies Partial<UnauthorizedError>);
  });
});
