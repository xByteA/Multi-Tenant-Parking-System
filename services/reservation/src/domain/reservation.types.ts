export interface Reservation {
  readonly id: string;
  readonly operatorId: string;
  readonly lotId: string;
  readonly slotId: string;
  readonly slotCode: string;
  readonly userId: string;
  readonly vehiclePlate: string | null;
  readonly reservedAt: Date;
  readonly expiresAt: Date | null;
  readonly releasedAt: Date | null;
}

export interface OccupiedSlot {
  readonly slotId: string;
  readonly userId: string;
}

export interface ReserveInput {
  readonly operatorId: string;
  readonly userId: string;
  readonly lotId: string;
  readonly slotId: string;
  readonly vehiclePlate: string | null;
}
