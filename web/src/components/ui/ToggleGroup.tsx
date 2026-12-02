import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup as BaseToggleGroup } from "@base-ui/react/toggle-group";
import type { ReactNode } from "react";

export interface ToggleGroupProps<Value extends string> {
  label: string;
  value: Value | null;
  onValueChange: (value: Value | null) => void;
  className?: string;
  children: ReactNode;
}

export function ToggleGroup<Value extends string>({
  label,
  value,
  onValueChange,
  className,
  children,
}: ToggleGroupProps<Value>) {
  return (
    <BaseToggleGroup
      aria-label={label}
      value={value === null ? [] : [value]}
      onValueChange={(next) => {
        const chosen = next[0] ?? null;
        if (chosen !== value) onValueChange(chosen);
      }}
      className={className}
    >
      {children}
    </BaseToggleGroup>
  );
}

export function ToggleItem({
  value,
  className,
  label,
  children,
}: {
  value: string;
  className?: string;
  label?: string;
  children: ReactNode;
}) {
  return (
    <Toggle value={value} className={className} aria-label={label} title={label}>
      {children}
    </Toggle>
  );
}
