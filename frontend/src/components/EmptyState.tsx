import { useTranslation } from "react-i18next";
import { Button } from "./Button";

interface EmptyStateProps {
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps): JSX.Element {
  const { t } = useTranslation();
  return (
    <div className="grid justify-items-center gap-gutter-sm rounded-md border border-dashed border-light-outline-variant px-gutter-xl py-10 text-center">
      <span className="material-symbols-outlined text-3xl text-light-primary" aria-hidden="true">
        local_parking
      </span>
      <h2 className="font-headline text-headline-md">{title ?? t("common.empty")}</h2>
      {description && <p className="max-w-prose text-body-md text-light-on-surface-variant">{description}</p>}
      {actionLabel && onAction && (
        <Button variant="secondary" onClick={onAction}>{actionLabel}</Button>
      )}
    </div>
  );
}
