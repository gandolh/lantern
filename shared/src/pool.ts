import { z } from "zod";
import { titleKindSchema } from "./api.js";
import { titleStateSchema } from "./states.js";

export const IMDB_CREDIT = "Information courtesy of IMDb (https://www.imdb.com). Used with permission.";

export const poolTitleSchema = z.object({
  imdbId: z.string(),
  kind: titleKindSchema,
  imdbType: z.string(),
  title: z.string(),
  year: z.number().int().nullable(),
  endYear: z.number().int().nullable(),
  runtime: z.number().int().nullable(),
  genres: z.array(z.string()),
  rating: z.number(),
  votes: z.number().int(),
});
export type PoolTitle = z.infer<typeof poolTitleSchema>;

export const poolInfoSchema = z.object({
  titles: z.number().int(),
  movies: z.number().int(),
  series: z.number().int(),
  importedAt: z.number().int().nullable(),
  minVotes: z.number().int().nullable(),
});
export type PoolInfo = z.infer<typeof poolInfoSchema>;

export const titleItemSchema = z.object({
  title: poolTitleSchema,
  state: z.enum(["awful", "meh", "good", "amazing", "not_interested", "want_to_watch"]).nullable(),
  poster: z.boolean(),
});
export type TitleItem = z.infer<typeof titleItemSchema>;

export const MAX_SEARCH_RESULTS = 30;

export const searchQuerySchema = z.strictObject({
  q: z.string().max(200),
  kind: titleKindSchema.optional(),
});

export const searchResponseSchema = z.object({ results: z.array(titleItemSchema) });
export type SearchResponse = z.infer<typeof searchResponseSchema>;

export const MAX_SUGGESTIONS = 50;
export const MAX_EXCLUDED_SUGGESTIONS = 200;

export const suggestionsQuerySchema = z.strictObject({
  kind: titleKindSchema.optional(),
  limit: z.coerce.number<string>().int().min(1).max(MAX_SUGGESTIONS).optional(),
  exclude: z
    .string()
    .regex(new RegExp(`^tt\\d{7,10}(,tt\\d{7,10}){0,${MAX_EXCLUDED_SUGGESTIONS - 1}}$`), {
      message: `exclude must be up to ${MAX_EXCLUDED_SUGGESTIONS} IMDb ids, comma-separated`,
    })
    .optional(),
});

export const suggestionSchema = z.object({
  title: poolTitleSchema,
  poster: z.boolean(),
  because: z.object({ imdbId: z.string(), title: z.string() }),
});
export type Suggestion = z.infer<typeof suggestionSchema>;

export const suggestionsResponseSchema = z.object({
  suggestions: z.array(suggestionSchema),
  rated: z.number().int(),
  liked: z.number().int(),
});
export type SuggestionsResponse = z.infer<typeof suggestionsResponseSchema>;

export const LISTS = ["watchlist", "ratings", "not-interested"] as const;
export type ListName = (typeof LISTS)[number];

export const listQuerySchema = z.strictObject({
  kind: titleKindSchema.optional(),
  rating: z.enum(["awful", "meh", "good", "amazing"]).optional(),
  cursor: z
    .string()
    .regex(/^\d+\.tt\d{7,10}$/, { message: "cursor must be the next value of the page before" })
    .optional(),
});

export const listRowSchema = titleItemSchema.extend({
  state: z.enum(["awful", "meh", "good", "amazing", "not_interested", "want_to_watch"]),
  updatedAt: z.number().int(),
  inPool: z.boolean(),
});
export type ListRow = z.infer<typeof listRowSchema>;

export const listResponseSchema = z.object({
  rows: z.array(listRowSchema),
  next: z.string().nullable(),
  counts: z.object({
    awful: z.number().int(),
    meh: z.number().int(),
    good: z.number().int(),
    amazing: z.number().int(),
    not_interested: z.number().int(),
    want_to_watch: z.number().int(),
  }),
});
export type ListResponse = z.infer<typeof listResponseSchema>;

/** Everything one account said, as the file the person downloads has it. */
export const exportResponseSchema = z.object({
  titles: z.array(
    z.object({
      imdbId: z.string(),
      title: z.string(),
      year: z.number().int().nullable(),
      verdict: titleStateSchema,
      date: z.string(),
    }),
  ),
});
export type ExportResponse = z.infer<typeof exportResponseSchema>;
