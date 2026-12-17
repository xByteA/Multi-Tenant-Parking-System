import { apiRequest } from "./client";
import type { Governorate, Lot, Operator } from "./types";

export interface CreateOperatorInput {
  slug: string;
  nameAr: string;
  nameEn: string;
  governorateCode: string;
  contactPhone?: string;
}

export interface OperatorSettingsInput {
  nameAr?: string;
  nameEn?: string;
  contactPhone?: string;
  brandColor?: string;
  logoUrl?: string;
  defaultLanguage?: "ar" | "en";
  maxReservationMinutes?: number;
}

export const operatorsApi = {
  listGovernorates(): Promise<{ governorates: Governorate[] }> {
    return apiRequest("/governorates");
  },
  list(governorate?: string): Promise<{ operators: Operator[] }> {
    const query = governorate
      ? `?${new URLSearchParams({ governorate })}`
      : "";
    return apiRequest(`/operators${query}`);
  },
  getBySlug(slug: string): Promise<{ operator: Operator }> {
    return apiRequest(`/operators/${encodeURIComponent(slug)}`);
  },
  listLots(slug: string): Promise<{ lots: Lot[] }> {
    return apiRequest(`/operators/${encodeURIComponent(slug)}/lots`);
  },
  create(input: CreateOperatorInput): Promise<{ operator: Operator }> {
    return apiRequest("/operators", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },
  updateSettings(
    slug: string,
    input: OperatorSettingsInput,
  ): Promise<{ operator: Operator }> {
    return apiRequest(`/operators/${encodeURIComponent(slug)}/admin`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  },
};
