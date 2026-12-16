import { describe, expect, it } from "vitest";
import { Pool } from "pg";
import { ConflictError } from "@parking/grpc-kit";
import { PgUsersRepository } from "./pg-users.repository.js";

const databaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("PgUsersRepository integration", () => {
  it("registers once and maps duplicate email", async () => {
    if (!databaseUrl) {
      return;
    }
    const pool = new Pool({ connectionString: databaseUrl, max: 5 });
    const repository = new PgUsersRepository(pool);
    const email = `identity-${crypto.randomUUID()}@example.com`;
    try {
      await pool.query("DELETE FROM users WHERE email LIKE 'identity-%'");
      const input = {
        fullName: "Integration User",
        email,
        phone: "+201234567890",
        password: "unused",
      };
      await repository.create(input, "hash");
      await expect(repository.create(input, "hash")).rejects.toBeInstanceOf(
        ConflictError,
      );
    } finally {
      await pool.end();
    }
  });
});
