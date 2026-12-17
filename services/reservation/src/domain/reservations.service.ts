import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@parking/grpc-kit";
import type {
  OperatorSettingsPort,
  ReservationsRepository,
  SlotCatalogPort,
} from "./ports.js";
import type {
  OccupiedSlot,
  Reservation,
  ReserveInput,
} from "./reservation.types.js";

export class ReservationsService {
  public constructor(
    private readonly repository: ReservationsRepository,
    private readonly slots: SlotCatalogPort,
    private readonly operators: OperatorSettingsPort,
  ) {}

  public async reserve(input: ReserveInput): Promise<Reservation> {
    const slot = await this.slots.getSlot(input.operatorId, input.slotId);
    if (slot.operatorId !== input.operatorId ||
        slot.lotId !== input.lotId) {
      throw new NotFoundError(
        "SLOT_NOT_FOUND",
        "Slot not found",
      );
    }
    if (!slot.enabled) {
      throw new ConflictError(
        "SLOT_DISABLED",
        "Slot is disabled",
        "wrong_state",
      );
    }
    const operator = await this.operators.getOperator(input.operatorId);
    const expiresAt = operator.maxReservationMinutes === 0
      ? null
      : new Date(
          Date.now() + operator.maxReservationMinutes * 60_000,
        );
    return this.repository.insert(input, slot.code, expiresAt);
  }

  public async release(
    operatorId: string,
    userId: string,
    reservationId: string,
  ): Promise<Reservation> {
    const released = await this.repository.release(
      operatorId,
      userId,
      reservationId,
    );
    if (released) {
      return released;
    }
    const reservation = await this.repository.findById(reservationId);
    if (!reservation) {
      throw new NotFoundError(
        "RESERVATION_NOT_FOUND",
        "Reservation not found",
      );
    }
    if (reservation.operatorId !== operatorId ||
        reservation.userId !== userId) {
      throw new ForbiddenError(
        "RESERVATION_NOT_OWNED",
        "Reservation belongs to another user",
      );
    }
    throw new ConflictError(
      "RESERVATION_ALREADY_RELEASED",
      "Reservation already released",
      "wrong_state",
    );
  }

  public async getActive(
    operatorId: string,
    userId: string,
  ): Promise<Reservation | null> {
    return this.repository.findActiveByUser(operatorId, userId);
  }

  public async listOccupied(
    operatorId: string,
    lotId: string,
  ): Promise<OccupiedSlot[]> {
    return this.repository.listOccupied(operatorId, lotId);
  }

  public async expireOverdue(): Promise<number> {
    return this.repository.expireOverdue();
  }
}
