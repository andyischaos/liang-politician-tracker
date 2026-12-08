import { createHash } from "node:crypto";
import { Temporal } from "@js-temporal/polyfill";
import {
  pendingSchema,
  proposalSchema,
  type CommunitySnapshot,
  type PendingItem,
  type Proposal,
  type ReviewAction,
} from "../shared/submissions";
import { regions } from "../src/lib/regions";

export type Issue = {
  number: number;
  html_url: string;
  title: string;
  body: string;
  state: "open" | "closed";
  created_at: string;
  updated_at: string;
  labels: string[];
};
export const contentHash = (body: string) =>
  createHash("sha256").update(body).digest("hex");
const slug = (text: string) =>
  text
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
const emptyAnswer = (value: string) =>
  ["_No response_", "None", "N/A"].includes(value.trim()) ? "" : value.trim();
export function fieldsFromBody(body: string) {
  const fields: Record<string, string> = {};
  const matches = [...body.matchAll(/^### (.+)\r?$/gm)];
  for (let index = 0; index < matches.length; index++) {
    const name = matches[index][1].trim();
    if (Object.hasOwn(fields, name))
      throw new Error(
        `Duplicate form heading: ${name}. Use plain text without extra form headings.`,
      );
    fields[name] = emptyAnswer(
      body.slice(
        matches[index].index! + matches[index][0].length,
        matches[index + 1]?.index ?? body.length,
      ),
    );
  }
  return fields;
}
function required(fields: Record<string, string>, name: string) {
  const value = fields[name];
  if (!value) throw new Error(`Complete the "${name}" field.`);
  return value;
}
function parseUrls(value: string) {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}
function parseRegion(value: string) {
  const normalized = slug(value);
  const pair = Object.entries(regions).find(
    ([id, name]) =>
      id.toLowerCase() === normalized || slug(name) === normalized,
  );
  if (!pair)
    throw new Error(
      "Use a recognized state/territory name or two-letter code, or National office.",
    );
  return pair[0];
}
function kindOf(issue: Issue): PendingItem["kind"] | null {
  if (issue.labels.includes("correction")) return "correction";
  if (issue.labels.includes("profile")) return "profile";
  if (issue.labels.includes("submission")) return "response";
  return null;
}
function proposalFromFields(
  fields: Record<string, string>,
  kind: "profile" | "response",
): Proposal {
  const rawName = required(fields, "Politician");
  const existing = rawName.match(/^(.+?)\s+\(([a-z0-9]+(?:-[a-z0-9]+)*)\)$/);
  const name = existing?.[1] ?? rawName;
  const region = parseRegion(required(fields, "State or jurisdiction"));
  const levels: Record<string, string> = {
    Local: "local",
    State: "state",
    "Federal / national": "federal",
  };
  const statuses: Record<string, string> = {
    "Not yet verified": "unverified",
    "In office": "current",
    "Former office": "former",
    Campaigning: "candidate",
    "Past campaign": "past-candidate",
    "Elected, not yet seated": "elected",
  };
  const identities: Record<string, string> = {
    "Not yet verified": "unverified",
    "Asian descent": "asian",
    "Native Hawaiian / Pacific Islander": "nhpi",
    "Asian and NH/PI descent": "asian-nhpi",
    "Non-Asian descent, explicitly documented": "non-asian",
  };
  const identityEvidence = fields["Ancestry description and source"] ?? "";
  const identityUrl = identityEvidence.match(/https:\/\/\S+/)?.[0];
  const heritage = identityUrl
    ? identityEvidence.replace(identityUrl, "").trim()
    : identityEvidence;
  const sources =
    kind === "response"
      ? parseUrls(required(fields, "Public source and evidence URLs"))
      : [];
  const profile = {
    name,
    office: required(fields, "Office or campaign title"),
    region,
    level: levels[required(fields, "Office level")],
    officeStatus: statuses[required(fields, "Office status")],
    asOf: required(fields, "Profile information accurate as of"),
    campaignYear: fields["Campaign election year, if applicable"]
      ? Number(fields["Campaign election year, if applicable"])
      : undefined,
    sourceUrl: required(fields, "Profile and office source URL"),
    identityCategory: identities[required(fields, "Documented ancestry")],
    heritage,
    identitySourceUrl: identityUrl,
  };
  const reactionKinds: Record<string, string> = {
    "Public statement": "statement",
    "Documented action": "action",
    "Announced commitment, not completed": "commitment",
  };
  const zones: Record<string, string> = {
    "New York / Eastern": "America/New_York",
    "Chicago / Central": "America/Chicago",
    "Denver / Mountain": "America/Denver",
    "Los Angeles / Pacific": "America/Los_Angeles",
    Alaska: "America/Anchorage",
    Hawaii: "Pacific/Honolulu",
    UTC: "UTC",
  };
  const reaction =
    kind === "response"
      ? {
          title: required(fields, "Short factual title"),
          content: required(fields, "Reaction content or factual summary"),
          kind: reactionKinds[required(fields, "Reaction type")],
          date: required(fields, "Reaction date"),
          time: fields["Exact time, if known"] || undefined,
          timeZone: zones[fields["Timezone shown by the source"]] ?? "UTC",
          sourceUrl: sources[0],
          evidenceUrls: sources.slice(1),
          dateNote: required(fields, "How the date and time are supported"),
        }
      : null;
  if (reaction?.time && !zones[fields["Timezone shown by the source"]])
    throw new Error("Choose the timezone for the exact reaction time.");
  if (
    !required(fields, "Public submission").includes("[X]") &&
    !fields["Public submission"].includes("[x]")
  )
    throw new Error("Confirm the public-submission checkbox.");
  const parsed = proposalSchema.parse({
    politicianId: existing?.[2] ?? `${slug(name)}-${region.toLowerCase()}`,
    replacesId: fields["Existing datapoint being corrected, if any"] || null,
    profile,
    reaction,
    inclusion:
      fields["Reason for inclusion"] ??
      "Public political office and incident-related public response.",
  });
  if (parsed.reaction) exactTime(parsed);
  return parsed;
}
export function exactTime(proposal: Proposal): string | null {
  const reaction = proposal.reaction;
  if (!reaction?.time) return null;
  return Temporal.PlainDateTime.from(`${reaction.date}T${reaction.time}`)
    .toZonedDateTime(reaction.timeZone, { disambiguation: "reject" })
    .toInstant()
    .toString();
}
export function parseIssue(issue: Issue): PendingItem | null {
  const kind = kindOf(issue);
  if (!kind) return null;
  const item: PendingItem = {
    issueNumber: issue.number,
    issueUrl: issue.html_url,
    title: issue.title,
    kind,
    contentHash: contentHash(issue.body),
    createdAt: issue.created_at,
    updatedAt: issue.updated_at,
    editedAfterReview: false,
    errors: [],
    proposal: null,
    report: null,
  };
  try {
    const fields = fieldsFromBody(issue.body);
    const profileFields = [
      "Politician",
      "Office or campaign title",
      "State or jurisdiction",
      "Office level",
      "Office status",
      "Campaign election year, if applicable",
      "Profile information accurate as of",
      "Profile and office source URL",
      "Documented ancestry",
      "Ancestry description and source",
      "Public submission",
    ];
    const allowed =
      kind === "correction"
        ? [
            "Politician",
            "Datapoint or profile link",
            "Specific error and proposed correction",
            "Supporting public evidence URLs",
            "Public submission",
          ]
        : [
            ...profileFields,
            ...(kind === "profile"
              ? ["Reason for inclusion"]
              : [
                  "Reaction type",
                  "Short factual title",
                  "Reaction content or factual summary",
                  "Reaction date",
                  "Exact time, if known",
                  "Timezone shown by the source",
                  "How the date and time are supported",
                  "Public source and evidence URLs",
                  "Existing datapoint being corrected, if any",
                ]),
          ];
    if (Object.keys(fields).some((field) => !allowed.includes(field))) {
      throw new Error(
        "Use the guided form headings without extra ### headings in your answers; no part of the submitted content may be silently ignored.",
      );
    }
    if (kind === "correction") {
      item.report = {
        politician: required(fields, "Politician"),
        datapoint: required(fields, "Datapoint or profile link"),
        details: required(fields, "Specific error and proposed correction"),
        sourceUrls: parseUrls(
          required(fields, "Supporting public evidence URLs"),
        ),
      };
      if (!required(fields, "Public submission").match(/\[[xX]\]/))
        throw new Error("Confirm the public-submission checkbox.");
    } else item.proposal = proposalFromFields(fields, kind);
    return pendingSchema.parse(item);
  } catch (error) {
    item.proposal = null;
    item.report = null;
    item.errors = [
      error instanceof Error
        ? error.message.slice(0, 1500)
        : "This form needs a maintainer's attention.",
    ];
    return item;
  }
}
export function applyReview(
  snapshot: CommunitySnapshot,
  item: PendingItem,
  review: {
    action: ReviewAction;
    actor: string;
    at: string;
    reason: string;
    trusted: boolean;
    expectedHash: string;
  },
  starterEvents: { id: string; personId: string }[] = [],
) {
  if (!review.trusted)
    throw new Error("Only a trusted repository maintainer may review.");
  if (review.expectedHash !== item.contentHash)
    throw new Error(
      "Issue content changed after the review event. Review the current content and submit a fresh decision.",
    );
  const active = snapshot.records.find(
    (record) =>
      record.issueNumber === item.issueNumber && record.state === "admitted",
  );
  const id = `issue-${item.issueNumber}-${item.contentHash}`;
  if (
    snapshot.history.some(
      (entry) =>
        entry.issueNumber === item.issueNumber &&
        entry.action === review.action &&
        entry.at === review.at &&
        entry.contentHash === item.contentHash,
    )
  )
    return;
  let affectedId: string | null = active?.id ?? null;
  if (review.action === "approve") {
    if (!item.proposal || item.errors.length || item.kind === "correction")
      throw new Error(
        "Only a valid structured profile or response proposal can be approved. Reports do not change accepted data.",
      );
    const proposal = item.proposal;
    if (
      proposal.reaction &&
      (proposal.reaction.date < "2026-11-25" ||
        proposal.reaction.date > review.at.slice(0, 10))
    ) {
      throw new Error(
        "The reaction date must be on or after the incident and not in the future.",
      );
    }
    if (proposal.profile.asOf > review.at.slice(0, 10))
      throw new Error("Profile as-of date cannot be in the future.");
    const replaces = proposal.replacesId
      ? snapshot.records.find((record) => record.id === proposal.replacesId)
      : undefined;
    const seedTarget = starterEvents.find(
      (event) => event.id === proposal.replacesId,
    );
    if (proposal.replacesId && !proposal.reaction)
      throw new Error(
        "A correction to a reaction must include the corrected reaction.",
      );
    const ownRevision = active && active.replacesId === proposal.replacesId;
    if (
      proposal.replacesId &&
      !seedTarget &&
      !ownRevision &&
      (!replaces || replaces.state !== "admitted")
    )
      throw new Error(
        "The correction target is no longer admitted. Review a new correction against the current datapoint.",
      );
    if (replaces && replaces.politicianId !== proposal.politicianId)
      throw new Error("A correction must refer to the same politician.");
    if (seedTarget && seedTarget.personId !== proposal.politicianId)
      throw new Error(
        "A starting-record correction must refer to the same politician.",
      );
    if (active && active.id !== id) active.state = "superseded";
    if (replaces) replaces.state = "superseded";
    if (
      seedTarget &&
      proposal.replacesId &&
      !snapshot.replacedStarterEventIds.includes(proposal.replacesId)
    )
      snapshot.replacedStarterEventIds.push(proposal.replacesId);
    const record = {
      ...proposal,
      id,
      issueNumber: item.issueNumber,
      issueUrl: item.issueUrl,
      contentHash: item.contentHash,
      occurredAt: exactTime(proposal),
      state: "admitted" as const,
      createdAt: item.createdAt,
      reviewedAt: review.at,
      reviewer: review.actor,
      reviewNote: review.reason,
    };
    const index = snapshot.records.findIndex((entry) => entry.id === id);
    if (index >= 0) snapshot.records[index] = record;
    else snapshot.records.push(record);
    affectedId = id;
  } else if (review.action === "return-to-pending") {
    const target =
      item.kind === "correction" && item.report
        ? snapshot.records.find(
            (record) =>
              record.id === item.report!.datapoint.trim() &&
              record.state === "admitted",
          )
        : active;
    if (!target)
      throw new Error(
        "No admitted community datapoint matches this request. For source-starter records, submit a structured correction or a source-data pull request.",
      );
    target.state = "pending";
    affectedId = target.id;
  } else if (review.action === "reject") {
    for (const record of snapshot.records.filter(
      (record) =>
        record.issueNumber === item.issueNumber && record.state === "pending",
    ))
      record.state = "rejected";
  } else if (review.action === "resolve" && item.kind !== "correction") {
    throw new Error(
      "Resolve applies to error reports; use approve or reject for a structured proposal.",
    );
  }
  snapshot.history.push({
    issueNumber: item.issueNumber,
    issueUrl: item.issueUrl,
    recordId: affectedId,
    contentHash: item.contentHash,
    action: review.action,
    actor: review.actor,
    at: review.at,
    reason: review.reason,
  });
}
export function rebuildPending(snapshot: CommunitySnapshot, issues: Issue[]) {
  snapshot.pending = issues
    .filter(
      (issue) =>
        issue.state === "open" ||
        snapshot.records.some(
          (record) =>
            record.issueNumber === issue.number &&
            record.state === "admitted" &&
            record.contentHash !== contentHash(issue.body),
        ),
    )
    .flatMap((issue) => {
      const item = parseIssue(issue);
      if (!item) return [];
      const active = snapshot.records.find(
        (record) =>
          record.issueNumber === issue.number && record.state === "admitted",
      );
      const latest = [...snapshot.history]
        .reverse()
        .find((entry) => entry.issueNumber === issue.number);
      if (active?.contentHash === item.contentHash) return [];
      if (
        latest?.contentHash === item.contentHash &&
        ["reject", "resolve"].includes(latest.action)
      )
        return [];
      item.editedAfterReview = snapshot.records.some(
        (record) =>
          record.issueNumber === issue.number &&
          record.contentHash !== item.contentHash,
      );
      return [item];
    });
  for (const record of snapshot.records.filter(
    (record) => record.state === "pending",
  )) {
    if (
      !snapshot.pending.some((item) => item.issueNumber === record.issueNumber)
    )
      snapshot.pending.push({
        issueNumber: record.issueNumber,
        issueUrl: record.issueUrl,
        title: `${record.profile.name} — returned for review`,
        kind: record.reaction ? "response" : "profile",
        contentHash: record.contentHash,
        createdAt: record.createdAt,
        updatedAt: record.reviewedAt,
        editedAfterReview: false,
        errors: [],
        proposal: {
          politicianId: record.politicianId,
          replacesId: record.replacesId,
          profile: record.profile,
          reaction: record.reaction,
          inclusion: record.inclusion,
        },
        report: null,
      });
  }
}
