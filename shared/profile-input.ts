import { z } from "zod";
import { responseActionListSchema } from "./response-actions";

const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(
    (value) =>
      !Number.isNaN(Date.parse(value)) &&
      new Date(value).toISOString().slice(0, 10) === value,
    "Use a real YYYY-MM-DD date",
  );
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
    publicStatement: z.boolean().optional(),
    actions: responseActionListSchema.optional(),
    dateBasis: z.enum(["new-york", "source-date"]).optional(),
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
  .strict()
  .superRefine((reaction, context) => {
    if (!reaction.time && !reaction.timeZone) return;
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: reaction.timeZone });
    } catch {
      context.addIssue({
        code: "custom",
        path: ["timeZone"],
        message: "An exact time needs a recognized source timezone.",
      });
    }
  });
