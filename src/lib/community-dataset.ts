import type { Dataset, Person, Source } from "./schema";
import type { PublicRecord } from "../../shared/submissions";
import type { CommunitySnapshot } from "../../shared/submissions";

export function communityDataset(
  records: PublicRecord[],
  base: Dataset,
): Dataset {
  const admitted = records
    .filter((record) => record.state === "admitted")
    .sort((a, b) => a.reviewedAt.localeCompare(b.reviewedAt));
  const people = new Map<string, Person>();
  const sources: Source[] = [];
  const events: Dataset["events"] = [];
  for (const record of admitted) {
    const sourceId = `submission-${record.id}`;
    const officeSourceId = `office-${record.id}`;
    const identitySourceId = `identity-${record.id}`;
    const reviewDate = record.reviewedAt.slice(0, 10);
    const sourceBase = {
      type: "submission" as const,
      accessedOn: reviewDate,
      note: `Visitor submission admitted by a maintainer. ${record.reviewNote} Admission is an editorial decision, not independent fact-checking.`,
    };
    if (record.reaction)
      sources.push({
        ...sourceBase,
        id: sourceId,
        title: record.reaction.title,
        publisher: "Community-submitted evidence",
        url: record.reaction.sourceUrl,
      });
    sources.push({
      ...sourceBase,
      id: `review-${record.id}`,
      title: "Public submission and maintainer review",
      publisher: "GitHub Issues",
      url: record.issueUrl,
    });
    sources.push({
      ...sourceBase,
      id: officeSourceId,
      title: `Office evidence for ${record.profile.name}`,
      publisher: "Community-submitted profile evidence",
      url: record.profile.sourceUrl,
    });
    if (record.profile.identitySourceUrl)
      sources.push({
        ...sourceBase,
        id: identitySourceId,
        title: `Biographical evidence for ${record.profile.name}`,
        publisher: "Community-submitted biographical evidence",
        url: record.profile.identitySourceUrl,
      });
    const existing = people.get(record.politicianId);
    const office = {
      title: record.profile.office,
      region: record.profile.region,
      level: record.profile.level,
      status: record.profile.officeStatus,
      asOf: record.profile.asOf,
      sourceIds: [officeSourceId],
      campaignYear: record.profile.campaignYear,
      note: "The submitter supplied this office and as-of date. A maintainer admitted the datapoint; this is not a fresh automated office check.",
    };
    const offices = [
      office,
      ...(existing?.offices ?? []).filter(
        (item) => item.title !== office.title || item.region !== office.region,
      ),
    ];
    people.set(record.politicianId, {
      id: record.politicianId,
      name: record.profile.name,
      identity:
        record.profile.identityCategory === "unverified" &&
        existing?.identity.category !== "unverified" &&
        existing
          ? existing.identity
          : {
              category: record.profile.identityCategory,
              heritage:
                record.profile.heritage || "Not yet verified by this project",
              sourceIds: record.profile.identitySourceUrl
                ? [identitySourceId]
                : [],
              note: "Submitted information with source links. Unknown is not classified as non-Asian. Community admission is not independent ancestry verification.",
            },
      offices,
      inclusion:
        record.inclusion ||
        "A public politician profile and its evidence were admitted through manual review.",
      communityRecord: true,
    });
    if (record.reaction)
      events.push({
        id: `community-${record.id}`,
        personId: record.politicianId,
        date: record.reaction.date,
        dateNote:
          record.reaction.dateNote +
          (record.reaction.time
            ? ` Submitted time: ${record.reaction.time} (${record.reaction.timeZone}).`
            : " Exact time not established."),
        kind: record.reaction.kind,
        title: record.reaction.title,
        summary: record.reaction.content,
        evidence: "community",
        sourceIds: [sourceId, `review-${record.id}`],
        review: {
          checkedOn: reviewDate,
          reviewer: `Maintainer admission by ${record.reviewer}`,
          humanReviewed: true,
        },
        communityId: record.id,
        occurredAt: record.occurredAt ?? undefined,
        timeZone: record.reaction.timeZone,
        additionalEvidenceUrls: record.reaction.evidenceUrls,
      });
  }

  return {
    people: [...people.values()],
    sources,
    events,
    reviews: [],
    meta: {
      ...base.meta,
      reviewNote:
        "Community datapoints are admitted only after a trusted GitHub maintainer approves the exact issue content. Later edits require another review. The review and evidence are public; admission is not a guarantee of accuracy. Reports create review issues, not automatic removals.",
      rosterNote:
        "This view contains only admitted community datapoints. Source starter records are a separate archive and are not represented as community-approved.",
    },
  };
}

export function mergedDataset(
  base: Dataset,
  snapshot: CommunitySnapshot,
): Dataset {
  const community = communityDataset(snapshot.records, base);
  const people = new Map(base.people.map((person) => [person.id, person]));
  for (const person of community.people) {
    const original = people.get(person.id);
    people.set(person.id, {
      ...person,
      identity:
        person.identity.category === "unverified" &&
        original?.identity.category !== "unverified" &&
        original
          ? original.identity
          : person.identity,
      offices: [
        ...person.offices,
        ...(original?.offices ?? []).filter(
          (office) =>
            !person.offices.some(
              (fresh) =>
                fresh.title === office.title && fresh.region === office.region,
            ),
        ),
      ],
    });
  }
  return {
    people: [...people.values()],
    sources: [...base.sources, ...community.sources],
    events: [
      ...base.events.filter(
        (event) => !snapshot.replacedStarterEventIds.includes(event.id),
      ),
      ...community.events,
    ],
    reviews: base.reviews,
    meta: base.meta,
  };
}
