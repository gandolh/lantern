import { exportResponseSchema } from "@lantern/shared";
import { request } from "./api";

/** The person's own day, not UTC's. */
function today(): string {
  const now = new Date();
  const two = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

/** Asks for everything the account said and hands it to the browser as a file. */
export async function downloadRatings(): Promise<void> {
  const answer = await request("GET", "/v1/lists/export", (v) => exportResponseSchema.parse(v));
  const url = URL.createObjectURL(new Blob([JSON.stringify(answer, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `lantern-ratings-${today()}.json`;
  link.click();
  // A browser may still be reading the address when the click returns.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
