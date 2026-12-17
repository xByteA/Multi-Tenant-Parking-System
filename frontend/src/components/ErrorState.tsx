import { useTranslation } from "react-i18next";
import { Button } from "./Button";

interface ErrorStateProps {
  message?: string;
  onRetry?: () => void;
}

export function ErrorState({ message, onRetry }: ErrorStateProps): JSX.Element {
  const { t } = useTranslation();
  return (
    <div role="alert" className="grid justify-items-center gap-gutter-sm rounded-md bg-light-error-container px-gutter-xl py-8 text-center text-light-on-error-container">
      <span className="material-symbols-outlined text-3xl" aria-hidden="true">error</span>
      <h2 className="font-headline text-headline-md">{t("common.error")}</h2>
      <p className="max-w-prose text-body-md">{message ?? t("common.error")}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>{t("common.retry")}</Button>
      )}
    </div>
  );
}
