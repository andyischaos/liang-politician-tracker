import { z } from "zod";
import { profileSchema, reactionSchema } from "./profile-input";
import { responseActionListSchema } from "./response-actions";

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
export const approvalDataSchema = dataPointSchema.extend({
  showAsianTag: z.boolean().optional(),
});
export const errorReportSchema = z
  .object({
    targetId: safeId,
    politicianName: z.string().trim().min(2).max(100),
    reason: z.string().trim().min(20).max(2000),
    evidenceUrls: z.array(evidenceUrl).max(5),
  })
  .strict();
export const legacySubmissionSchema = z.discriminatedUnion("kind", [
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
const visitorWho = {
  politicianId: safeId.optional(),
  name: z.string().trim().min(2, "Enter the politician's name.").max(100),
  position: z
    .string()
    .trim()
    .min(2, "Enter their position or office.")
    .max(250),
};
export const visitorSubmissionSchema = z.discriminatedUnion("kind", [
  z
    .object({
      version: z.literal(2),
      id: z.uuid(),
      kind: z.literal("datapoint"),
      website: z.literal(""),
      data: z
        .object({
          ...visitorWho,
          replacesId: safeId.optional(),
          actions: responseActionListSchema,
          profileOnly: z.boolean(),
          when: z.string().trim().max(200).nullable(),
          evidenceUrl,
        })
        .strict()
        .superRefine((data, context) => {
          if (
            data.profileOnly &&
            (data.actions.length > 0 || data.replacesId)
          ) {
            context.addIssue({
              code: "custom",
              message:
                "A profile-only proposal must not claim response actions or replace a reaction.",
            });
          } else if (
            !data.profileOnly &&
            (!data.actions.length || !data.when || data.when.length < 3)
          ) {
            context.addIssue({
              code: "custom",
              message:
                "Choose what happened and enter when it happened, or explicitly say the date is unknown.",
            });
          }
        }),
    })
    .strict(),
  z
    .object({
      version: z.literal(2),
      id: z.uuid(),
      kind: z.literal("report"),
      website: z.literal(""),
      data: z
        .object({
          ...visitorWho,
          targetId: safeId.optional(),
          reason: z
            .string()
            .trim()
            .min(10, "Briefly explain the specific error.")
            .max(2000),
          evidenceUrl,
        })
        .strict(),
    })
    .strict(),
]);
export const storedSubmissionSchema = z.union([
  visitorSubmissionSchema,
  legacySubmissionSchema,
]);
export const publishedRecordSchema = approvalDataSchema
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
  submission: storedSubmissionSchema,
  approval: approvalDataSchema.nullable(),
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
    approval: approvalDataSchema.optional(),
  })
  .strict();
export type VisitorSubmission = z.infer<typeof visitorSubmissionSchema>;
export type StoredSubmission = z.infer<typeof storedSubmissionSchema>;
export type DataPoint = z.infer<typeof dataPointSchema>;
export type ApprovalData = z.infer<typeof approvalDataSchema>;
export type PublishedRecord = z.infer<typeof publishedRecordSchema>;
export type ModerationItem = z.infer<typeof moderationItemSchema>;
export type PublishedData = z.infer<typeof publicDataSchema>;
