import { z } from "zod";

const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(
    (value) =>
      !Number.isNaN(Date.parse(value)) &&
      new Date(value).toISOString().slice(0, 10) === value,
    "Use a real YYYY-MM-DD date",
  );
const id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const timestamp = z.iso.datetime();
const httpsUrl = z
  .url()
  .startsWith("https://")
  .max(1000)
  .refine((value) => {
    const parsed = new URL(value);
    return !parsed.username && !parsed.password;
  }, "Use a public HTTPS URL without embedded credentials");
export const profileSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    office: z.string().trim().min(2).max(250),
    region: z.string().regex(/^[A-Z]{2}$/),
    level: z.enum(["federal", "state", "local"]),
    officeStatus: z.enum([
      "current",
      "former",
      "candidate",
      "past-candidate",
      "elected",
      "unverified",
    ]),
    asOf: date,
    campaignYear: z.number().int().min(1900).max(2100).optional(),
    sourceUrl: httpsUrl,
    identityCategory: z.enum([
      "asian",
      "nhpi",
      "asian-nhpi",
      "non-asian",
      "unverified",
    ]),
    heritage: z.string().trim().max(500),
    identitySourceUrl: httpsUrl.optional(),
  })
  .strict()
  .superRefine((profile, context) => {
    if (
      profile.identityCategory !== "unverified" &&
      (!profile.identitySourceUrl || !profile.heritage)
    ) {
      context.addIssue({
        code: "custom",
        message:
          "A documented ancestry label needs a description and explicit biographical evidence.",
      });
    }
    if (
      ["candidate", "past-candidate"].includes(profile.officeStatus) &&
      !profile.campaignYear
    ) {
      context.addIssue({
        code: "custom",
        message: "A campaign needs its election year.",
      });
    }
  });
export const reactionSchema = z
  .object({
    title: z.string().trim().min(5).max(180),
    content: z.string().trim().min(20).max(5000),
    kind: z.enum(["statement", "action", "commitment"]),
    date,
    time: z
      .string()
      .regex(/^\d{2}:\d{2}$/)
      .optional(),
    timeZone: z.string().max(80),
    sourceUrl: httpsUrl,
    evidenceUrls: z.array(httpsUrl).max(5),
    dateNote: z.string().trim().min(5).max(1500),
  })
  .strict();
export const proposalSchema = z
  .object({
    politicianId: id,
    replacesId: id.nullable(),
    profile: profileSchema,
    reaction: reactionSchema.nullable(),
    inclusion: z.string().max(1000),
  })
  .strict();
export const publicRecordSchema = proposalSchema
  .extend({
    id,
    issueNumber: z.number().int().positive(),
    issueUrl: httpsUrl,
    contentHash: z.string().regex(/^[a-f0-9]{64}$/),
    occurredAt: timestamp.nullable(),
    state: z.enum(["admitted", "pending", "superseded", "rejected"]),
    createdAt: timestamp,
    reviewedAt: timestamp,
    reviewer: z.string(),
    reviewNote: z.string(),
  })
  .strict();
export const pendingSchema = z
  .object({
    issueNumber: z.number().int().positive(),
    issueUrl: httpsUrl,
    title: z.string(),
    kind: z.enum(["response", "profile", "correction"]),
    contentHash: z.string().regex(/^[a-f0-9]{64}$/),
    createdAt: timestamp,
    updatedAt: timestamp,
    editedAfterReview: z.boolean(),
    errors: z.array(z.string()),
    proposal: proposalSchema.nullable(),
    report: z
      .object({
        politician: z.string(),
        datapoint: z.string(),
        details: z.string(),
        sourceUrls: z.array(httpsUrl),
      })
      .nullable(),
  })
  .strict();
export const historySchema = z
  .object({
    issueNumber: z.number().int().positive(),
    issueUrl: httpsUrl,
    recordId: id.nullable(),
    contentHash: z.string(),
    action: z.enum(["approve", "reject", "return-to-pending", "resolve"]),
    actor: z.string(),
    at: timestamp,
    reason: z.string(),
  })
  .strict();
export const communitySchema = z
  .object({
    schemaVersion: z.literal(1),
    syncedAt: timestamp.nullable(),
    records: z.array(publicRecordSchema),
    pending: z.array(pendingSchema),
    history: z.array(historySchema),
    replacedStarterEventIds: z.array(id),
  })
  .strict();
export type Proposal = z.infer<typeof proposalSchema>;
export type PublicRecord = z.infer<typeof publicRecordSchema>;
export type PendingItem = z.infer<typeof pendingSchema>;
export type CommunitySnapshot = z.infer<typeof communitySchema>;
export type ReviewAction = z.infer<typeof historySchema>["action"];
