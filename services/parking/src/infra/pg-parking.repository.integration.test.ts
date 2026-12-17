import { describe, expect, it } from "vitest";
import { Pool } from "pg";
import { PgParkingRepository } from "./pg-parking.repository.js";

const databaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("PgParkingRepository integration", () => {
  it("creates concurrent slots with sequential unique codes", async () => {
    if (!databaseUrl) {
      return;
    }
    const pool = new Pool({ connectionString: databaseUrl, max: 5 });
    const repository = new PgParkingRepository(pool);
    const operatorId = crypto.randomUUID();
    try {
      await pool.query("DELETE FROM parking_lots WHERE operator_id = $1", [operatorId]);
      const lot = await repository.createLot({
        operatorId,
        nameAr: "موقف",
        nameEn: "Test Lot",
        address: "Street",
        city: "Cairo",
        latitude: 30,
        longitude: 31,
      });
      const zone = await repository.createZone({
        operatorId,
        lotId: lot.id,
        code: "A",
      });
      const batches = await Promise.all([
        repository.createSlots(operatorId, zone.id, 3),
        repository.createSlots(operatorId, zone.id, 3),
      ]);
      const codes = batches.flat().map((slot) => slot.code).sort();
      expect(codes).toEqual(["A-01", "A-02", "A-03", "A-04", "A-05", "A-06"]);
      expect(new Set(codes).size).toBe(6);
    } finally {
      await pool.query("DELETE FROM parking_lots WHERE operator_id = $1", [operatorId]);
      await pool.end();
    }
  });

  it("does not expose another operator's lot or slot", async () => {
    if (!databaseUrl) {
      return;
    }
    const pool = new Pool({ connectionString: databaseUrl, max: 5 });
    const repository = new PgParkingRepository(pool);
    const operatorA = crypto.randomUUID();
    const operatorB = crypto.randomUUID();
    try {
      const lotA = await repository.createLot({
        operatorId: operatorA,
        nameAr: "موقف أ",
        nameEn: "Lot A",
        address: "A",
        city: "Cairo",
        latitude: null,
        longitude: null,
      });
      expect(await repository.getLot(operatorB, lotA.id)).toBeNull();
      const zoneA = await repository.createZone({
        operatorId: operatorA,
        lotId: lotA.id,
        code: "A",
      });
      const [slot] = await repository.createSlots(operatorA, zoneA.id, 1);
      if (!slot) {
        throw new Error("Expected a created slot");
      }
      expect(await repository.getSlot(operatorB, slot.id)).toBeNull();
    } finally {
      await pool.query("DELETE FROM parking_lots WHERE operator_id = ANY($1)", [
        [operatorA, operatorB],
      ]);
      await pool.end();
    }
  });
});
