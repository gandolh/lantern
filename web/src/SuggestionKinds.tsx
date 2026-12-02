import type { TitleKind } from "@lantern/shared";
import { Link } from "./Link";

const KINDS = [
  { kind: undefined, label: "All titles" },
  { kind: "movie", label: "Only films" },
  { kind: "series", label: "Only series" },
] as const;

export function SuggestionKinds({ kind }: { kind: TitleKind | undefined }) {
  return (
    <nav aria-label="Kind of suggestion" className="m-0 flex flex-wrap gap-x-2 text-small text-ink-muted">
      {KINDS.map((entry, index) => (
        <span key={entry.label} className="flex gap-x-2">
          {index > 0 && <span aria-hidden="true">·</span>}
          {entry.kind === kind ? (
            <span className="font-semibold text-ink" aria-current="page">
              {entry.label}
            </span>
          ) : (
            <Link
              to={entry.kind === undefined ? { page: "suggestions" } : { page: "suggestions", kind: entry.kind }}
              className="text-ink-muted no-underline hover:text-ink hover:underline"
            >
              {entry.label}
            </Link>
          )}
        </span>
      ))}
    </nav>
  );
}
