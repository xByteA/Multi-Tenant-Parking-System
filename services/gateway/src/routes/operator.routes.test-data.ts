import {
  LotStatus,
  OperatorStatus,
  type Lot,
  type Operator,
  type Slot,
  type Zone,
} from "@parking/proto-gen";

export const routeIds = {
  operator: "10000000-0000-4000-8000-000000000001",
  lot: "20000000-0000-4000-8000-000000000001",
  zone: "30000000-0000-4000-8000-000000000001",
  slot: "40000000-0000-4000-8000-000000000001",
  driver: "50000000-0000-4000-8000-000000000001",
  manager: "50000000-0000-4000-8000-000000000002",
  owner: "50000000-0000-4000-8000-000000000003",
  platformAdmin: "50000000-0000-4000-8000-000000000004",
  nonMember: "50000000-0000-4000-8000-000000000005",
  invitee: "50000000-0000-4000-8000-000000000006",
};

export function makeOperator(): Operator {
  return {
    id: routeIds.operator,
    slug: "cairo",
    nameAr: "موقف القاهرة",
    nameEn: "Cairo Parking",
    governorateCode: "EG-C",
    contactPhone: "",
    brandColor: "#2563EB",
    logoUrl: "",
    defaultLanguage: "ar",
    maxReservationMinutes: 0,
    status: OperatorStatus.OPERATOR_STATUS_ACTIVE,
  };
}

export function makeLot(id: string): Lot {
  return {
    id,
    operatorId: routeIds.operator,
    nameAr: "موقف القاهرة",
    nameEn: "Cairo Lot",
    address: "Main Street",
    city: "Cairo",
    latitude: 0,
    longitude: 0,
    status: LotStatus.LOT_STATUS_ACTIVE,
  };
}

export function makeZone(): Zone {
  return {
    id: routeIds.zone,
    operatorId: routeIds.operator,
    lotId: routeIds.lot,
    code: "A",
  };
}

export function makeSlot(id = routeIds.slot, enabled = true): Slot {
  return {
    id,
    operatorId: routeIds.operator,
    lotId: routeIds.lot,
    zoneId: routeIds.zone,
    code: "A-01",
    enabled,
  };
}
