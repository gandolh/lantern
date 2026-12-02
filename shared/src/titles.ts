import { z } from "zod";

export const scoresSchema = z.object({
  imdb: z.object({ rating: z.number(), votes: z.number().int().nullable() }).nullable(),
  rottenTomatoes: z.number().int().nullable(),
  metacritic: z.number().int().nullable(),
});
export type Scores = z.infer<typeof scoresSchema>;

export const omdbRecordSchema = z.object({
  imdbId: z.string(),
  title: z.string(),
  type: z.string().nullable(),
  year: z.number().int().nullable(),
  endYear: z.number().int().nullable(),
  ongoing: z.boolean(),
  rated: z.string().nullable(),
  released: z.string().nullable(),
  runtime: z.number().int().nullable(),
  genres: z.array(z.string()),
  directors: z.array(z.string()),
  writers: z.array(z.string()),
  actors: z.array(z.string()),
  plot: z.string().nullable(),
  language: z.string().nullable(),
  country: z.string().nullable(),
  awards: z.string().nullable(),
  hasPoster: z.boolean(),
  seasons: z.number().int().nullable(),
  scores: scoresSchema,
});
export type OmdbRecord = z.infer<typeof omdbRecordSchema>;

export const sourcesResponseSchema = z.object({ omdb: z.boolean() });
export type SourcesResponse = z.infer<typeof sourcesResponseSchema>;

export const POSTER_SIZES = ["thumb", "normal", "large"] as const;
export type PosterSize = (typeof POSTER_SIZES)[number];

export const recordResponseSchema = z.object({ record: omdbRecordSchema.nullable() });
export type RecordResponse = z.infer<typeof recordResponseSchema>;
