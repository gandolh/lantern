const OWN_KEYS = "input, textarea, select, [contenteditable=true], [role=tablist], [role=radiogroup]";

export function pageOwnsKey(target: Element): boolean {
  return target.closest(OWN_KEYS) === null;
}
