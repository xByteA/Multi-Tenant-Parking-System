import { describe, expect, it } from "vitest";
import {
  NotFoundError,
  ValidationError,
} from "@parking/grpc-kit";
import { ParkingService } from "./parking.service.js";
import type { ParkingRepository } from "./ports.js";
import type {
  CreateLotInput,
  CreateZoneInput,
  Lot,
  Slot,
  Zone,
} from "./parking.types.js";

class InMemoryParkingRepository implements ParkingRepository {
  public readonly lots = new Map<string, Lot>();
  public readonly zones = new Map<string, Zone>();
  public readonly slots = new Map<string, Slot>();

  public async createLot(input: CreateLotInput): Promise<Lot> {
    const lot = makeLot(input.operatorId);
    this.lots.set(lot.id, lot);
    return lot;
  }

  public async listLots(operatorId: string): Promise<Lot[]> {
    return [...this.lots.values()].filter((lot) => lot.operatorId === operatorId);
  }

  public async getLot(operatorId: string, lotId: string): Promise<Lot | null> {
    const lot = this.lots.get(lotId);
    return lot?.operatorId === operatorId ? lot : null;
  }

  public async createZone(input: CreateZoneInput): Promise<Zone> {
    const lot = await this.getLot(input.operatorId, input.lotId);
    if (!lot) {
      throw new NotFoundError("LOT_NOT_FOUND", "Lot not found");
    }
    const zone = {
      id: crypto.randomUUID(),
      operatorId: input.operatorId,
      lotId: input.lotId,
      code: input.code,
    };
    this.zones.set(zone.id, zone);
    return zone;
  }

  public async listZones(operatorId: string, lotId: string): Promise<Zone[]> {
    return [...this.zones.values()].filter(
      (zone) => zone.operatorId === operatorId && zone.lotId === lotId,
    );
  }

  public async createSlots(
    operatorId: string,
    zoneId: string,
    count: number,
  ): Promise<Slot[]> {
    const zone = this.zones.get(zoneId);
    if (!zone || zone.operatorId !== operatorId) {
      throw new NotFoundError("ZONE_NOT_FOUND", "Zone not found");
    }
    const existing = [...this.slots.values()].filter(
      (slot) => slot.zoneId === zoneId,
    );
    const created: Slot[] = [];
    for (let index = 1; index <= count; index += 1) {
      const slot: Slot = {
        id: crypto.randomUUID(),
        operatorId,
        lotId: zone.lotId,
        zoneId,
        code: `${zone.code}-${String(existing.length + index).padStart(2, "0")}`,
        enabled: true,
      };
      this.slots.set(slot.id, slot);
      created.push(slot);
    }
    return created;
  }

  public async listSlots(operatorId: string, lotId: string): Promise<Slot[]> {
    return [...this.slots.values()].filter(
      (slot) => slot.operatorId === operatorId && slot.lotId === lotId,
    );
  }

  public async getSlot(operatorId: string, slotId: string): Promise<Slot | null> {
    const slot = this.slots.get(slotId);
    return slot?.operatorId === operatorId ? slot : null;
  }

  public async setSlotEnabled(
    operatorId: string,
    slotId: string,
    enabled: boolean,
  ): Promise<Slot> {
    const slot = await this.getSlot(operatorId, slotId);
    if (!slot) {
      throw new NotFoundError("SLOT_NOT_FOUND", "Slot not found");
    }
    const updated = { ...slot, enabled };
    this.slots.set(slotId, updated);
    return updated;
  }
}

function makeLot(operatorId: string): Lot {
  return {
    id: crypto.randomUUID(),
    operatorId,
    nameAr: "موقف القاهرة",
    nameEn: "Cairo Lot",
    address: "Main Street",
    city: "Cairo",
    latitude: 30,
    longitude: 31,
    status: "ACTIVE",
    createdAt: new Date(),
  };
}

function createFixture(): {
  service: ParkingService;
  repository: InMemoryParkingRepository;
  operatorId: string;
  lotId: string;
} {
  const repository = new InMemoryParkingRepository();
  const operatorId = "10000000-0000-4000-8000-000000000001";
  const lot = makeLot(operatorId);
  repository.lots.set(lot.id, lot);
  return {
    service: new ParkingService(repository),
    repository,
    operatorId,
    lotId: lot.id,
  };
}

describe("ParkingService", () => {
  it("creates and lists lots", async () => {
    const { service, operatorId } = createFixture();
    const lot = await service.createLot({
      operatorId,
      nameAr: "موقف",
      nameEn: "Parking",
      address: "Street",
      city: "Cairo",
      latitude: 30,
      longitude: 31,
    });
    expect(lot.operatorId).toBe(operatorId);
  });

  it("rejects one-sided coordinates", async () => {
    const { service, operatorId } = createFixture();
    await expect(service.createLot({
      operatorId,
      nameAr: "موقف",
      nameEn: "Parking",
      address: "Street",
      city: "Cairo",
      latitude: 30,
      longitude: null,
    })).rejects.toBeInstanceOf(ValidationError);
  });

  it("creates zones and sequential slots", async () => {
    const { service, repository, operatorId, lotId } = createFixture();
    const zone = await service.createZone({
      operatorId,
      lotId,
      code: "A",
    });
    const slots = await service.createSlots(operatorId, zone.id, 3);
    expect(slots.map((slot) => slot.code)).toEqual(["A-01", "A-02", "A-03"]);
    expect(repository.slots.size).toBe(3);
  });

  it("rejects invalid slot counts", async () => {
    const { service, repository, operatorId, lotId } = createFixture();
    const zone = await repository.createZone({
      operatorId,
      lotId,
      code: "A",
    });
    await expect(
      service.createSlots(operatorId, zone.id, 201),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("hides another operator lot", async () => {
    const { service, lotId } = createFixture();
    await expect(
      service.getLot("20000000-0000-4000-8000-000000000002", lotId),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("hides another operator slot", async () => {
    const { service, repository, operatorId, lotId } = createFixture();
    const zone = await repository.createZone({
      operatorId,
      lotId,
      code: "A",
    });
    const slots = await service.createSlots(operatorId, zone.id, 1);
    const slot = slots[0];
    if (!slot) {
      throw new Error("Expected a created slot");
    }
    await expect(
      service.getSlot(
        "20000000-0000-4000-8000-000000000002",
        slot.id,
      ),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("enables and disables a slot", async () => {
    const { service, repository, operatorId, lotId } = createFixture();
    const zone = await repository.createZone({
      operatorId,
      lotId,
      code: "A",
    });
    const slots = await service.createSlots(operatorId, zone.id, 1);
    const slot = slots[0];
    if (!slot) {
      throw new Error("Expected a created slot");
    }
    const disabled = await service.setSlotEnabled(
      operatorId,
      slot.id,
      false,
    );
    expect(disabled.enabled).toBe(false);
  });
});
