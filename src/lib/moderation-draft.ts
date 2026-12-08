import {
  approvalDataSchema,
  type ApprovalData,
  type ModerationItem,
} from "../../shared/private-review";
import {
  responseActions,
  isStatementAction,
  type ResponseAction,
} from "../../shared/response-actions";
import type { Dataset } from "./schema";

export type ApprovalDraft = {
  politicianId: string;
  name: string;
  office: string;
  region: string;
  level: string;
  officeStatus: string;
  asOf: string;
  sourceUrl: string;
  identityCategory: string;
  heritage: string;
  identitySourceUrl: string;
  campaignYear: string;
  inclusion: string;
  profileOnly: boolean;
  showAsianTag: boolean;
  actions: ResponseAction[];
  kind: string;
  publicStatement: boolean;
  title: string;
  content: string;
  date: string;
  time: string;
  timeZone: string;
  dateBasis: "source-date" | "new-york";
  reactionSource: string;
  dateNote: string;
  replacesId: string;
};
export function initialApprovalDraft(
  item: ModerationItem,
  data: Dataset,
): ApprovalDraft {
  const submission = item.submission;
  if (submission.kind !== "datapoint")
    throw new Error("An error report is not a publishable datapoint.");
  const approval = item.approval;
  const legacy = !("version" in submission) ? submission.data : null;
  const simple = "version" in submission ? submission.data : null;
  const originalId =
    approval?.politicianId ?? submission.data.politicianId ?? "";
  const person = data.people.find((person) => person.id === originalId);
  const office = person?.offices[0];
  const profile = approval?.profile ?? legacy?.profile;
  const reaction = approval ? approval.reaction : legacy?.reaction;
  const actions = reaction?.actions ?? simple?.actions ?? [];
  const source = (id?: string) =>
    data.sources.find((source) => source.id === id)?.url ?? "";
  const rawWhen = simple?.when ?? "";
  const date =
    reaction?.date ??
    rawWhen.match(/^\d{4}-\d{2}-\d{2}(?:$|[ ,;T])/)?.[0].slice(0, 10) ??
    "";
  const selected = responseActions
    .filter((action) => actions.includes(action.id))
    .map((action) => action.shortLabel);
  return {
    politicianId: originalId,
    name: profile?.name ?? simple?.name ?? "",
    office: profile?.office ?? simple?.position ?? "",
    region: profile?.region ?? office?.region ?? "",
    level: profile?.level ?? office?.level ?? "",
    officeStatus: profile?.officeStatus ?? office?.status ?? "unverified",
    asOf: profile?.asOf ?? office?.asOf ?? "",
    sourceUrl: profile?.sourceUrl ?? source(office?.sourceIds[0]),
    identityCategory:
      profile?.identityCategory ?? person?.identity.category ?? "unverified",
    heritage: profile?.heritage ?? person?.identity.heritage ?? "",
    identitySourceUrl:
      profile?.identitySourceUrl ?? source(person?.identity.sourceIds[0]),
    campaignYear: String(profile?.campaignYear ?? office?.campaignYear ?? ""),
    inclusion:
      approval?.inclusion ?? legacy?.inclusion ?? person?.inclusion ?? "",
    profileOnly: approval
      ? !approval.reaction
      : (simple?.profileOnly ?? !reaction),
    showAsianTag: approval?.showAsianTag ?? person?.showAsianTag ?? false,
    actions: [...actions],
    kind:
      reaction?.kind ??
      (actions.length === 1 && isStatementAction(actions[0])
        ? "statement"
        : ""),
    publicStatement:
      reaction?.publicStatement ?? actions.some(isStatementAction),
    title: reaction?.title ?? selected.join(" · "),
    content:
      reaction?.content ??
      (selected.length
        ? `Source-backed response categories: ${selected.join("; ")}. See the cited public evidence for the original content.`
        : ""),
    date,
    time: reaction?.time ?? "",
    timeZone: reaction?.timeZone ?? "",
    dateBasis: reaction?.dateBasis ?? "source-date",
    reactionSource: reaction?.sourceUrl ?? simple?.evidenceUrl ?? "",
    dateNote:
      reaction?.dateNote ??
      (rawWhen
        ? `Submitted timing: ${rawWhen}. Exact time and timezone require moderator verification.`
        : ""),
    replacesId: approval?.replacesId ?? submission.data.replacesId ?? "",
  };
}
export function draftToApproval(draft: ApprovalDraft): ApprovalData {
  const result = approvalDataSchema.safeParse({
    politicianId: draft.politicianId || undefined,
    showAsianTag: draft.showAsianTag,
    replacesId: draft.profileOnly ? undefined : draft.replacesId || undefined,
    profile: {
      name: draft.name,
      office: draft.office,
      region: draft.region,
      level: draft.level,
      officeStatus: draft.officeStatus,
      asOf: draft.asOf,
      sourceUrl: draft.sourceUrl,
      identityCategory: draft.identityCategory,
      heritage: draft.heritage,
      identitySourceUrl: draft.identitySourceUrl || undefined,
      campaignYear: draft.campaignYear ? Number(draft.campaignYear) : undefined,
    },
    reaction: draft.profileOnly
      ? null
      : {
          title: draft.title,
          content: draft.content,
          actions: draft.actions,
          kind: draft.kind,
          publicStatement: draft.publicStatement,
          date: draft.date,
          time: draft.time || undefined,
          timeZone: draft.timeZone,
          dateBasis: draft.dateBasis,
          sourceUrl: draft.reactionSource,
          evidenceUrls: [],
          dateNote: draft.dateNote,
        },
    inclusion: draft.inclusion,
  });
  if (!result.success)
    throw new Error(
      result.error.issues
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join(" "),
    );
  if (result.data.reaction && !result.data.reaction.actions?.length)
    throw new Error("Choose at least one source-supported response category.");
  return result.data;
}
