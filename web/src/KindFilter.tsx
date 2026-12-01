import type { TitleKind } from "@lantern/shared";
import { RadioGroup } from "./components/ui/RadioGroup";

type KindValue = "all" | TitleKind;

const KINDS = [
  { value: "all", label: "All" },
  { value: "movie", label: "Films" },
  { value: "series", label: "Series" },
] as const;

export function KindFilter({
  kind,
  onChange,
}: {
  kind: TitleKind | undefined;
  onChange: (kind: TitleKind | undefined) => void;
}) {
  return (
    <RadioGroup<KindValue>
      label="Kind"
      look="segmented"
      options={KINDS}
      value={kind ?? "all"}
      onValueChange={(value) => onChange(value === "all" ? undefined : value)}
    />
  );
}
