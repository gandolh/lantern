import type { TitleState } from "@lantern/shared";
import type { Ref } from "react";
import { Button } from "./components/ui/Button";
import { cn } from "./lib/cn";
import { CheckIcon } from "./Icons";
import { NOTICE } from "./looks";
import { STATE_LABELS } from "./StatePicker";

/** The last change of a list or of the grid, with the way to take it back. It stays until the next change. */
export function UndoLine({
  title,
  verdict,
  failed,
  onUndo,
  ref,
}: {
  title: string;
  verdict: TitleState | null;
  failed: boolean;
  onUndo: () => void;
  ref?: Ref<HTMLParagraphElement>;
}) {
  return (
    <p
      ref={ref}
      className={cn(
        NOTICE,
        "sticky top-[calc(var(--height-top)+8px)] z-notice m-0 mb-4 flex max-w-[460px] items-center gap-3 text-small",
      )}
      role="status"
    >
      <span className="text-ok">
        <CheckIcon />
      </span>
      <span>
        {title} {verdict === null ? "was cleared" : `is now ${STATE_LABELS[verdict].toLowerCase()}`}.{" "}
        <Button variant="link" onClick={onUndo}>
          Undo
        </Button>
        {failed && <span className="text-danger"> Couldn’t undo. Try again.</span>}
      </span>
    </p>
  );
}
