import {
  NotFoundError,
  ValidationError,
} from "@parking/grpc-kit";
import type { ParkingRepository } from "./ports.js";
import type {
  CreateLotInput,
  CreateZoneInput,
  Lot,
  Slot,
  Zone,
} from "./parking.types.js";

export class ParkingService {
  public constructor(private readonly repository: ParkingRepository) {}

  public async createLot(input: CreateLotInput): Promise<Lot> {
    validateCoordinates(input.latitude, input.longitude);
    if (!input.nameAr.trim() || !input.nameEn.trim()) {
      throw new ValidationError(
        "LOT_NAMES_REQUIRED",
        "Arabic and English lot names are required",
      );
    }
    return this.repository.createLot(input);
  }

  public async listLots(operatorId: string): Promise<Lot[]> {
    return this.repository.listLots(operatorId);
  }

  public async getLot(operatorId: string, lotId: string): Promise<Lot> {
    const lot = await this.repository.getLot(operatorId, lotId);
    return requireLot(lot);
  }

  public async createZone(input: CreateZoneInput): Promise<Zone> {
    if (!/^[A-Z0-9]{1,10}$/.test(input.code)) {
      throw new ValidationError(
        "INVALID_ZONE_CODE",
        "Zone code must contain 1-10 uppercase letters or digits",
      );
    }
    return this.repository.createZone(input);
  }

  public async listZones(operatorId: string, lotId: string): Promise<Zone[]> {
    await this.getLot(operatorId, lotId);
    return this.repository.listZones(operatorId, lotId);
  }

  public async createSlots(
    operatorId: string,
    zoneId: string,
    count: number,
  ): Promise<Slot[]> {
    if (!Number.isInteger(count) || count < 1 || count > 200) {
      throw new ValidationError(
        "INVALID_SLOT_COUNT",
        "Slot count must be between 1 and 200",
      );
    }
    return this.repository.createSlots(operatorId, zoneId, count);
  }

  public async listSlots(operatorId: string, lotId: string): Promise<Slot[]> {
    await this.getLot(operatorId, lotId);
    return this.repository.listSlots(operatorId, lotId);
  }

  public async getSlot(operatorId: string, slotId: string): Promise<Slot> {
    const slot = await this.repository.getSlot(operatorId, slotId);
    return requireSlot(slot);
  }

  public async setSlotEnabled(
    operatorId: string,
    slotId: string,
    enabled: boolean,
  ): Promise<Slot> {
    return this.repository.setSlotEnabled(operatorId, slotId, enabled);
  }
}

function validateCoordinates(
  latitude: number | null,
  longitude: number | null,
): void {
  if ((latitude === null) !== (longitude === null)) {
    throw new ValidationError(
      "INVALID_COORDINATES",
      "Latitude and longitude must be provided together",
    );
  }
  if (latitude !== null && longitude !== null &&
      (latitude < -90 || latitude > 90 ||
       longitude < -180 || longitude > 180)) {
    throw new ValidationError(
      "INVALID_COORDINATES",
      "Invalid latitude or longitude",
    );
  }
}

function requireLot(lot: Lot | null): Lot {
  if (!lot) {
    throw new NotFoundError("LOT_NOT_FOUND", "Lot not found");
  }
  return lot;
}

function requireSlot(slot: Slot | null): Slot {
  if (!slot) {
    throw new NotFoundError("SLOT_NOT_FOUND", "Slot not found");
  }
  return slot;
}
