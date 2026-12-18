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
    seniorRole: z
      .enum([
        "congress",
        "statewide",
        "nyc-citywide",
        "borough-president",
        "legislative-leader",
      ])
      .optional(),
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
    showAsianTag: z.boolean().optional(),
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
    date: isoDate.nullable(),
    dateNote: z.string().min(1),
    kind: z.enum(["statement", "action", "commitment"]),
    publicStatement: z.boolean().optional(),
    actions: responseActionListSchema.optional(),
    dateBasis: z.enum(["new-york", "source-date"]).optional(),
    sharedStatementId: id.optional(),
    sharedEvidenceId: id.optional(),
    title: z.string().min(1),
    summary: z.string().min(1),
    evidence: z.enum(["primary", "reported", "community"]),
    sourceIds,
    originalUrl: z.url().startsWith("https://").optional(),
    communityId: id.optional(),
    occurredAt: z.iso
      .datetime({ offset: true })
      .or(z.iso.datetime({ offset: true, precision: -1 }))
      .optional(),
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
  .strict()
  .superRefine((event, context) => {
    if (event.date === null && event.occurredAt) {
      context.addIssue({
        code: "custom",
        path: ["occurredAt"],
        message: "An undated response cannot have an invented exact timestamp.",
      });
    }
  });
export const searchReviewSchema = z
  .object({
    id,
    personId: id,
    checkedOn: isoDate,
    searchedFrom: isoDate,
    searchedThrough: isoDate,
    scope: z.string().min(20),
    queries: z.array(z.string().min(3)),
    checkedUrls: z.array(z.url().startsWith("https://")).min(1),
    outcome: z.enum([
      "no-response-found",
      "response-found",
      "research-incomplete",
    ]),
    sourceIds: z.array(id).optional(),
    checkedAt: z.iso.datetime({ offset: true }).optional(),
    xAudit: z
      .object({
        outcome: z.enum([
          "accessible-posts",
          "timeline-blocked",
          "no-authenticated-account-located",
        ]),
        fullTimelineReviewed: z.literal(false),
        accounts: z.array(
          z
            .object({
              handle: z.string().min(1),
              url: z.url().startsWith("https://"),
              query: z.string().min(3),
              indexOutcome: z.string().min(1),
            })
            .strict(),
        ),
      })
      .strict()
      .optional(),
    discovery: z.string().optional(),
    visits: z
      .array(
        z
          .object({
            url: z.url().startsWith("https://"),
            access: z.string().min(1),
          })
          .strict(),
      )
      .optional(),
    accessGaps: z.array(z.string()).optional(),
    notes: z.string().optional(),
    reviewer: z.string().min(1),
    humanReviewed: z.boolean(),
  })
  .strict()
  .superRefine((review, context) => {
    if (!review.queries.length && !review.discovery)
      context.addIssue({
        code: "custom",
        path: ["discovery"],
        message:
          "A review needs actual queries or documented direct-source discovery.",
      });
    if (review.outcome === "research-incomplete" && !review.accessGaps?.length)
      context.addIssue({
        code: "custom",
        path: ["accessGaps"],
        message: "A limited review must disclose its access or coverage gaps.",
      });
  });
const evidenceInstant = z.iso
  .datetime({ offset: true })
  .or(z.iso.datetime({ offset: true, precision: -1 }));
export const indexRulesSchema = z
  .object({
    id: z.literal("liang-index-v2"),
    cutoff: evidenceInstant,
  })
  .strict();
const comparisonResponseSchema = z
  .object({
    id,
    personId: id,
    date: isoDate.nullable(),
    dateBasis: z.enum(["incident-local", "source-date"]),
    occurredAt: evidenceInstant.optional(),
    documentedBy: isoDate.optional(),
    windowVerified: z.boolean(),
    sharedDocumentId: id.optional(),
    dateNote: z.string().min(1),
    kind: z.enum(["statement", "action", "commitment"]),
    title: z.string().min(1),
    summary: z.string().min(1),
    evidence: z.enum(["primary", "reported", "community"]),
    sourceIds,
    review: eventSchema.shape.review,
  })
  .strict()
  .superRefine((response, context) => {
    if (
      response.date === null &&
      response.windowVerified &&
      !response.documentedBy
    )
      context.addIssue({
        code: "custom",
        path: ["windowVerified"],
        message:
          "A verified comparison window needs a response date or documented-by bound.",
      });
    if (
      response.documentedBy &&
      (response.date !== null ||
        response.occurredAt ||
        response.dateBasis !== "source-date")
    )
      context.addIssue({
        code: "custom",
        path: ["documentedBy"],
        message:
          "A documented-by bound requires an unknown response day and clock with source-date precision.",
      });
    if (response.date === null && response.occurredAt)
      context.addIssue({
        code: "custom",
        path: ["occurredAt"],
        message: "An undated comparison response cannot have an exact clock.",
      });
  });
