import { apiRequest } from "./client";
import type { Lot, Operator, OperatorLot, Slot } from "./types";

export interface CreateLotInput {
  nameAr: string;
  nameEn: string;
  address: string;
  city: string;
  latitude?: number;
  longitude?: number;
}

export interface AddMemberInput {
  email: string;
  role: "OWNER" | "MANAGER";
}

export const adminApi = {
  overview(slug: string): Promise<{ lots: OperatorLot[] }> {
    return apiRequest(`/operators/${encodeURIComponent(slug)}/admin/overview`);
  },
  createLot(slug: string, input: CreateLotInput): Promise<{ lot: Lot }> {
    return apiRequest(`/operators/${encodeURIComponent(slug)}/admin/lots`, {
      method: "POST",
      body: JSON.stringify(input),
    });
  },
  createZone(
    slug: string,
    lotId: string,
    code: string,
  ): Promise<{ zone: { id: string; lotId: string; code: string } }> {
    return apiRequest(
      `/operators/${encodeURIComponent(slug)}/admin/lots/${encodeURIComponent(lotId)}/zones`,
      { method: "POST", body: JSON.stringify({ code }) },
    );
  },
  createSlots(
    slug: string,
    zoneId: string,
    count: number,
  ): Promise<{ slots: Slot[] }> {
    return apiRequest(
      `/operators/${encodeURIComponent(slug)}/admin/zones/${encodeURIComponent(zoneId)}/slots`,
      { method: "POST", body: JSON.stringify({ count }) },
    );
  },
  setSlotEnabled(
    slug: string,
    slotId: string,
    enabled: boolean,
  ): Promise<{ slot: Slot }> {
    return apiRequest(
      `/operators/${encodeURIComponent(slug)}/admin/slots/${encodeURIComponent(slotId)}`,
      { method: "PATCH", body: JSON.stringify({ enabled }) },
    );
  },
  addMember(
    slug: string,
    input: AddMemberInput,
  ): Promise<{ membership: { operatorId: string; userId: string; role: AddMemberInput["role"] } }> {
    return apiRequest(
      `/operators/${encodeURIComponent(slug)}/admin/members`,
      { method: "POST", body: JSON.stringify(input) },
    );
  },
  setPlatformOperatorStatus(
    slug: string,
    status: Operator["status"],
  ): Promise<{ operator: Operator }> {
    return apiRequest(`/platform/operators/${encodeURIComponent(slug)}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  },
};
