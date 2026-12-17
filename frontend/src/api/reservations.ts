import { apiRequest } from "./client";
import type { Reservation } from "./types";

export interface CreateReservationInput {
  lotId: string;
  slotId: string;
  vehiclePlate?: string;
}

export const reservationsApi = {
  create(
    slug: string,
    input: CreateReservationInput,
  ): Promise<{ reservation: Reservation }> {
    return apiRequest(
      `/operators/${encodeURIComponent(slug)}/reservations`,
      { method: "POST", body: JSON.stringify(input) },
    );
  },
  active(slug: string): Promise<{ reservation: Reservation | null }> {
    return apiRequest(
      `/operators/${encodeURIComponent(slug)}/reservations/me/active`,
    );
  },
  release(
    slug: string,
    reservationId: string,
  ): Promise<{ reservation: Reservation }> {
    return apiRequest(
      `/operators/${encodeURIComponent(slug)}/reservations/${encodeURIComponent(reservationId)}/release`,
      { method: "POST" },
    );
  },
};
