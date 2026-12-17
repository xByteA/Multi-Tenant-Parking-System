import type { OccupiedSlot, Slot } from "@parking/proto-gen";

export type ComposedSlotStatus = "AVAILABLE" | "OCCUPIED" | "DISABLED";

export interface ComposedSlot {
  readonly id: string;
  readonly code: string;
  readonly zoneId: string;
  readonly status: ComposedSlotStatus;
  readonly isMine: boolean;
}

export interface SlotCounters {
  readonly free: number;
  readonly occupied: number;
  readonly disabled: number;
  readonly total: number;
}

export function composeSlotGrid(
  slots: readonly Slot[],
  occupied: readonly OccupiedSlot[],
  userId: string,
): { slots: ComposedSlot[]; counters: SlotCounters } {
  const occupiedBySlot = new Map(
    occupied.map((entry) => [entry.slotId, entry.userId]),
  );
  const composed = slots.map((slot): ComposedSlot => {
    if (!slot.enabled) {
      return { ...slot, status: "DISABLED", isMine: false };
    }
    const user = occupiedBySlot.get(slot.id);
    if (user) {
      return {
        id: slot.id,
        code: slot.code,
        zoneId: slot.zoneId,
        status: "OCCUPIED",
        isMine: user === userId,
      };
    }
    return {
      id: slot.id,
      code: slot.code,
      zoneId: slot.zoneId,
      status: "AVAILABLE",
      isMine: false,
    };
  });
  return {
    slots: composed,
    counters: {
      free: composed.filter((slot) => slot.status === "AVAILABLE").length,
      occupied: composed.filter((slot) => slot.status === "OCCUPIED").length,
      disabled: composed.filter((slot) => slot.status === "DISABLED").length,
      total: composed.length,
    },
  };
}
