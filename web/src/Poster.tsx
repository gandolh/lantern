import type { PosterSize } from "@lantern/shared";
import { useState } from "react";
import { API_BASE } from "./base";
import { cn } from "./lib/cn";

const TINTS = [
  "bg-poster-1-bg text-poster-1-ink",
  "bg-poster-2-bg text-poster-2-ink",
  "bg-poster-3-bg text-poster-3-ink",
  "bg-poster-4-bg text-poster-4-ink",
  "bg-poster-5-bg text-poster-5-ink",
  "bg-poster-6-bg text-poster-6-ink",
] as const;

function tintOf(id: string): number {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash % TINTS.length;
}

const POSTER = "block aspect-2/3 w-full rounded-xs shadow-poster";

export function Poster({
  imdbId,
  title,
  has,
  size = "normal",
  className,
}: {
  imdbId: string;
  title: string;
  has: boolean;
  size?: PosterSize;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (!has || failed) {
    return (
      <div
        className={cn(POSTER, "@container relative overflow-hidden", TINTS[tintOf(imdbId)], className)}
        aria-hidden="true"
      >
        <div className="absolute inset-[6cqw] flex flex-col justify-end rounded-[3px] border border-current/35 p-[6cqw]">
          <span className="min-w-0 font-display text-[clamp(12px,15cqw,30px)] leading-[1.05] font-bold wrap-break-word">
            {title}
          </span>
        </div>
      </div>
    );
  }
  return (
    <img
      className={cn(POSTER, "bg-poster-bg object-cover", className)}
      src={`${API_BASE}/v1/posters/${imdbId}${size === "normal" ? "" : `?size=${size}`}`}
      alt={`Poster of ${title}`}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}
