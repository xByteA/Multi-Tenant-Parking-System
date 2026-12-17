export type OperatorStatus = "ACTIVE" | "SUSPENDED";
export type MemberRole = "OWNER" | "MANAGER";
export type DefaultLanguage = "ar" | "en";

export interface Governorate {
  readonly code: string;
  readonly nameEn: string;
  readonly nameAr: string;
}

export interface Operator {
  readonly id: string;
  readonly slug: string;
  readonly nameAr: string;
  readonly nameEn: string;
  readonly governorateCode: string;
  readonly contactPhone: string;
  readonly brandColor: string;
  readonly logoUrl: string;
  readonly defaultLanguage: DefaultLanguage;
  readonly maxReservationMinutes: number;
  readonly status: OperatorStatus;
  readonly createdAt: Date;
}

export interface Membership {
  readonly operatorId: string;
  readonly userId: string;
  readonly role: MemberRole;
  readonly createdAt: Date;
}

export interface CreateOperatorInput {
  readonly ownerUserId: string;
  readonly slug: string;
  readonly nameAr: string;
  readonly nameEn: string;
  readonly governorateCode: string;
  readonly contactPhone: string;
}

export interface UpdateOperatorInput {
  readonly operatorId: string;
  readonly nameAr: string;
  readonly nameEn: string;
  readonly contactPhone: string;
  readonly brandColor: string;
  readonly logoUrl: string;
  readonly defaultLanguage: DefaultLanguage;
  readonly maxReservationMinutes: number;
}
