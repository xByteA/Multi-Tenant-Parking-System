import { useTranslation } from "react-i18next";
import type { Slot } from "../api/types";

interface SlotTileProps {
  slot: Slot;
  onSelect?: (slot: Slot) => void;
}

const stateStyles = {
  AVAILABLE: "border-light-available bg-light-available-container text-light-on-available-container",
  OCCUPIED: "border-light-error bg-light-error-container text-light-on-error-container",
  DISABLED: "border-light-surface-container-high bg-light-surface-container text-light-on-surface-variant",
};

export function SlotTile({ slot, onSelect }: SlotTileProps): JSX.Element {
  const { t } = useTranslation();
  const label = slot.isMine
    ? t("common.yours")
    : t(`common.${slot.status.toLowerCase()}`);
  const color = slot.isMine
    ? "border-light-primary bg-light-primary-container text-light-on-primary-container"
    : stateStyles[slot.status];

  return (
    <button
      type="button"
      disabled={!onSelect || slot.status !== "AVAILABLE"}
      aria-label={`${slot.code}: ${label}`}
      onClick={() => onSelect?.(slot)}
      className={`grid min-h-16 min-w-20 content-center justify-items-center gap-1 rounded border-2 px-gutter-sm py-gutter-xs font-label text-label-md transition-transform duration-state-change hover:-translate-y-0.5 disabled:cursor-default ${color}`}
    >
      <span>{slot.code}</span>
      <span className="text-label-sm">{label}</span>
    </button>
  );
}
