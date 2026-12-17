import { useTranslation } from "react-i18next";

interface SpinnerProps {
  label?: string;
}

export function Spinner({ label }: SpinnerProps): JSX.Element {
  const { t } = useTranslation();
  return (
    <div role="status" className="inline-flex items-center gap-gutter-sm text-body-md text-light-on-surface-variant">
      <span className="size-5 animate-spin rounded-full border-2 border-light-outline-variant border-t-light-primary" />
      <span>{label ?? t("common.loading")}</span>
    </div>
  );
}
