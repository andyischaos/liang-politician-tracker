import { z } from "zod";

export const responseActions = [
  {
    id: "statement",
    label: "Public statement / condolences",
    shortLabel: "Public statement",
  },
  {
    id: "social-personal",
    label: "Personal / substantive social-media statement",
    shortLabel: "Personal / substantive post",
  },
  {
    id: "social-general",
    label: "General / formulaic social-media statement",
    shortLabel: "General / formulaic post",
  },
  {
    id: "reshare",
    label: "Re-share / quote-post",
    shortLabel: "Re-share / quote-post",
  },
  {
    id: "accountability",
    label: "Investigation / accountability request",
    shortLabel: "Accountability request",
  },
  {
    id: "family-assistance",
    label: "Family / visa assistance",
    shortLabel: "Family assistance",
  },
  {
    id: "meeting",
    label: "Family meeting / visit",
    shortLabel: "Family visit",
  },
  {
    id: "rally",
    label: "Rally / protest participation",
    shortLabel: "Rally / protest",
  },
  {
    id: "official-action",
    label: "Administrative / official action",
    shortLabel: "Official action",
  },
  {
    id: "policy",
    label: "Policy / legislative action",
    shortLabel: "Policy / legislation",
  },
  {
    id: "other",
    label: "Other documented action",
    shortLabel: "Other documented action",
  },
] as const;
export const responseActionSchema = z.enum([
  "statement",
  "social-personal",
  "social-general",
  "reshare",
  "accountability",
  "family-assistance",
  "meeting",
  "rally",
  "official-action",
  "policy",
  "other",
]);
export const responseActionListSchema = z
  .array(responseActionSchema)
  .max(responseActions.length)
  .refine(
    (value) => new Set(value).size === value.length,
    "Choose each action only once.",
  );
export type ResponseAction = z.infer<typeof responseActionSchema>;
export function isStatementAction(id: ResponseAction) {
  return (
    id === "statement" || id === "social-personal" || id === "social-general"
  );
}
export function actionLabel(id: ResponseAction) {
  return responseActions.find((action) => action.id === id)!.shortLabel;
}
