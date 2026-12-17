import { ConflictError } from "@parking/grpc-kit";
import type { Pool } from "pg";
import type {
  RegisterInput,
  User,
  UserWithPassword,
} from "../domain/user.types.js";
import type { UsersRepository } from "../domain/ports.js";

interface UserRow {
  readonly id: string;
  readonly full_name: string;
  readonly email: string;
  readonly phone: string | null;
  readonly role: "USER" | "PLATFORM_ADMIN";
  readonly created_at: Date;
  readonly password_hash?: string;
}

interface PostgresError {
  readonly code?: string;
  readonly constraint?: string;
}

export class PgUsersRepository implements UsersRepository {
  public constructor(private readonly pool: Pool) {}

  public async create(
    input: RegisterInput,
    passwordHash: string,
  ): Promise<User> {
    const query = `
      INSERT INTO users (full_name, email, phone, password_hash, role)
      VALUES ($1, $2, $3, $4, 'USER')
      RETURNING id, full_name, email, phone, role, created_at
    `;
    try {
      const result = await this.pool.query<UserRow>(query, [
        input.fullName,
        input.email.trim().toLowerCase(),
        input.phone === "" ? null : input.phone,
        passwordHash,
      ]);
      return mapUser(result.rows[0]);
    } catch (error: unknown) {
      throw translatePostgresError(error);
    }
  }

  public async findById(id: string): Promise<User | null> {
    const result = await this.pool.query<UserRow>(
      `SELECT id, full_name, email, phone, role, created_at
       FROM users WHERE id = $1`,
      [id],
    );
    return result.rows[0] ? mapUser(result.rows[0]) : null;
  }

  public async findByEmail(email: string): Promise<UserWithPassword | null> {
    const result = await this.pool.query<UserRow>(
      `SELECT id, full_name, email, phone, password_hash, role, created_at
       FROM users WHERE email = $1`,
      [email.trim().toLowerCase()],
    );
    const row = result.rows[0];
    if (!row) {
      return null;
    }
    return {
      ...mapUser(row),
      passwordHash: row.password_hash ?? "",
    };
  }
}

function mapUser(row: UserRow | undefined): User {
  if (!row) {
    throw new Error("Database returned no user row");
  }
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone ?? "",
    role: row.role,
    createdAt: row.created_at,
  };
}

function translatePostgresError(error: unknown): unknown {
  if (isPostgresError(error) && error.code === "23505" &&
      error.constraint === "users_email_key") {
    return new ConflictError(
      "EMAIL_ALREADY_REGISTERED",
      "Email already registered",
    );
  }
  return error;
}

function isPostgresError(error: unknown): error is PostgresError {
  return typeof error === "object" && error !== null;
}