export const indexEvidenceSchema = z
  .object({
    checkedOn: isoDate,
    rules: indexRulesSchema.optional(),
    note: z.string().min(1).optional(),
    cohort: z
      .array(
        z
          .object({
            personId: id,
            sourceIds,
            note: z.string().min(1),
          })
          .strict(),
      )
      .optional(),
    comparisonReviews: searchReviewSchema.array().optional(),
    publishedResponseRefs: z
      .array(
        z
          .object({
            id: z.uuid(),
            personId: id,
            sourceUrl: z.url().startsWith("https://"),
            admittedOn: isoDate,
          })
          .strict(),
      )
      .optional(),
    comparison: z
      .object({
        incident: z
          .object({
            id: z.literal("milwaukee-dec11-islamic-dawah-center-shooting"),
            title: z.string().min(1),
            location: z.string().min(1),
            date: z.literal("2026-12-11"),
            timeZone: z.literal("America/Chicago"),
            dateNote: z.string().min(1),
            sourceIds,
          })
          .strict(),
        responses: comparisonResponseSchema.array(),
      })
      .strict()
      .optional(),
    contentReviews: z.array(
      z
        .object({
          eventId: id,
          supportsJusticeOrAccountability: z.boolean(),
          sourceIds,
          rationale: z.string().min(1),
          review: eventSchema.shape.review,
        })
        .strict(),
    ),
  })
  .strict();
const researchHoldSchema = z
  .object({
    id,
    name: z.string().min(1),
    reportedOffice: z.string().min(1),
    reason: z.string().min(1),
    sourceIds: z.array(id),
    eventIds: z.array(id),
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
    responseCorrections: z
      .array(
        z
          .object({
            id,
            correctedOn: isoDate,
            reason: z.string().min(1),
            event: eventSchema,
            supersededReviewIds: z.array(id).min(1),
          })
          .strict(),
      )
      .optional(),
    biographyBatches: z
      .array(
        z
          .object({
            id,
            stage: z.enum(["partial-checkpoint", "completed-bounded-review"]),
            checkedOn: isoDate,
            cutoff: z.iso.datetime({ offset: true }),
            packetSha256: z.string().regex(/^[a-f0-9]{64}$/),
            profileIds: z.array(id),
            sourceIds: z.array(id),
            updatedMarkerIds: z.array(id),
            evidenceUrls: z.array(z.url().startsWith("https://")),
            reviewer: z.string().min(1),
            humanReviewed: z.boolean(),
            note: z.string().min(1),
          })
          .strict(),
      )
      .optional(),
    researchBatches: z
      .array(
        z
          .object({
            id,
            stage: z.enum(["partial-checkpoint", "completed-bounded-review"]),
            researchedOn: isoDate,
            cutoff: z.iso.datetime({ offset: true }).optional(),
            packetSha256: z.string().regex(/^[a-f0-9]{64}$/),
            projectionSha256: z
              .string()
              .regex(/^[a-f0-9]{64}$/)
              .optional(),
            profileIds: z.array(id),
            eventIds: z.array(id),
            upgradedEventIds: z.array(id),
            sourceIds: z.array(id),
            reviewIds: z.array(id).optional(),
            responsePersonIds: z.array(id).min(1).optional(),
            updatedProfileIds: z.array(id).optional(),
            heldProfileIds: z.array(id).optional(),
            heldEventIds: z.array(id).optional(),
            note: z.string().min(1),
          })
          .strict(),
      )
      .optional(),
    sharedStatements: z
      .array(
        z
          .object({
            id,
            sourceId: id,
            date: isoDate,
            signerPersonIds: z.array(id).min(1),
            note: z.string().min(1),
          })
          .strict(),
      )
      .optional(),
    sharedEvidence: z
      .array(
        z
          .object({
            id,
            kind: z.enum(["document", "occurrence"]),
            sourceId: id,
            date: isoDate.nullable(),
            personIds: z.array(id).min(2),
            note: z.string().min(1),
          })
          .strict(),
      )
      .optional(),
    researchHolds: researchHoldSchema.array().optional(),
    researchHoldResolutions: z
      .array(
        z
          .object({
            hold: researchHoldSchema,
            resolvedOn: isoDate,
            sourceIds,
            note: z.string().min(1),
          })
          .strict(),
      )
      .optional(),
    xAudit: z
      .object({
        batchId: id,
        personIds: z.array(id),
        reviewIds: z.array(id),
        accounts: z.number().int().nonnegative(),
        accessiblePeople: z.number().int().nonnegative(),
        blockedPeople: z.number().int().nonnegative(),
        noAccountPeople: z.number().int().nonnegative(),
        unattemptedPeople: z.literal(0),
        fullTimelineReviews: z.literal(0),
        indexedQueries: z.number().int().nonnegative(),
        emptyIndexedQueries: z.number().int().nonnegative(),
        supplementalQueries: z.number().int().nonnegative(),
        controlChecks: z.array(
          z.object({ query: z.string(), outcome: z.string() }).strict(),
        ),
        note: z.string().min(1),
      })
      .strict()
      .optional(),
  })
  .strict();

export type Person = z.infer<typeof personSchema>;
export type Office = z.infer<typeof officeSchema>;
export type Source = z.infer<typeof sourceSchema>;
export type ResponseEvent = z.infer<typeof eventSchema>;
export type SearchReview = z.infer<typeof searchReviewSchema>;
export type IndexEvidence = z.infer<typeof indexEvidenceSchema>;
export type IndexRules = z.infer<typeof indexRulesSchema>;
export type ComparisonResponse = z.infer<typeof comparisonResponseSchema>;
export type Dataset = {
  people: Person[];
  sources: Source[];
  events: ResponseEvent[];
  reviews: SearchReview[];
  meta: z.infer<typeof metaSchema>;
  indexEvidence?: IndexEvidence;
};
