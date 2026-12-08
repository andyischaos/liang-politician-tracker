import { z } from "zod";
import { profileSchema, reactionSchema } from "./profile-input";

export const safeId = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(150);
export const evidenceUrl = z
  .url()
  .startsWith("https://")
  .max(1000)
  .refine((value) => {
    const url = new URL(value);
    return !url.username && !url.password;
  }, "Use a public HTTPS URL without embedded credentials.");
export const dataPointSchema = z
  .object({
    politicianId: safeId.optional(),
    replacesId: safeId.optional(),
    profile: profileSchema,
    reaction: reactionSchema.nullable(),
    inclusion: z.string().trim().min(10).max(1000),
  })
  .strict();
export const errorReportSchema = z
  .object({
    targetId: safeId,
    politicianName: z.string().trim().min(2).max(100),
    reason: z.string().trim().min(20).max(2000),
    evidenceUrls: z.array(evidenceUrl).max(5),
  })
  .strict();
export const visitorSubmissionSchema = z.discriminatedUnion("kind", [
  z
    .object({
      id: z.uuid(),
      kind: z.literal("datapoint"),
      data: dataPointSchema,
      website: z.literal(""),
    })
    .strict(),
  z
    .object({
      id: z.uuid(),
      kind: z.literal("report"),
      data: errorReportSchema,
      website: z.literal(""),
    })
    .strict(),
]);
export const publishedRecordSchema = dataPointSchema
  .extend({
    id: z.uuid(),
    politicianId: safeId,
    occurredAt: z.iso.datetime().nullable(),
    createdAt: z.iso.datetime(),
    reviewedAt: z.iso.datetime(),
    reviewNote: z.string(),
  })
  .strict();
export const publicDataSchema = z.object({
  records: z.array(publishedRecordSchema),
  suppressedStarterIds: z.array(safeId),
});
export const moderationItemSchema = z.object({
  id: z.uuid(),
  kind: z.enum(["datapoint", "report"]),
  state: z.enum(["pending", "admitted", "rejected", "superseded", "resolved"]),
  contentHash: z.string().regex(/^[a-f0-9]{64}$/),
  submission: visitorSubmissionSchema,
  createdAt: z.iso.datetime(),
  reviewedAt: z.iso.datetime().nullable(),
  reviewNote: z.string(),
});
export const decisionSchema = z
  .object({
    action: z.enum([
      "approve",
      "reject",
      "resolve",
      "return-to-pending",
      "withdraw-target",
    ]),
    contentHash: z.string().regex(/^[a-f0-9]{64}$/),
    reason: z.string().trim().min(10).max(1000),
  })
  .strict();
export type VisitorSubmission = z.infer<typeof visitorSubmissionSchema>;
export type PublishedRecord = z.infer<typeof publishedRecordSchema>;
export type ModerationItem = z.infer<typeof moderationItemSchema>;
export type PublishedData = z.infer<typeof publicDataSchema>;
