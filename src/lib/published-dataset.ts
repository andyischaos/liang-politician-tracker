import type { Dataset, Person, Source } from "./schema";
import type { PublishedData } from "../../shared/private-review";

export function withPublishedData(
  base: Dataset,
  published: PublishedData,
): Dataset {
  const people = new Map<string, Person>(
    base.people.map((person) => [person.id, person]),
  );
  const sources: Source[] = [...base.sources];
  const events = base.events.filter(
    (event) => !published.suppressedStarterIds.includes(event.id),
  );
  for (const record of [...published.records].sort((a, b) =>
    a.reviewedAt.localeCompare(b.reviewedAt),
  )) {
    const officeSource = `office-${record.id}`,
      identitySource = `identity-${record.id}`,
      responseSource = `response-${record.id}`;
    const sourceBase = {
      type: "submission" as const,
      accessedOn: record.reviewedAt.slice(0, 10),
      publisher: "Moderator-admitted public evidence",
      note: `A moderator admitted this submitted evidence at ${record.reviewedAt} (UTC). ${record.reviewNote} Authentication and admission do not establish independent human fact-checking.`,
    };
    sources.push({
      ...sourceBase,
      id: officeSource,
      title: `Office evidence for ${record.profile.name}`,
      url: record.profile.sourceUrl,
    });
    const original = people.get(record.politicianId);
    const sameIdentity =
      original?.identity.category === record.profile.identityCategory &&
      original?.identity.heritage === record.profile.heritage;
    const inheritedIdentitySources =
      sameIdentity && original ? original.identity.sourceIds : [];
    const admittedIdentitySource = record.profile.identitySourceUrl
      ? (inheritedIdentitySources.find(
          (id) =>
            sources.find((source) => source.id === id)?.url ===
            record.profile.identitySourceUrl,
        ) ?? identitySource)
      : undefined;
    if (
      record.profile.identitySourceUrl &&
      admittedIdentitySource === identitySource
    )
      sources.push({
        ...sourceBase,
        id: identitySource,
        title: `Ancestry evidence for ${record.profile.name}`,
        url: record.profile.identitySourceUrl,
      });
    const sameOffice = original?.offices.find(
      (office) =>
        office.title === record.profile.office &&
        office.region === record.profile.region &&
        office.level === record.profile.level &&
        office.status === record.profile.officeStatus,
    );
    const office = {
      title: record.profile.office,
      region: record.profile.region,
      level: record.profile.level,
      status: record.profile.officeStatus,
      seniorRole: sameOffice?.seniorRole,
      asOf: record.profile.asOf,
      campaignYear: record.profile.campaignYear,
      sourceIds: [officeSource],
      note: `Submitted office information admitted by a moderator on ${record.reviewedAt.slice(0, 10)}. The as-of date is separate from the review date.`,
    };
    people.set(record.politicianId, {
      ...original,
      id: record.politicianId,
      name: record.profile.name,
      showAsianTag: record.showAsianTag ?? original?.showAsianTag ?? false,
      identity:
        record.profile.identityCategory === "unverified" &&
        original?.identity.category !== "unverified" &&
        original
          ? original.identity
          : {
              category: record.profile.identityCategory,
              heritage:
                record.profile.heritage || "Not yet verified by this project",
              sourceIds: [
                ...new Set([
                  ...inheritedIdentitySources,
                  ...(admittedIdentitySource ? [admittedIdentitySource] : []),
                ]),
              ],
              note:
                sameIdentity && original
                  ? original.identity.note
                  : "Submitted biographical evidence admitted by a moderator; identity is never inferred from appearance or name.",
            },
      offices: [
        office,
        ...(original?.offices ?? []).filter(
          (item) =>
            item.title !== office.title || item.region !== office.region,
        ),
      ],
      inclusion: record.inclusion,
      communityRecord: true,
    });
    if (record.reaction) {
      const reaction = record.reaction;
      sources.push({
        ...sourceBase,
        id: responseSource,
        title: reaction.title,
        url: reaction.sourceUrl,
      });
      events.push({
        id: `community-${record.id}`,
        communityId: record.id,
        personId: record.politicianId,
        date: reaction.date,
        title: reaction.title,
        summary: reaction.content,
        kind: reaction.kind,
        publicStatement: reaction.publicStatement,
        actions: reaction.actions,
        dateBasis: reaction.dateBasis,
        evidence: "community",
        dateNote: reaction.dateNote,
        occurredAt: record.occurredAt ?? undefined,
        timeZone: reaction.timeZone,
        sourceIds: [responseSource],
        additionalEvidenceUrls: reaction.evidenceUrls,
        review: {
          checkedOn: record.reviewedAt.slice(0, 10),
          reviewer: "Authenticated moderator admission (UTC review date)",
          humanReviewed: false,
        },
      });
    }
  }
  return {
    ...base,
    people: [...people.values()],
    sources,
    events,
    reviews: base.reviews,
    meta: base.meta,
  };
}
