import { apiRequest } from "./client";
import type { SlotGrid } from "./types";

export const slotsApi = {
  list(slug: string, lotId: string): Promise<SlotGrid> {
    return apiRequest(
      `/operators/${encodeURIComponent(slug)}/lots/${encodeURIComponent(lotId)}/slots`,
    );
  },
};
