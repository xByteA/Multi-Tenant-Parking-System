import { describe, expect, it } from "vitest";
import { Pool } from "pg";
import { PgReservationsRepository } from "./pg-reservations.repository.js";

const databaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("PgReservationsRepository integration", () => {
  it("handles parallel reserves and releases", async () => {
    if (!databaseUrl) {
      return;
    }
    const pool = new Pool({ connectionString: databaseUrl, max: 10 });
    const repository = new PgReservationsRepository(pool);
    const operatorId = crypto.randomUUID();
    const lotId = crypto.randomUUID();
    const slotId = crypto.randomUUID();
    try {
      await pool.query("DELETE FROM reservations WHERE operator_id = $1", [operatorId]);
      const reserves = await Promise.allSettled(
        Array.from({ length: 10 }, (_, index) =>
          repository.insert(
            {
              operatorId,
              lotId,
              slotId,
              userId: crypto.randomUUID(),
              vehiclePlate: `TEST-${index}`,
            },
            "A-01",
            null,
          ),
        ),
      );
      expect(reserves.filter((result) => result.status === "fulfilled")).toHaveLength(1);
      expect(reserves.filter((result) => result.status === "rejected")).toHaveLength(9);

      const active = await pool.query<{ id: string }>(
        "SELECT id FROM reservations WHERE operator_id = $1 AND released_at IS NULL",
        [operatorId],
      );
      const reservationId = active.rows[0]?.id;
      if (!reservationId) {
        throw new Error("Expected one active reservation");
      }
      const owner = await pool.query<{ user_id: string }>(
        "SELECT user_id FROM reservations WHERE id = $1",
        [reservationId],
      );
      const userId = owner.rows[0]?.user_id;
      if (!userId) {
        throw new Error("Expected reservation owner");
      }
      const releases = await Promise.allSettled(
        Array.from({ length: 10 }, () =>
          repository.release(operatorId, userId, reservationId),
        ),
      );
      const successfulReleases = releases.filter(
        (result) =>
          result.status === "fulfilled" &&
          result.value !== null,
      );
      expect(successfulReleases).toHaveLength(1);
      const releasedCount = await pool.query<{ count: string }>(
        "SELECT count(*)::text AS count FROM reservations WHERE id = $1 AND released_at IS NULL",
        [reservationId],
      );
      expect(releasedCount.rows[0]?.count).toBe("0");
    } finally {
      await pool.query("DELETE FROM reservations WHERE operator_id = $1", [operatorId]);
      await pool.end();
    }
  });

  it("allows one user across operators and expires overdue rows", async () => {
    if (!databaseUrl) {
      return;
    }
    const pool = new Pool({ connectionString: databaseUrl, max: 5 });
    const repository = new PgReservationsRepository(pool);
    const userId = crypto.randomUUID();
    const operatorA = crypto.randomUUID();
    const operatorB = crypto.randomUUID();
    try {
      await repository.insert({
        operatorId: operatorA,
        lotId: crypto.randomUUID(),
        slotId: crypto.randomUUID(),
        userId,
        vehiclePlate: null,
      }, "A-01", new Date(Date.now() - 1000));
      await repository.insert({
        operatorId: operatorB,
        lotId: crypto.randomUUID(),
        slotId: crypto.randomUUID(),
        userId,
        vehiclePlate: null,
      }, "A-01", new Date(Date.now() - 1000));
      expect(await repository.expireOverdue()).toBeGreaterThanOrEqual(2);
    } finally {
      await pool.query(
        "DELETE FROM reservations WHERE operator_id = ANY($1)",
        [[operatorA, operatorB]],
      );
      await pool.end();
    }
  });
});
