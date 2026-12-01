import { z } from "zod";
import { titleKindSchema } from "./api.js";
import { poolTitleSchema } from "./pool.js";
import { omdbRecordSchema } from "./titles.js";

export const MAX_CARDS = 20;

export const cardSchema = z.object({
  title: poolTitleSchema,
  poster: z.boolean(),
  record: omdbRecordSchema.nullable(),
});
export type Card = z.infer<typeof cardSchema>;

export const cardsQuerySchema = z.strictObject({
  kind: titleKindSchema.optional(),
  count: z.coerce.number<string>().int().min(1).max(MAX_CARDS).optional(),
  exclude: z
    .string()
    .regex(/^(tt\d{7,10})(,tt\d{7,10}){0,49}$/, { message: "exclude must be up to 50 IMDb ids, comma-separated" })
    .optional(),
});

export const cardsResponseSchema = z.object({ cards: z.array(cardSchema) });
export type CardsResponse = z.infer<typeof cardsResponseSchema>;
