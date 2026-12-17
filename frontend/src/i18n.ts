import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import ar from "./locales/ar";
import en from "./locales/en";
import type { LanguageCode } from "./api/types";

function setDocumentLanguage(language: string): void {
  const resolvedLanguage: LanguageCode = language === "ar" ? "ar" : "en";
  document.documentElement.lang = resolvedLanguage;
  document.documentElement.dir = resolvedLanguage === "ar" ? "rtl" : "ltr";
}

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, ar: { translation: ar } },
  lng: "en",
  fallbackLng: "en",
  interpolation: { escapeValue: false },
});

i18n.on("languageChanged", setDocumentLanguage);
setDocumentLanguage(i18n.language);

export default i18n;
