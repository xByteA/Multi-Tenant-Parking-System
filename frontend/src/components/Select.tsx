import type { SelectHTMLAttributes } from "react";

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  id: string;
  label: string;
  options: SelectOption[];
}

export function Select({
  id,
  label,
  options,
  className = "",
  ...props
}: SelectProps): JSX.Element {
  return (
    <div className="grid gap-gutter-xs">
      <label htmlFor={id} className="font-label text-label-lg">
        {label}
      </label>
      <select
        {...props}
        id={id}
        className={`min-h-11 rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md text-body-md outline-none transition-shadow duration-state-change focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 ${className}`}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
