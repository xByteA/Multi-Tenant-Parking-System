export type LotStatus = "ACTIVE" | "CLOSED";

export interface Lot {
  readonly id: string;
  readonly operatorId: string;
  readonly nameAr: string;
  readonly nameEn: string;
  readonly address: string;
  readonly city: string;
  readonly latitude: number | null;
  readonly longitude: number | null;
  readonly status: LotStatus;
  readonly createdAt: Date;
}

export interface Zone {
  readonly id: string;
  readonly operatorId: string;
  readonly lotId: string;
  readonly code: string;
}

export interface Slot {
  readonly id: string;
  readonly operatorId: string;
  readonly lotId: string;
  readonly zoneId: string;
  readonly code: string;
  readonly enabled: boolean;
}

export interface CreateLotInput {
  readonly operatorId: string;
  readonly nameAr: string;
  readonly nameEn: string;
  readonly address: string;
  readonly city: string;
  readonly latitude: number | null;
  readonly longitude: number | null;
}

export interface CreateZoneInput {
  readonly operatorId: string;
  readonly lotId: string;
  readonly code: string;
}
