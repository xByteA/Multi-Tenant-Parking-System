import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant = "primary" | "secondary" | "danger" | "icon";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  children: ReactNode;
}

const variants: Record<ButtonVariant, string> = {
  primary: "border-transparent bg-light-primary text-light-on-primary hover:brightness-95",
  secondary: "border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low",
  danger: "border-light-error bg-light-surface-container-lowest text-light-error hover:bg-light-error-container",
  icon: "border-transparent bg-transparent text-light-on-surface-variant hover:bg-light-surface-container-low",
};

export function Button({
  variant = "primary",
  className = "",
  type = "button",
  children,
  ...props
}: ButtonProps): JSX.Element {
  return (
    <button
      {...props}
      type={type}
      className={`inline-flex min-h-10 items-center justify-center gap-gutter-sm rounded border px-gutter-md py-gutter-sm font-label text-label-lg transition-colors duration-state-change focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
}
