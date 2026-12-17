import { describe, expect, it } from "vitest";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnavailableError,
} from "@parking/grpc-kit";
import { ReservationsService } from "./reservations.service.js";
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

class FakeRepository implements ReservationsRepository {
  public readonly reservations = new Map<string, Reservation>();
  public insertCalls = 0;

  public async insert(
    input: ReserveInput,
    slotCode: string,
    expiresAt: Date | null,
  ): Promise<Reservation> {
    this.insertCalls += 1;
    for (const item of this.reservations.values()) {
      if (!item.releasedAt &&
          (item.slotId === input.slotId ||
           (item.operatorId === input.operatorId &&
            item.userId === input.userId))) {
        throw new ConflictError(
          "RESERVATION_CONFLICT",
          "Reservation conflict",
        );
      }
    }
    const reservation: Reservation = {
      id: crypto.randomUUID(),
      operatorId: input.operatorId,
      lotId: input.lotId,
      slotId: input.slotId,
      slotCode,
      userId: input.userId,
      vehiclePlate: input.vehiclePlate,
      reservedAt: new Date(),
      expiresAt,
      releasedAt: null,
    };
    this.reservations.set(reservation.id, reservation);
    return reservation;
  }

  public async release(
    operatorId: string,
    userId: string,
    reservationId: string,
  ): Promise<Reservation | null> {
    const reservation = this.reservations.get(reservationId);
    if (!reservation || reservation.releasedAt ||
        reservation.operatorId !== operatorId ||
        reservation.userId !== userId) {
      return null;
    }
    const released = { ...reservation, releasedAt: new Date() };
    this.reservations.set(reservationId, released);
    return released;
  }

  public async findById(reservationId: string): Promise<Reservation | null> {
    return this.reservations.get(reservationId) ?? null;
  }

  public async findActiveByUser(
    operatorId: string,
    userId: string,
  ): Promise<Reservation | null> {
    for (const item of this.reservations.values()) {
      if (!item.releasedAt &&
          item.operatorId === operatorId &&
          item.userId === userId) {
        return item;
      }
    }
    return null;
  }

  public async listOccupied(
    operatorId: string,
    lotId: string,
  ): Promise<OccupiedSlot[]> {
    return [...this.reservations.values()]
      .filter((item) =>
        !item.releasedAt &&
        item.operatorId === operatorId &&
        item.lotId === lotId)
      .map((item) => ({
        slotId: item.slotId,
        userId: item.userId,
      }));
  }

  public async expireOverdue(): Promise<number> {
    let count = 0;
    for (const [id, item] of this.reservations) {
      if (!item.releasedAt &&
          item.expiresAt &&
          item.expiresAt < new Date()) {
        this.reservations.set(id, {
          ...item,
          releasedAt: new Date(),
        });
        count += 1;
      }
    }
    return count;
  }
}

class FakeSlots implements SlotCatalogPort {
  public down = false;
  public slot = {
    operatorId: "10000000-0000-4000-8000-000000000001",
    lotId: "20000000-0000-4000-8000-000000000001",
    code: "A-01",
    enabled: true,
  };

  public async getSlot(
    operatorId: string,
  ): Promise<typeof this.slot> {
    if (this.down) {
      throw new UnavailableError(
        "PARKING_UNAVAILABLE",
        "Parking dependency unavailable",
      );
    }
    if (operatorId !== this.slot.operatorId) {
      throw new NotFoundError("SLOT_NOT_FOUND", "Slot not found");
    }
    return this.slot;
  }
}

class FakeOperators implements OperatorSettingsPort {
  public down = false;

  public async getOperator(
    operatorId: string,
  ): Promise<{ maxReservationMinutes: number }> {
    void operatorId;
    if (this.down) {
      throw new UnavailableError(
        "OPERATOR_UNAVAILABLE",
        "Operator dependency unavailable",
      );
    }
    return { maxReservationMinutes: 60 };
  }
}

function fixture(): {
  service: ReservationsService;
  repository: FakeRepository;
  slots: FakeSlots;
  operators: FakeOperators;
} {
  const repository = new FakeRepository();
  const slots = new FakeSlots();
  const operators = new FakeOperators();
  return {
    service: new ReservationsService(repository, slots, operators),
    repository,
    slots,
    operators,
  };
}

const baseInput: ReserveInput = {
  operatorId: "10000000-0000-4000-8000-000000000001",
  userId: "30000000-0000-4000-8000-000000000001",
  lotId: "20000000-0000-4000-8000-000000000001",
  slotId: "40000000-0000-4000-8000-000000000001",
  vehiclePlate: "ABC123",
};

describe("ReservationsService", () => {
  it("reserves an enabled slot", async () => {
    const { service } = fixture();
    const reservation = await service.reserve(baseInput);
    expect(reservation.slotCode).toBe("A-01");
  });

  it("rejects disabled slots", async () => {
    const { service, slots } = fixture();
    slots.slot = { ...slots.slot, enabled: false };
    await expect(service.reserve(baseInput)).rejects.toBeInstanceOf(
      ConflictError,
    );
  });

  it("rejects another lot", async () => {
    const { service } = fixture();
    await expect(
      service.reserve({
        ...baseInput,
        lotId: "20000000-0000-4000-8000-000000000099",
      }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("fails closed when parking is down and inserts nothing", async () => {
    const { service, slots, repository } = fixture();
    slots.down = true;
    await expect(service.reserve(baseInput)).rejects.toBeInstanceOf(
      UnavailableError,
    );
    expect(repository.insertCalls).toBe(0);
  });

  it("fails closed when operator settings are down", async () => {
    const { service, operators, repository } = fixture();
    operators.down = true;
    await expect(service.reserve(baseInput)).rejects.toBeInstanceOf(
      UnavailableError,
    );
    expect(repository.insertCalls).toBe(0);
  });

  it("rejects duplicate active slot/user reservations", async () => {
    const { service } = fixture();
    await service.reserve(baseInput);
    await expect(
      service.reserve({
        ...baseInput,
        slotId: "40000000-0000-4000-8000-000000000002",
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("allows release and rejects wrong owner and already released", async () => {
    const { service } = fixture();
    const reservation = await service.reserve(baseInput);
    await expect(
      service.release(
        baseInput.operatorId,
        "30000000-0000-4000-8000-000000000099",
        reservation.id,
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await service.release(
      baseInput.operatorId,
      baseInput.userId,
      reservation.id,
    );
    await expect(
      service.release(
        baseInput.operatorId,
        baseInput.userId,
        reservation.id,
      ),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("expires overdue reservations", async () => {
    const { service, repository } = fixture();
    const reservation = await service.reserve({
      ...baseInput,
    });
    const expired = {
      ...reservation,
      expiresAt: new Date(Date.now() - 1000),
    };
    repository.reservations.set(expired.id, expired);
    expect(await service.expireOverdue()).toBe(1);
  });
});
