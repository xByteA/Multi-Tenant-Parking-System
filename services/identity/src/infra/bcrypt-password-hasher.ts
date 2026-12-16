import bcrypt from "bcryptjs";
import type { PasswordHasher } from "../domain/ports.js";

export class BcryptPasswordHasher implements PasswordHasher {
  public async hash(password: string): Promise<string> {
    return bcrypt.hash(password, 12);
  }

  public async verify(
    password: string,
    passwordHash: string,
  ): Promise<boolean> {
    return bcrypt.compare(password, passwordHash);
  }
}
