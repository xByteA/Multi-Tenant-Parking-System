import type { ReactNode } from "react";

interface ToastProps {
  children: ReactNode;
  variant?: "success" | "error" | "info";
}

const variants = {
  success: "border-light-available bg-light-available-container text-light-on-available-container",
  error: "border-light-error bg-light-error-container text-light-on-error-container",
  info: "border-light-primary bg-light-primary-container text-light-on-primary-container",
};

export function Toast({
  children,
  variant = "info",
}: ToastProps): JSX.Element {
  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={`rounded border-s-4 px-gutter-md py-gutter-sm text-body-md ${variants[variant]}`}
    >
      {children}
    </div>
  );
}
