import { z } from "zod";
import { responseActionListSchema } from "../../shared/response-actions";

export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(
    (value) =>
      !Number.isNaN(Date.parse(value)) &&
      new Date(value).toISOString().slice(0, 10) === value,
    "Use a real calendar date, YYYY-MM-DD",
  );
const id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const sourceIds = z.array(id).min(1);
export const sourceSchema = z
  .object({
    id,
    title: z.string().min(1),
    publisher: z.string().min(1),
    url: z.url().startsWith("https://"),
    type: z.enum([
      "official",
      "reporting",
      "registry",
      "biography",
      "submission",
    ]),
    accessedOn: isoDate,
    publishedOn: isoDate.optional(),
    note: z.string().min(1),
  })
  .strict();
export const officeSchema = z
  .object({
    title: z.string().min(1),
    region: z.string().min(2),
    level: z.enum(["federal", "state", "local"]),
    status: z.enum([
      "current",
      "former",
      "candidate",
      "past-candidate",
      "elected",
      "unverified",
    ]),
    asOf: isoDate,
    sourceIds,
    note: z.string().min(1),
    start: isoDate.optional(),
    end: isoDate.optional(),
    campaignYear: z.number().int().min(1900).max(2100).optional(),
  })
  .strict();
export const personSchema = z
  .object({
    id,
    name: z.string().min(2),
    aliases: z.array(z.string()).optional(),
    identity: z
      .object({
        category: z.enum([
          "asian",
          "nhpi",
          "asian-nhpi",
          "non-asian",
          "unverified",
        ]),
        heritage: z.string().min(1),
        sourceIds: z.array(id),
        note: z.string().min(1),
      })
      .strict(),
    offices: z.array(officeSchema).min(1),
    inclusion: z.string().min(1),
    website: z.url().startsWith("https://").optional(),
    rosterSourceId: id.optional(),
    communityRecord: z.boolean().optional(),
  })
  .strict();
export const eventSchema = z
  .object({
    id,
    personId: id,
    date: isoDate,
    dateNote: z.string().min(1),
    kind: z.enum(["statement", "action", "commitment"]),
    publicStatement: z.boolean().optional(),
    actions: responseActionListSchema.optional(),
    dateBasis: z.enum(["new-york", "source-date"]).optional(),
    title: z.string().min(1),
    summary: z.string().min(1),
    evidence: z.enum(["primary", "reported", "community"]),
    sourceIds,
    originalUrl: z.url().startsWith("https://").optional(),
    communityId: id.optional(),
    occurredAt: z.iso.datetime({ offset: true }).optional(),
    timeZone: z.string().optional(),
    additionalEvidenceUrls: z.array(z.url().startsWith("https://")).optional(),
    review: z
      .object({
        checkedOn: isoDate,
        reviewer: z.string().min(1),
        humanReviewed: z.boolean(),
      })
      .strict(),
  })
  .strict();
export const searchReviewSchema = z
  .object({
    id,
    personId: id,
    checkedOn: isoDate,
    searchedFrom: isoDate,
    searchedThrough: isoDate,
    scope: z.string().min(20),
    queries: z.array(z.string().min(3)).min(1),
    checkedUrls: z.array(z.url().startsWith("https://")).min(1),
    outcome: z.enum(["no-response-found", "response-found"]),
    reviewer: z.string().min(1),
    humanReviewed: z.boolean(),
  })
  .strict();
export const metaSchema = z
  .object({
    schemaVersion: z.literal(1),
    researchAsOf: isoDate,
    incidentDate: isoDate,
    deathDate: isoDate,
    reviewNote: z.string().min(1),
    rosterNote: z.string().min(1),
    researchBatches: z
      .array(
        z
          .object({
            id,
            stage: z.literal("partial-checkpoint"),
            researchedOn: isoDate,
            packetSha256: z.string().regex(/^[a-f0-9]{64}$/),
            profileIds: z.array(id),
            eventIds: z.array(id),
            upgradedEventIds: z.array(id),
            sourceIds: z.array(id),
            note: z.string().min(1),
          })
          .strict(),
      )
      .optional(),
  })
  .strict();

export type Person = z.infer<typeof personSchema>;
export type Office = z.infer<typeof officeSchema>;
export type Source = z.infer<typeof sourceSchema>;
export type ResponseEvent = z.infer<typeof eventSchema>;
export type SearchReview = z.infer<typeof searchReviewSchema>;
export type Dataset = {
  people: Person[];
  sources: Source[];
  events: ResponseEvent[];
  reviews: SearchReview[];
  meta: z.infer<typeof metaSchema>;
};
