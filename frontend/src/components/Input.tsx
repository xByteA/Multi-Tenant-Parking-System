import type { InputHTMLAttributes } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  error?: string;
}

export function Input({
  id,
  label,
  error,
  className = "",
  ...props
}: InputProps): JSX.Element {
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="grid gap-gutter-xs">
      <label htmlFor={id} className="font-label text-label-lg">
        {label}
      </label>
      <input
        {...props}
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={errorId}
        className={`min-h-11 rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md text-body-md outline-none transition-shadow duration-state-change focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 ${className}`}
      />
      {error && <p id={errorId} className="text-body-sm text-light-error">{error}</p>}
    </div>
  );
}
