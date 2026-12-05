import type { PoolTitle, TitleKind } from "@lantern/shared";

const COMPACT = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

export const votes = (n: number): string => COMPACT.format(n);

export function runtime(minutes: number | null): string | null {
  if (minutes === null) return null;
  const hours = Math.floor(minutes / 60);
  return hours === 0 ? `${minutes}m` : `${hours}h ${String(minutes % 60).padStart(2, "0")}m`;
}

export const kindLabel = (kind: TitleKind): string => (kind === "movie" ? "Film" : "Series");

export function years(title: Pick<PoolTitle, "kind" | "year" | "endYear">): string | null {
  if (title.year === null) return null;
  if (title.kind === "movie") return String(title.year);
  if (title.endYear === null) return `${title.year} to now`;
  return title.endYear === title.year ? String(title.year) : `${title.year} to ${title.endYear}`;
}
