import { useTranslation } from "react-i18next";

export function LanguageSwitch(): JSX.Element {
  const { i18n, t } = useTranslation();
  const nextLanguage = i18n.resolvedLanguage === "ar" ? "en" : "ar";

  return (
    <button
      type="button"
      className="inline-flex items-center gap-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-xs font-label text-label-sm transition-colors duration-state-change hover:bg-light-surface-container-low"
      aria-label={t("nav.language")}
      onClick={() => void i18n.changeLanguage(nextLanguage)}
    >
      <span className="material-symbols-outlined" aria-hidden="true">
        translate
      </span>
      {nextLanguage.toUpperCase()}
    </button>
  );
}
