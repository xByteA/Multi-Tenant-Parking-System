import {
  ConflictError,
  NotFoundError,
} from "@parking/grpc-kit";
import type { Pool } from "pg";
import type {
  ReservationsRepository,
} from "../domain/ports.js";
import type {
  OccupiedSlot,
  Reservation,
  ReserveInput,
} from "../domain/reservation.types.js";

interface ReservationRow {
  readonly id: string;
  readonly operator_id: string;
  readonly lot_id: string;
  readonly slot_id: string;
  readonly slot_code: string;
  readonly user_id: string;
  readonly vehicle_plate: string | null;
  readonly reserved_at: Date;
  readonly expires_at: Date | null;
  readonly released_at: Date | null;
}

interface PostgresError {
  readonly code?: string;
  readonly constraint?: string;
}

export class PgReservationsRepository implements ReservationsRepository {
  public constructor(private readonly pool: Pool) {}

  public async insert(
    input: ReserveInput,
    slotCode: string,
    expiresAt: Date | null,
  ): Promise<Reservation> {
    try {
      const result = await this.pool.query<ReservationRow>(
        `INSERT INTO reservations
          (operator_id, lot_id, slot_id, slot_code, user_id, vehicle_plate, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [
          input.operatorId,
          input.lotId,
          input.slotId,
          slotCode,
          input.userId,
          input.vehiclePlate,
          expiresAt,
        ],
      );
      return mapReservation(result.rows[0]);
    } catch (error: unknown) {
      throw translatePostgresError(error);
    }
  }

  public async release(
    operatorId: string,
    userId: string,
    reservationId: string,
  ): Promise<Reservation | null> {
    const result = await this.pool.query<ReservationRow>(
      `UPDATE reservations
       SET released_at = now(), release_reason = 'USER'
       WHERE id = $1
         AND operator_id = $2
         AND user_id = $3
         AND released_at IS NULL
       RETURNING *`,
      [reservationId, operatorId, userId],
    );
    return result.rows[0] ? mapReservation(result.rows[0]) : null;
  }

  public async findById(reservationId: string): Promise<Reservation | null> {
    const result = await this.pool.query<ReservationRow>(
      "SELECT * FROM reservations WHERE id = $1",
      [reservationId],
    );
    return result.rows[0] ? mapReservation(result.rows[0]) : null;
  }

  public async findActiveByUser(
    operatorId: string,
    userId: string,
  ): Promise<Reservation | null> {
    const result = await this.pool.query<ReservationRow>(
      `SELECT * FROM reservations
       WHERE operator_id = $1 AND user_id = $2 AND released_at IS NULL`,
      [operatorId, userId],
    );
    return result.rows[0] ? mapReservation(result.rows[0]) : null;
  }

  public async listOccupied(
    operatorId: string,
    lotId: string,
  ): Promise<OccupiedSlot[]> {
    const result = await this.pool.query<{ slot_id: string; user_id: string }>(
      `SELECT slot_id, user_id FROM reservations
       WHERE operator_id = $1 AND lot_id = $2 AND released_at IS NULL`,
      [operatorId, lotId],
    );
    return result.rows.map((row) => ({
      slotId: row.slot_id,
      userId: row.user_id,
    }));
  }

  public async expireOverdue(): Promise<number> {
    const result = await this.pool.query(
      `UPDATE reservations
       SET released_at = now(), release_reason = 'EXPIRED'
       WHERE expires_at < now() AND released_at IS NULL`,
    );
    return result.rowCount ?? 0;
  }
}

function mapReservation(row: ReservationRow | undefined): Reservation {
  if (!row) {
    throw new NotFoundError(
      "RESERVATION_NOT_FOUND",
      "Reservation not found",
    );
  }
  return {
    id: row.id,
    operatorId: row.operator_id,
    lotId: row.lot_id,
    slotId: row.slot_id,
    slotCode: row.slot_code,
    userId: row.user_id,
    vehiclePlate: row.vehicle_plate,
    reservedAt: row.reserved_at,
    expiresAt: row.expires_at,
    releasedAt: row.released_at,
  };
}

function translatePostgresError(error: unknown): unknown {
  if (!isPostgresError(error)) {
    return error;
  }
  if (error.code === "23505" &&
      error.constraint === "uq_active_reservation_per_slot") {
    return new ConflictError(
      "SLOT_ALREADY_OCCUPIED",
      "Slot is already occupied",
    );
  }
  if (error.code === "23505" &&
      error.constraint === "uq_active_reservation_per_user_operator") {
    return new ConflictError(
      "ACTIVE_RESERVATION_EXISTS",
      "You already have an active reservation here",
    );
  }
  if (error.code === "23505") {
    return new ConflictError(
      "RESERVATION_CONFLICT",
      "Reservation conflict",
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
