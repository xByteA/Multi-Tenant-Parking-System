export type PlatformRole = "USER" | "PLATFORM_ADMIN";

export interface User {
  readonly id: string;
  readonly fullName: string;
  readonly email: string;
  readonly phone: string;
  readonly role: PlatformRole;
  readonly createdAt: Date;
}

export interface UserWithPassword extends User {
  readonly passwordHash: string;
}

export interface RegisterInput {
  readonly fullName: string;
  readonly email: string;
  readonly phone: string;
  readonly password: string;
}

export interface LoginInput {
  readonly email: string;
  readonly password: string;
}
