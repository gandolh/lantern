import { z } from "zod";

export const healthResponseSchema = z.object({ ok: z.literal(true) });
export type HealthResponse = z.infer<typeof healthResponseSchema>;

export const errorBodySchema = z.object({
  code: z.string(),
  message: z.string(),
});
export type ErrorBody = z.infer<typeof errorBodySchema>;

export const TITLE_KINDS = ["movie", "series"] as const;
export const titleKindSchema = z.enum(TITLE_KINDS);
export type TitleKind = z.infer<typeof titleKindSchema>;

export const imdbIdSchema = z.string().regex(/^tt\d{7,10}$/, { message: "must be an IMDb id such as tt0111161" });
export type ImdbId = z.infer<typeof imdbIdSchema>;
