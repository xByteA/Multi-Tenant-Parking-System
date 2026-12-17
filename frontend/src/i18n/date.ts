import type { LanguageCode } from "../api/types";

export function formatCairoDate(
  value: string | Date,
  language: LanguageCode = "en",
): string {
  return new Intl.DateTimeFormat(language === "ar" ? "ar-EG" : "en-EG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Cairo",
  }).format(new Date(value));
}
