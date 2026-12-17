export type SlotStatus = "AVAILABLE" | "OCCUPIED" | "DISABLED";
export type OperatorStatus = "ACTIVE" | "SUSPENDED";
export type MemberRole = "OWNER" | "MANAGER";
export type LanguageCode = "ar" | "en";

export interface Slot {
  id: string;
  code: string;
  zoneId: string;
  status: SlotStatus;
  isMine: boolean;
}

export interface Reservation {
  id: string;
  lotId: string;
  slotId: string;
  slotCode: string;
  vehiclePlate: string | null;
  reservedAt: string;
  expiresAt: string | null;
  releasedAt: string | null;
}

export interface User {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
}

export interface Operator {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  governorateCode: string;
  contactPhone: string;
  brandColor: string;
  logoUrl: string | null;
  defaultLanguage: LanguageCode;
  maxReservationMinutes: number;
  status: OperatorStatus;
}

export interface Governorate {
  code: string;
  nameEn: string;
  nameAr: string;
}

export interface Lot {
  id: string;
  operatorId: string;
  nameAr: string;
  nameEn: string;
  address: string;
  city: string;
  latitude: number;
  longitude: number;
  status: "ACTIVE" | "CLOSED";
}

export interface SlotCounters {
  free: number;
  occupied: number;
  disabled: number;
  total: number;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface SlotGrid {
  slots: Slot[];
  counters: SlotCounters;
}

export interface OperatorLot extends Lot {
  counters: SlotCounters;
}
