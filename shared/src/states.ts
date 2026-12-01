import { z } from "zod";
import { imdbIdSchema } from "./api.js";

export const RATINGS = ["awful", "meh", "good", "amazing"] as const;
export const TITLE_STATES = [...RATINGS, "not_interested", "want_to_watch"] as const;

export const ratingSchema = z.enum(RATINGS);
export type Rating = z.infer<typeof ratingSchema>;
export const titleStateSchema = z.enum(TITLE_STATES);
export type TitleState = z.infer<typeof titleStateSchema>;

export function isRating(state: TitleState): state is Rating {
  return (RATINGS as readonly string[]).includes(state);
}

export const titleParamsSchema = z.object({ id: imdbIdSchema });
export type TitleParams = z.infer<typeof titleParamsSchema>;

export const stateRowSchema = z.object({
  imdbId: z.string(),
  state: titleStateSchema,
  updatedAt: z.number().int(),
});
export type StateRow = z.infer<typeof stateRowSchema>;

export const setStateRequestSchema = z.strictObject({ state: titleStateSchema });
export type SetStateRequest = z.infer<typeof setStateRequestSchema>;

export const titleStateResponseSchema = z.object({ row: stateRowSchema.nullable() });
export type TitleStateResponse = z.infer<typeof titleStateResponseSchema>;

export const clearStateResponseSchema = z.object({ cleared: z.boolean() });
export type ClearStateResponse = z.infer<typeof clearStateResponseSchema>;

export const skipResponseSchema = z.object({ skipped: z.boolean() });
export type SkipResponse = z.infer<typeof skipResponseSchema>;

export const stateFilterSchema = z.union([titleStateSchema, z.literal("rated")]);
export type StateFilter = z.infer<typeof stateFilterSchema>;

export const MAX_STATES_PAGE = 200;

export const cursorSchema = z
  .string()
  .regex(/^\d+\.tt\d{7,10}$/, { message: "cursor must be the next value of the page before" });

export const statesQuerySchema = z.strictObject({
  state: stateFilterSchema.optional(),
  limit: z.coerce.number<string>().int().min(1).max(MAX_STATES_PAGE).optional(),
  cursor: cursorSchema.optional(),
});
export type StatesQuery = z.infer<typeof statesQuerySchema>;

export const statesResponseSchema = z.object({
  rows: z.array(stateRowSchema),
  next: z.string().nullable(),
});
export type StatesResponse = z.infer<typeof statesResponseSchema>;

export const stateCountsResponseSchema = z.object({
  counts: z.object(
    Object.fromEntries(TITLE_STATES.map((state) => [state, z.number().int()])) as Record<TitleState, z.ZodNumber>,
  ),
});
export type StateCountsResponse = z.infer<typeof stateCountsResponseSchema>;
