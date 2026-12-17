import type { ReactNode } from "react";

export type BadgeVariant = "success" | "error" | "neutral" | "primary";

interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
}

const styles: Record<BadgeVariant, string> = {
  success: "bg-light-available-container text-light-on-available-container",
  error: "bg-light-error-container text-light-on-error-container",
  neutral: "bg-light-surface-container text-light-on-surface-variant",
  primary: "bg-light-primary-container text-light-on-primary-container",
};

export function Badge({
  variant = "neutral",
  children,
}: BadgeProps): JSX.Element {
  return (
    <span className={`inline-flex items-center rounded-full px-gutter-sm py-gutter-xs font-label text-label-sm ${styles[variant]}`}>
      {children}
    </span>
  );
}
