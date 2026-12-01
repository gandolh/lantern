import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: [
        "note",
        "small",
        "meta",
        "input",
        "body",
        "heading",
        "card-title",
        "score",
        "page-title",
        "display",
        "code",
      ],
      leading: ["heading", "card"],
      radius: ["card", "control", "pill", "xs"],
      shadow: ["card", "float", "poster"],
      font: ["sans", "display", "mono"],
      container: ["page", "narrow", "prose", "gate"],
      blur: ["bar"],
      ease: ["swipe"],
    },
    classGroups: {
      z: [{ z: ["bar", "notice"] }],
      "max-w": [{ "max-w": ["page", "narrow", "prose", "gate"] }],
      h: [{ h: ["top", "tab"] }],
    },
  },
  override: {
    conflictingClassGroups: { "font-size": [] },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
