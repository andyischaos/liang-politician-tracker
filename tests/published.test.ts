import { describe, expect, it } from "vitest";
import { dataset } from "../src/lib/dataset";
import { withPublishedData } from "../src/lib/published-dataset";
import {
  publicDataSchema,
  dataPointSchema,
  visitorSubmissionSchema,
} from "../shared/private-review";

describe("private proposal and admitted-public data boundaries", () => {
  it("does not accept pending queue or passcode data as a public record shape", () => {
    expect(
      publicDataSchema.strict().safeParse({
        records: [],
        suppressedStarterIds: [],
        pending: [{ reason: "nonpublic" }],
      }).success,
    ).toBe(false);
    expect(
      visitorSubmissionSchema.safeParse({
        id: crypto.randomUUID(),
        kind: "report",
        website: "",
        data: {
          targetId: "andy-kim",
          politicianName: "Andy Kim",
          reason: "An example request for a factual review.",
          evidenceUrls: ["javascript:alert(1)"],
        },
      }).success,
    ).toBe(false);
  });
  it("leaves starter evidence unchanged without any admitted API records", () => {
    const result = withPublishedData(dataset, {
      records: [],
      suppressedStarterIds: [],
    });
    expect(result.people).toEqual(dataset.people);
    expect(result.events).toEqual(dataset.events);
  });
  it("suppresses only a specifically withdrawn starter datapoint, not other information", () => {
    const target = dataset.events[0];
    const result = withPublishedData(dataset, {
      records: [],
      suppressedStarterIds: [target.id],
    });
    expect(result.people).toHaveLength(dataset.people.length);
    expect(result.events).toHaveLength(dataset.events.length - 1);
    expect(result.events.some((event) => event.id === target.id)).toBe(false);
  });
  it("preserves existing profile facts and records authenticated admission without inventing human source review", () => {
    const original = dataset.people.find((person) => person.id === "ted-lieu")!;
    const baseline = {
      ...dataset,
      people: dataset.people.map((person) =>
        person.id === original.id
          ? {
              ...person,
              offices: [
                { ...person.offices[0], seniorRole: "congress" as const },
              ],
            }
          : person,
      ),
    };
    const published = publicDataSchema.parse({
      records: [
        {
          id: crypto.randomUUID(),
          politicianId: original.id,
          profile: {
            name: original.name,
            office: original.offices[0].title,
            region: "CA",
            level: "federal",
            officeStatus: "current",
            asOf: "2026-12-07",
            sourceUrl: "https://clerk.house.gov/xml/lists/MemberData.xml",
            identityCategory: "unverified",
            heritage: "",
          },
          reaction: {
            title: "Test-only verified quote-post",
            content:
              "An isolated fixture distinguishes the politician's own remarks from a quoted author's actions.",
            kind: "statement",
            publicStatement: true,
            actions: ["statement", "accountability", "reshare"],
            date: "2026-12-06",
            dateBasis: "source-date",
            timeZone: "",
            sourceUrl: "https://example.org/isolated-quote-post",
            evidenceUrls: [],
            dateNote: "Source calendar date; exact timezone not established.",
          },
          inclusion:
            "Isolated fixture for source-backed authenticated moderation.",
          occurredAt: null,
          createdAt: "2026-12-07T18:00:00Z",
          reviewedAt: "2026-12-07T19:00:00Z",
          reviewNote:
            "Copilot-assisted verification, not independent human fact-checking.",
        },
      ],
      suppressedStarterIds: [],
    });
    const result = withPublishedData(baseline, published);
    expect(result.people).toHaveLength(dataset.people.length);
    expect(
      result.people.find((person) => person.id === original.id)!.website,
    ).toBe(original.website);
    expect(
      result.people.find((person) => person.id === original.id)!.identity,
    ).toEqual(original.identity);
    expect(
      result.people.find((person) => person.id === original.id)!.showAsianTag,
    ).toBe(original.showAsianTag);
    expect(
      result.people.find((person) => person.id === original.id)!.offices[0]
        .seniorRole,
    ).toBe("congress");
    expect(result.events).toHaveLength(dataset.events.length + 1);
    const event = result.events.find(
      (event) => event.communityId === published.records[0].id,
    )!;
    expect(event.review.humanReviewed).toBe(false);
    expect(event.review.reviewer).toContain(
      "Authenticated moderator admission",
    );
    expect(event.occurredAt).toBeUndefined();
    expect(event.actions).toEqual(["statement", "accountability", "reshare"]);
    expect(
      result.sources.find((source) => event.sourceIds.includes(source.id))!
        .note,
    ).toContain(published.records[0].reviewNote);
    const sameFacts = {
      ...published,
      records: [
        {
          ...published.records[0],
          profile: {
            ...published.records[0].profile,
            identityCategory: original.identity.category,
            heritage: original.identity.heritage,
            identitySourceUrl: dataset.sources.find(
              (source) => source.id === original.identity.sourceIds[0],
            )!.url,
          },
        },
      ],
    };
    const corroborated = withPublishedData(baseline, sameFacts);
    expect(
      corroborated.people.find((person) => person.id === original.id)!.identity,
    ).toEqual(original.identity);
    expect(
      corroborated.sources.filter(
        (source) =>
          source.url === sameFacts.records[0].profile.identitySourceUrl,
      ),
    ).toHaveLength(1);
    for (const flag of [true, false, undefined]) {
      const base = {
        ...baseline,
        people: baseline.people.map((person) =>
          person.id === original.id
            ? { ...person, showAsianTag: flag }
            : person,
        ),
      };
      expect(
        withPublishedData(base, published).people.find(
          (person) => person.id === original.id,
        )!.showAsianTag,
      ).toBe(flag ?? false);
    }
    const newRecord = {
      ...published.records[0],
      politicianId: "new-profile",
      profile: { ...published.records[0].profile, name: "New fixture profile" },
    };
    const added = withPublishedData(dataset, {
      ...published,
      records: [newRecord],
    }).people.find((person) => person.id === "new-profile")!;
    expect(added.showAsianTag).toBe(false);
    for (const flag of [true, false]) {
      const current = withPublishedData(baseline, {
        ...published,
        records: [{ ...published.records[0], showAsianTag: flag }],
      });
      expect(
        current.people.find((person) => person.id === original.id)!
          .showAsianTag,
      ).toBe(flag);
    }
    const approval = {
      politicianId: newRecord.politicianId,
      profile: newRecord.profile,
      reaction: newRecord.reaction,
      inclusion: newRecord.inclusion,
    };
    expect(dataPointSchema.safeParse(approval).success).toBe(true);
    expect(
      dataPointSchema.safeParse({
        ...approval,
        profile: { ...approval.profile, showAsianTag: true },
      }).success,
    ).toBe(false);
    expect(
      dataPointSchema.safeParse({ ...approval, showAsianTag: true }).success,
    ).toBe(false);
    const proposal = {
      version: 2,
      id: crypto.randomUUID(),
      kind: "datapoint",
      website: "",
      data: {
        name: "Fixture profile",
        position: "Fixture office",
        actions: ["statement"],
        profileOnly: false,
        when: "2026-12-05",
        evidenceUrl: "https://example.org/evidence",
      },
    };
    expect(visitorSubmissionSchema.safeParse(proposal).success).toBe(true);
    expect(
      visitorSubmissionSchema.safeParse({
        ...proposal,
        data: { ...proposal.data, showAsianTag: true },
      }).success,
    ).toBe(false);
  });
});
