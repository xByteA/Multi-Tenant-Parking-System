import type {
  RegisterInput,
  User,
  UserWithPassword,
} from "./user.types.js";

export interface UsersRepository {
  create(input: RegisterInput, passwordHash: string): Promise<User>;
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<UserWithPassword | null>;
}

export interface PasswordHasher {
  hash(password: string): Promise<string>;
  verify(password: string, passwordHash: string): Promise<boolean>;
}

export interface TokenSigner {
  sign(user: User): Promise<string>;
}
