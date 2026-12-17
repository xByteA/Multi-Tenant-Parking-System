import type {
  Governorate,
  Lot,
  Operator,
  User,
  Reservation,
} from "@parking/proto-gen";

export interface PublicUser {
  readonly id: string;
  readonly fullName: string;
  readonly email: string;
  readonly phone: string | null;
}

export interface PublicReservation {
  readonly id: string;
  readonly lotId: string;
  readonly slotId: string;
  readonly slotCode: string;
  readonly vehiclePlate: string | null;
  readonly reservedAt: string;
  readonly expiresAt: string | null;
  readonly releasedAt: string | null;
}

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone || null,
  };
}

export function toPublicOperator(operator: Operator): Record<string, unknown> {
  return {
    id: operator.id,
    slug: operator.slug,
    nameAr: operator.nameAr,
    nameEn: operator.nameEn,
    governorateCode: operator.governorateCode,
    contactPhone: operator.contactPhone,
    brandColor: operator.brandColor,
    logoUrl: operator.logoUrl || null,
    defaultLanguage: operator.defaultLanguage,
    maxReservationMinutes: operator.maxReservationMinutes,
    status: operator.status === 2 ? "SUSPENDED" : "ACTIVE",
  };
}

export function toPublicGovernorate(governorate: Governorate): Governorate {
  return governorate;
}

export function toPublicLot(lot: Lot): Record<string, unknown> {
  return {
    id: lot.id,
    operatorId: lot.operatorId,
    nameAr: lot.nameAr,
    nameEn: lot.nameEn,
    address: lot.address,
    city: lot.city,
    latitude: lot.latitude,
    longitude: lot.longitude,
    status: lot.status === 2 ? "CLOSED" : "ACTIVE",
  };
}

export function toPublicReservation(
  reservation: Reservation,
): PublicReservation {
  return {
    id: reservation.id,
    lotId: reservation.lotId,
    slotId: reservation.slotId,
    slotCode: reservation.slotCode,
    vehiclePlate: reservation.vehiclePlate || null,
    reservedAt: reservation.reservedAt?.toISOString()
      ?? new Date(0).toISOString(),
    expiresAt: reservation.expiresAt?.toISOString() ?? null,
    releasedAt: reservation.releasedAt?.toISOString() ?? null,
  };
}
