import { Radio } from "@base-ui/react/radio";
import { RadioGroup as BaseRadioGroup } from "@base-ui/react/radio-group";
import { useId, type ReactNode } from "react";
import { cn } from "../../lib/cn";

interface RadioOption<Value extends string> {
  value: Value;
  label: ReactNode;
  name?: string;
}

export interface RadioGroupProps<Value extends string> {
  label: string;
  options: readonly RadioOption<Value>[];
  value: Value;
  onValueChange: (value: Value) => void;
  look?: "list" | "segmented";
}

export function RadioGroup<Value extends string>({
  label,
  options,
  value,
  onValueChange,
  look = "list",
}: RadioGroupProps<Value>) {
  const labelId = useId();
  if (look === "segmented") {
    return (
      <BaseRadioGroup<Value>
        aria-label={label}
        value={value}
        onValueChange={onValueChange}
        className="inline-flex gap-1 rounded-control bg-control p-1"
      >
        {options.map((option) => (
          <Radio.Root
            key={option.value}
            value={option.value}
            aria-label={option.name}
            title={option.name}
            className={cn(
              "relative inline-flex min-h-10 cursor-pointer items-center rounded-[7px] border-0 bg-transparent px-4 text-small font-semibold text-ink-muted wide:min-h-9",
              "hover:not-data-checked:bg-control-hover hover:not-data-checked:text-ink active:not-data-checked:bg-control-raised",
              "data-checked:bg-control-raised data-checked:font-bold data-checked:text-ink data-checked:shadow-[0_0_0_1px_var(--color-outline)]",
              option.name !== undefined && "w-10 justify-center px-0 wide:w-9",
            )}
          >
            {option.label}
          </Radio.Root>
        ))}
      </BaseRadioGroup>
    );
  }
  return (
    <div className="grid gap-2">
      <div id={labelId} className="font-semibold">
        {label}
      </div>
      <BaseRadioGroup<Value>
        aria-labelledby={labelId}
        value={value}
        onValueChange={onValueChange}
        className="grid gap-2"
      >
        {options.map((option) => (
          <label key={option.value} className="flex cursor-pointer items-center gap-2">
            <Radio.Root
              value={option.value}
              className="grid size-4.5 place-items-center rounded-full border border-outline bg-surface data-checked:border-accent"
            >
              <Radio.Indicator className="size-2.5 rounded-full bg-accent" />
            </Radio.Root>
            {option.label}
          </label>
        ))}
      </BaseRadioGroup>
    </div>
  );
}
