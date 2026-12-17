import {
  ConflictError,
  NotFoundError,
} from "@parking/grpc-kit";
import type { Pool } from "pg";
import type { ParkingRepository } from "../domain/ports.js";
import type {
  CreateLotInput,
  CreateZoneInput,
  Lot,
  LotStatus,
  Slot,
  Zone,
} from "../domain/parking.types.js";

interface PostgresError {
  readonly code?: string;
  readonly constraint?: string;
}

interface LotRow {
  readonly id: string;
  readonly operator_id: string;
  readonly name_ar: string;
  readonly name_en: string;
  readonly address: string;
  readonly city: string;
  readonly latitude: string | null;
  readonly longitude: string | null;
  readonly status: LotStatus;
  readonly created_at: Date;
}

interface ZoneRow {
  readonly id: string;
  readonly operator_id: string;
  readonly lot_id: string;
  readonly code: string;
}

interface SlotRow {
  readonly id: string;
  readonly operator_id: string;
  readonly lot_id: string;
  readonly zone_id: string;
  readonly code: string;
  readonly enabled: boolean;
}

export class PgParkingRepository implements ParkingRepository {
  public constructor(private readonly pool: Pool) {}

  public async createLot(input: CreateLotInput): Promise<Lot> {
    try {
      const result = await this.pool.query<LotRow>(
        `INSERT INTO parking_lots
          (operator_id, name_ar, name_en, address, city, latitude, longitude)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [
          input.operatorId,
          input.nameAr,
          input.nameEn,
          input.address,
          input.city,
          input.latitude,
          input.longitude,
        ],
      );
      return mapLot(result.rows[0]);
    } catch (error: unknown) {
      throw translatePostgresError(error);
    }
  }

  public async listLots(operatorId: string): Promise<Lot[]> {
    const result = await this.pool.query<LotRow>(
      "SELECT * FROM parking_lots WHERE operator_id = $1 ORDER BY created_at",
      [operatorId],
    );
    return result.rows.map(mapLot);
  }

  public async getLot(
    operatorId: string,
    lotId: string,
  ): Promise<Lot | null> {
    const result = await this.pool.query<LotRow>(
      "SELECT * FROM parking_lots WHERE operator_id = $1 AND id = $2",
      [operatorId, lotId],
    );
    return result.rows[0] ? mapLot(result.rows[0]) : null;
  }

  public async createZone(input: CreateZoneInput): Promise<Zone> {
    try {
      const lot = await this.pool.query(
        `SELECT 1 FROM parking_lots
         WHERE operator_id = $1 AND id = $2`,
        [input.operatorId, input.lotId],
      );
      if (!lot.rows[0]) {
        throw new NotFoundError("LOT_NOT_FOUND", "Lot not found");
      }
      const result = await this.pool.query<ZoneRow>(
        `INSERT INTO parking_zones (operator_id, lot_id, code)
         VALUES ($1, $2, $3)
         RETURNING *`,
        [input.operatorId, input.lotId, input.code],
      );
      return mapZone(result.rows[0]);
    } catch (error: unknown) {
      throw translatePostgresError(error);
    }
  }

  public async listZones(
    operatorId: string,
    lotId: string,
  ): Promise<Zone[]> {
    const result = await this.pool.query<ZoneRow>(
      `SELECT * FROM parking_zones
       WHERE operator_id = $1 AND lot_id = $2
       ORDER BY code`,
      [operatorId, lotId],
    );
    return result.rows.map(mapZone);
  }

  public async createSlots(
    operatorId: string,
    zoneId: string,
    count: number,
  ): Promise<Slot[]> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const zoneResult = await client.query<ZoneRow>(
        `SELECT * FROM parking_zones
         WHERE operator_id = $1 AND id = $2
         FOR UPDATE`,
        [operatorId, zoneId],
      );
      const zone = zoneResult.rows[0];
      if (!zone) {
        throw new NotFoundError("ZONE_NOT_FOUND", "Zone not found");
      }
      const highest = await findHighestSlotNumber(client, zone);
      const slots: Slot[] = [];
      for (let offset = 1; offset <= count; offset += 1) {
        const number = highest + offset;
        const code = `${zone.code}-${String(number).padStart(2, "0")}`;
        const slotResult = await client.query<SlotRow>(
          `INSERT INTO parking_slots
            (operator_id, lot_id, zone_id, code, enabled)
           VALUES ($1, $2, $3, $4, true)
           RETURNING *`,
          [operatorId, zone.lot_id, zone.id, code],
        );
        slots.push(mapSlot(slotResult.rows[0]));
      }
      await client.query("COMMIT");
      return slots;
    } catch (error: unknown) {
      await client.query("ROLLBACK");
      throw translatePostgresError(error);
    } finally {
      client.release();
    }
  }

  public async listSlots(
    operatorId: string,
    lotId: string,
  ): Promise<Slot[]> {
    const result = await this.pool.query<SlotRow>(
      `SELECT * FROM parking_slots
       WHERE operator_id = $1 AND lot_id = $2
       ORDER BY code`,
      [operatorId, lotId],
    );
    return result.rows.map(mapSlot);
  }

  public async getSlot(
    operatorId: string,
    slotId: string,
  ): Promise<Slot | null> {
    const result = await this.pool.query<SlotRow>(
      "SELECT * FROM parking_slots WHERE operator_id = $1 AND id = $2",
      [operatorId, slotId],
    );
    return result.rows[0] ? mapSlot(result.rows[0]) : null;
  }

  public async setSlotEnabled(
    operatorId: string,
    slotId: string,
    enabled: boolean,
  ): Promise<Slot> {
    const result = await this.pool.query<SlotRow>(
      `UPDATE parking_slots SET enabled = $3
       WHERE operator_id = $1 AND id = $2
       RETURNING *`,
      [operatorId, slotId, enabled],
    );
    if (!result.rows[0]) {
      throw new NotFoundError("SLOT_NOT_FOUND", "Slot not found");
    }
    return mapSlot(result.rows[0]);
  }
}

async function findHighestSlotNumber(
  client: { query<T>(query: string, values?: unknown[]): Promise<{ rows: T[] }> },
  zone: ZoneRow,
): Promise<number> {
  const result = await client.query<{ code: string }>(
    `SELECT code FROM parking_slots
     WHERE operator_id = $1 AND zone_id = $2`,
    [zone.operator_id, zone.id],
  );
  let highest = 0;
  for (const row of result.rows) {
    const suffix = row.code.slice(zone.code.length + 1);
    const number = Number(suffix);
    if (Number.isInteger(number)) {
      highest = Math.max(highest, number);
    }
  }
  return highest;
}

function mapLot(row: LotRow | undefined): Lot {
  if (!row) {
    throw new NotFoundError("LOT_NOT_FOUND", "Lot not found");
  }
  return {
    id: row.id,
    operatorId: row.operator_id,
    nameAr: row.name_ar,
    nameEn: row.name_en,
    address: row.address,
    city: row.city,
    latitude: row.latitude === null ? null : Number(row.latitude),
    longitude: row.longitude === null ? null : Number(row.longitude),
    status: row.status,
    createdAt: row.created_at,
  };
}

function mapZone(row: ZoneRow | undefined): Zone {
  if (!row) {
    throw new NotFoundError("ZONE_NOT_FOUND", "Zone not found");
  }
  return {
    id: row.id,
    operatorId: row.operator_id,
    lotId: row.lot_id,
    code: row.code,
  };
}

function mapSlot(row: SlotRow | undefined): Slot {
  if (!row) {
    throw new NotFoundError("SLOT_NOT_FOUND", "Slot not found");
  }
  return {
    id: row.id,
    operatorId: row.operator_id,
    lotId: row.lot_id,
    zoneId: row.zone_id,
    code: row.code,
    enabled: row.enabled,
  };
}

function translatePostgresError(error: unknown): unknown {
  if (!isPostgresError(error)) {
    return error;
  }
  if (error.code === "23505") {
    return new ConflictError(
      "CODE_ALREADY_EXISTS",
      "Code already exists in this lot",
    );
  }
  if (error.code === "23503") {
    return new NotFoundError("NOT_FOUND", "Referenced resource not found");
  }
  return error;
}

function isPostgresError(error: unknown): error is PostgresError {
  return typeof error === "object" && error !== null;
}
