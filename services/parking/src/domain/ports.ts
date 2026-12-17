import type {
  CreateLotInput,
  CreateZoneInput,
  Lot,
  Slot,
  Zone,
} from "./parking.types.js";

export interface ParkingRepository {
  createLot(input: CreateLotInput): Promise<Lot>;
  listLots(operatorId: string): Promise<Lot[]>;
  getLot(operatorId: string, lotId: string): Promise<Lot | null>;
  createZone(input: CreateZoneInput): Promise<Zone>;
  listZones(operatorId: string, lotId: string): Promise<Zone[]>;
  createSlots(
    operatorId: string,
    zoneId: string,
    count: number,
  ): Promise<Slot[]>;
  listSlots(operatorId: string, lotId: string): Promise<Slot[]>;
  getSlot(operatorId: string, slotId: string): Promise<Slot | null>;
  setSlotEnabled(
    operatorId: string,
    slotId: string,
    enabled: boolean,
  ): Promise<Slot>;
}
