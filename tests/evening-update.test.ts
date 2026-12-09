import { describe, expect, it } from "vitest";
import { dataset } from "../src/lib/dataset";
import { integrityErrors } from "../src/lib/integrity";
import {
  earliestDocumentedResponse,
  responseCardStatus,
  responseTiming,
} from "../src/lib/response-summary";
import {
  emptyFilters,
  eventsFor,
  filterPeople,
  hasAsianTag,
  hasPublicRemarks,
  latestSearch,
  responseStatus,
  statementCounts,
  summarize,
} from "../src/lib/tracker";

const batch = dataset.meta.researchBatches!.find(
  (item) => item.id === "evening-update-2026-12-08-checkpoint-1",
)!;
const eventIds = new Set(batch.eventIds);
const profileIds = new Set(batch.profileIds);
const reviewIds = new Set(batch.reviewIds);
const before = {
  ...dataset,
  people: dataset.people.filter((person) => !profileIds.has(person.id)),
  events: dataset.events.filter((event) => !eventIds.has(event.id)),
  reviews: dataset.reviews.filter((review) => !reviewIds.has(review.id)),
};

describe("partial evening response checkpoint", () => {
  it("adds only two untagged current-office profiles and four unique records with canonical sources", () => {
    expect(integrityErrors(dataset)).toEqual([]);
    expect(batch.stage).toBe("partial-checkpoint");
    expect(batch.profileIds).toEqual(["ayanna-pressley", "gavin-newsom"]);
    expect(batch.eventIds).toHaveLength(4);
    for (const id of batch.eventIds)
      expect(dataset.events.filter((event) => event.id === id)).toHaveLength(1);
    expect(new Set(dataset.sources.map((source) => source.url)).size).toBe(
      dataset.sources.length,
    );
    for (const id of batch.profileIds) {
      const person = dataset.people.find((person) => person.id === id)!;
      expect(person.identity).toMatchObject({
        category: "unverified",
        sourceIds: [],
      });
      expect(person.showAsianTag).toBeUndefined();
      expect(hasAsianTag(person)).toBe(false);
      expect(person.offices[0].status).toBe("current");
      expect(person.offices[0].asOf).toBe("2026-12-08");
    }
    expect(
      dataset.people.find((person) => person.id === "ayanna-pressley")!
        .offices[0],
    ).toMatchObject({
      title: "U.S. Representative · MA-07",
      region: "MA",
      level: "federal",
    });
    expect(
      dataset.people.find((person) => person.id === "gavin-newsom")!.offices[0],
    ).toMatchObject({
      title: "Governor of California",
      region: "CA",
      level: "state",
    });
    for (const id of ["sean-teare", "george-qin", "bernie-moreno"])
      expect(dataset.people.some((person) => person.id === id)).toBe(false);
  });

  it("transitions Gene Wu from incomplete/no-record to responded without changing any of his profile facts", () => {
    expect(responseStatus("gene-wu", before)).toBe("research-incomplete");
    expect(responseCardStatus("gene-wu", before).responded).toBe(false);
    expect(responseStatus("gene-wu", dataset)).toBe("documented");
    expect(responseCardStatus("gene-wu", dataset).responded).toBe(true);
    const gene = dataset.people.find((person) => person.id === "gene-wu")!;
    expect(gene).toEqual(before.people.find((person) => person.id === gene.id));
    expect(gene.offices[0]).toMatchObject({
      title: "Texas State Representative · District 137",
      status: "current",
      asOf: "2026-12-07",
    });
    expect(hasAsianTag(gene)).toBe(true);
    const first = earliestDocumentedResponse(gene.id, dataset.events)!;
    expect(first.id).toBe("gene-wu-dec7-virtual-townhall");
    expect(responseTiming(first, dataset.meta.deathDate)).toMatchObject({
      date: "2026-12-07",
      calendarDays: 3,
      band: "late",
      compactLabel: "3 days after Liang’s death",
    });
  });

  it("keeps the Monday hosting occurrence and distinct Tuesday authored quote-post without inventing a second meeting or clock", () => {
    const entries = eventsFor("gene-wu", dataset.events);
    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({
      id: "gene-wu-dec7-virtual-townhall",
      date: "2026-12-07",
      kind: "action",
      publicStatement: false,
      actions: ["other"],
      evidence: "primary",
    });
    expect(entries[1]).toMatchObject({
      id: "gene-wu-dec8-townhall-quote-post",
      date: "2026-12-08",
      kind: "statement",
      publicStatement: true,
      actions: ["statement", "reshare"],
      evidence: "primary",
    });
    expect(entries[0].originalUrl).toBe(entries[1].originalUrl);
    expect(entries[0].sourceIds).toContain("evening-chron-texas-townhall");
    for (const entry of entries) {
      expect(entry.sourceIds).toContain("evening-gene-wu-townhall-x");
      expect(entry.occurredAt).toBeUndefined();
      expect(entry.timeZone).toBeUndefined();
      expect(responseTiming(entry, dataset.meta.deathDate).precision).toBe(
        "Source date · time / timezone unverified",
      );
    }
    expect(hasPublicRemarks(entries[0])).toBe(false);
    expect(hasPublicRemarks(entries[1])).toBe(true);
    expect(
      statementCounts(dataset, { ...emptyFilters, query: "Gene Wu" }).TX,
    ).toBe(1);
    expect(
      statementCounts(
        {
          ...dataset,
          events: [...dataset.events, ...entries],
        },
        emptyFilters,
      ),
    ).toEqual(statementCounts(dataset, emptyFilters));
  });

  it("keeps Pressley's complete four-part thread and X copy as one December 7 New York statement", () => {
    const entries = eventsFor("ayanna-pressley", dataset.events);
    expect(entries).toHaveLength(1);
    const event = entries[0];
    expect(event).toMatchObject({
      date: "2026-12-07",
      occurredAt: "2026-12-08T02:40:41.708Z",
      timeZone: "America/New_York",
      evidence: "primary",
      kind: "statement",
      publicStatement: true,
      actions: ["statement"],
    });
    expect(event.additionalEvidenceUrls).toHaveLength(4);
    expect(responseTiming(event, dataset.meta.deathDate)).toMatchObject({
      date: "2026-12-07",
      timeText: "9:40 PM EST",
      calendarDays: 3,
      band: "late",
    });
    expect(event.summary).toContain("not her own casework");
    expect(event.actions).not.toContain("family-assistance");
  });

  it("keeps Newsom date-only and reported rather than borrowing the article clock or inventing a native post", () => {
    const event = eventsFor("gavin-newsom", dataset.events)[0];
    expect(event).toMatchObject({
      date: "2026-12-08",
      dateBasis: "source-date",
      evidence: "reported",
      actions: ["statement", "accountability"],
      publicStatement: true,
    });
    expect(event.occurredAt).toBeUndefined();
    expect(event.originalUrl).toBeUndefined();
    expect(responseTiming(event, dataset.meta.deathDate)).toMatchObject({
      date: "2026-12-08",
      timeText: null,
      calendarDays: 4,
      band: "late",
      compactLabel: "4 days after Liang’s death",
    });
  });

  it("freshens only the three resolved people in a partial evening batch, preserving the midday review and other missing-record dates", () => {
    expect(batch.researchedOn).toBe("2026-12-08");
    expect(batch.responsePersonIds).toEqual([
      "gene-wu",
      "ayanna-pressley",
      "gavin-newsom",
    ]);
    expect(batch.reviewIds).toHaveLength(3);
    for (const id of batch.responsePersonIds!) {
      const review = latestSearch(id, dataset.reviews)!;
      expect(reviewIds.has(review.id)).toBe(true);
      expect(review.checkedAt).toBe(batch.cutoff);
      expect(review.outcome).toBe("response-found");
      expect(review.humanReviewed).toBe(false);
      expect(review.accessGaps!.length).toBeGreaterThan(0);
    }
    for (const id of ["tammy-duckworth", "michelle-wu", "marilyn-strickland"])
      expect(latestSearch(id, dataset.reviews)).toEqual(
        latestSearch(id, before.reviews),
      );
    expect(
      dataset.meta.researchBatches!.find(
        (item) => item.id === "public-update-2026-12-08-final",
      )!.responsePersonIds,
    ).toHaveLength(57);
    expect(dataset.meta.xAudit!.personIds).toHaveLength(68);
    expect(dataset.meta.researchAsOf).toBe("2026-12-07");
    expect(dataset.events.some((event) => event.personId === "ted-lieu")).toBe(
      false,
    );
  });

  it("derives directory and distinct-speaker growth while preserving display choices", () => {
    const previous = summarize(before),
      current = summarize(dataset);
    expect(current).toMatchObject({
      people: previous.people + 2,
      documented: previous.documented + 3,
      events: previous.events + 4,
      researchIncomplete: previous.researchIncomplete - 1,
    });
    expect(dataset.people.length).toBe(before.people.length + 2);
    const counts = statementCounts(dataset, emptyFilters);
    const oldCounts = statementCounts(before, emptyFilters);
    expect(counts.NY).toBe(oldCounts.NY);
    for (const region of ["TX", "MA", "CA"])
      expect(counts[region]).toBe(oldCounts[region] + 1);
    expect(dataset.people.filter(hasAsianTag)).toEqual(
      before.people.filter(hasAsianTag),
    );
    const both = { ...emptyFilters, identity: "asian", response: "documented" };
    expect(filterPeople(dataset.people, both, dataset).length).toBe(
      filterPeople(before.people, both, before).length + 1,
    );
    expect(
      dataset.people.find((person) => person.id === "chi-osse")!.showAsianTag,
    ).toBe(false);
    for (const id of ["larry-he", "stephen-t-chan"])
      expect(
        hasAsianTag(dataset.people.find((person) => person.id === id)!),
      ).toBe(true);
  });
});
