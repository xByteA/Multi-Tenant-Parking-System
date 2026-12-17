import type {
  OccupiedSlot,
  Reservation,
  ReserveInput,
} from "./reservation.types.js";

export interface ReservationsRepository {
  insert(
    input: ReserveInput,
    slotCode: string,
    expiresAt: Date | null,
  ): Promise<Reservation>;
  release(
    operatorId: string,
    userId: string,
    reservationId: string,
  ): Promise<Reservation | null>;
  findById(reservationId: string): Promise<Reservation | null>;
  findActiveByUser(
    operatorId: string,
    userId: string,
  ): Promise<Reservation | null>;
  listOccupied(
    operatorId: string,
    lotId: string,
  ): Promise<OccupiedSlot[]>;
  expireOverdue(): Promise<number>;
}

export interface SlotCatalogPort {
  getSlot(
    operatorId: string,
    slotId: string,
  ): Promise<{
    readonly operatorId: string;
    readonly lotId: string;
    readonly code: string;
    readonly enabled: boolean;
  }>;
}

export interface OperatorSettingsPort {
  getOperator(operatorId: string): Promise<{
    readonly maxReservationMinutes: number;
  }>;
}
