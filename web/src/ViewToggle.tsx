import { RadioGroup } from "./components/ui/RadioGroup";
import { DeckIcon, GridIcon } from "./Icons";

export type SuggestionView = "grid" | "deck";

const KEY = "lantern.suggestions.view";

const VIEWS = [
  { value: "grid", label: <GridIcon />, name: "Grid" },
  { value: "deck", label: <DeckIcon />, name: "Deck" },
] as const;

export function savedView(): SuggestionView {
  try {
    return localStorage.getItem(KEY) === "deck" ? "deck" : "grid";
  } catch {
    return "grid";
  }
}

export function saveView(view: SuggestionView): void {
  try {
    localStorage.setItem(KEY, view);
  } catch {
    // Storage is blocked (a private window): the choice lasts until the page is left.
  }
}

export function ViewToggle({ view, onChange }: { view: SuggestionView; onChange: (view: SuggestionView) => void }) {
  return (
    <RadioGroup<SuggestionView>
      label="View"
      look="segmented"
      options={VIEWS}
      value={view}
      onValueChange={(next) => {
        saveView(next);
        onChange(next);
      }}
    />
  );
}
