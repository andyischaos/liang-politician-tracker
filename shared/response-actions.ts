import { z } from "zod";

export const responseActions = [
  {
    id: "statement",
    label: "Public statement / condolences",
    shortLabel: "Public statement",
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
    label: "Vigil / rally participation",
    shortLabel: "Vigil / rally",
  },
  {
    id: "official-action",
    label: "Policy / official action",
    shortLabel: "Official action",
  },
] as const;
export const responseActionSchema = z.enum([
  "statement",
  "accountability",
  "family-assistance",
  "meeting",
  "rally",
  "official-action",
]);
export const responseActionListSchema = z
  .array(responseActionSchema)
  .max(responseActions.length)
  .refine(
    (value) => new Set(value).size === value.length,
    "Choose each action only once.",
  );
export type ResponseAction = z.infer<typeof responseActionSchema>;
export function actionLabel(id: ResponseAction) {
  return responseActions.find((action) => action.id === id)!.shortLabel;
}
