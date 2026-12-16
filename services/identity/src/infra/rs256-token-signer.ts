import { SignJWT, importPKCS8 } from "jose";
import type { TokenSigner } from "../domain/ports.js";
import type { User } from "../domain/user.types.js";

export class Rs256TokenSigner implements TokenSigner {
  private readonly privateKey: Promise<CryptoKey>;
  private readonly expiresIn: string;

  public constructor(privateKey: string, expiresIn: string) {
    this.privateKey = importPKCS8(normalizePem(privateKey), "RS256");
    this.expiresIn = expiresIn;
  }

  public async sign(user: User): Promise<string> {
    const key = await this.privateKey;
    return new SignJWT({ role: user.role })
      .setProtectedHeader({ alg: "RS256" })
      .setSubject(user.id)
      .setIssuedAt()
      .setExpirationTime(this.expiresIn)
      .sign(key);
  }
}

function normalizePem(value: string): string {
  return value.includes("\\n") ? value.replaceAll("\\n", "\n") : value;
}
