import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { ArrowLeftIcon, ArrowRightIcon, ArrowUpIcon } from "./Icons";
import { cn } from "./lib/cn";

export type SwipeDirection = "left" | "right" | "up";

const CARD_LOOK = "relative z-1 overflow-hidden rounded-card border border-line bg-surface shadow-card";

const LABEL: Record<SwipeDirection, string> = {
  right: "left-4 -rotate-6 text-ok",
  left: "right-4 rotate-6 text-awful",
  up: "left-1/2 -translate-x-1/2 text-ink-muted",
};

const STAMP_ICON: Record<SwipeDirection, ReactNode> = {
  right: <ArrowRightIcon />,
  left: <ArrowLeftIcon />,
  up: <ArrowUpIcon />,
};

const COMMIT_PX = 90;

export function SwipeCard({
  children,
  labels,
  onSwipe,
  leaving,
}: {
  children: ReactNode;
  labels: Record<SwipeDirection, string>;
  onSwipe: (direction: SwipeDirection) => void;
  leaving: SwipeDirection | null;
}) {
  const [drag, setDrag] = useState<{ x: number; y: number; direction: SwipeDirection | null } | null>(null);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);

  const direction = (card: Element, x: number, y: number): SwipeDirection | null => {
    // Where up is the page's scroll, a finger that set off sideways must not skip either.
    if (-y > COMMIT_PX && -y > Math.abs(x)) return getComputedStyle(card).touchAction === "pan-y" ? null : "up";
    if (Math.abs(x) > COMMIT_PX) return x > 0 ? "right" : "left";
    return null;
  };

  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (leaving || (event.pointerType === "mouse" && event.button !== 0)) return;
    if ((event.target as HTMLElement).closest("button, a")) return;
    start.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({ x: 0, y: 0, direction: null });
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (!start.current || start.current.id !== event.pointerId) return;
    const x = event.clientX - start.current.x;
    const y = Math.min(0, event.clientY - start.current.y);
    setDrag({ x, y, direction: direction(event.currentTarget, x, y) });
  };
  const up = (event: PointerEvent<HTMLDivElement>) => {
    if (!start.current || start.current.id !== event.pointerId) return;
    const thrown = drag ? direction(event.currentTarget, drag.x, drag.y) : null;
    start.current = null;
    setDrag(null);
    if (thrown) onSwipe(thrown);
  };

  const showing = leaving ?? drag?.direction ?? null;
  const transform = leaving
    ? leaving === "up"
      ? "translate(0, -120%)"
      : `translate(${leaving === "right" ? 130 : -130}%, 0) rotate(${leaving === "right" ? 12 : -12}deg)`
    : drag
      ? `translate(${drag.x}px, ${drag.y}px) rotate(${drag.x / 18}deg)`
      : undefined;

  return (
    <div
      className={cn(
        CARD_LOOK,
        // On a short screen the buttons cover the end of the card, so a drag up scrolls the page to it.
        "touch-none select-none [@media(max-height:45em)]:touch-pan-y",
        drag
          ? "cursor-grabbing transition-none"
          : "cursor-grab motion-safe:transition-[transform,opacity] motion-safe:duration-180 motion-safe:ease-swipe motion-reduce:transition-none",
        leaving && "opacity-0",
      )}
      style={{ transform }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={() => {
        start.current = null;
        setDrag(null);
      }}
    >
      {showing && (
        <span
          className={cn(
            "absolute top-4 z-2 inline-flex items-center gap-2 rounded-control border-2 border-current bg-surface px-3 py-1 text-small font-bold",
            LABEL[showing],
          )}
          aria-hidden="true"
        >
          {STAMP_ICON[showing]}
          {labels[showing]}
        </span>
      )}
      {children}
    </div>
  );
}
