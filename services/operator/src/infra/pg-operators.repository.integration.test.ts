import { describe, expect, it } from "vitest";
import { Pool } from "pg";
import { PgOperatorsRepository } from "./pg-operators.repository.js";

const databaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("PgOperatorsRepository integration", () => {
  it("rolls back the operator when owner insert fails", async () => {
    if (!databaseUrl) {
      return;
    }
    const pool = new Pool({ connectionString: databaseUrl, max: 5 });
    const repository = new PgOperatorsRepository(pool);
    const slug = `roll-back-${crypto.randomUUID().slice(0, 8)}`;
    try {
      await expect(
        repository.createWithOwner({
          ownerUserId: "not-a-uuid",
          slug,
          nameAr: "اختبار",
          nameEn: "Rollback Test",
          governorateCode: "EG-C",
          contactPhone: "+201234567890",
        }),
      ).rejects.toBeDefined();
      const result = await pool.query(
        "SELECT 1 FROM operators WHERE slug = $1",
        [slug],
      );
      expect(result.rowCount).toBe(0);
    } finally {
      await pool.end();
    }
  });
});
