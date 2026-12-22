import type { OmdbRecord } from "@lantern/shared";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { getRecord } from "./titlesApi";

interface Item {
  title: { imdbId: string };
  record?: OmdbRecord | null;
}

/** The record of the card on screen. It asks once for that card and for the next, unless they came with theirs. */
export function useRecords(current: Item | undefined, next: Item | undefined): OmdbRecord | null | "error" | undefined {
  const [records, setRecords] = useState<Record<string, OmdbRecord | null | "error">>({});
  const asked = useRef(new Set<string>());

  const ask = useEffectEvent((item: Item | undefined) => {
    if (!item || item.record || asked.current.has(item.title.imdbId)) return;
    const id = item.title.imdbId;
    asked.current.add(id);
    getRecord(id).then(
      ({ record }) => setRecords((all) => ({ ...all, [id]: record })),
      () => setRecords((all) => ({ ...all, [id]: "error" })),
    );
  });
  useEffect(() => {
    ask(current);
    ask(next);
  }, [current, next]);

  return current && (current.record ?? records[current.title.imdbId]);
}
