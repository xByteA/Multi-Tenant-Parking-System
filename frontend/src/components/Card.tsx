import type { HTMLAttributes, ReactNode } from "react";

interface CardProps extends HTMLAttributes<HTMLElement> {
  children: ReactNode;
}

export function Card({
  children,
  className = "",
  ...props
}: CardProps): JSX.Element {
  return (
    <section
      {...props}
      className={`rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg shadow-sm ${className}`}
    >
      {children}
    </section>
  );
}
