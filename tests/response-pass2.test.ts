import { describe, expect, it } from "vitest";
import { dataset } from "../src/lib/dataset";
import { integrityErrors } from "../src/lib/integrity";
import { reviewsThrough } from "./research-fixtures";
import {
  earliestDocumentedResponse,
  responseCardStatus,
  responseTiming,
} from "../src/lib/response-summary";
import {
  emptyFilters,
  hasAsianTag,
  latestSearch,
  responseStatus,
  statementCounts,
  summarize,
} from "../src/lib/tracker";

const batch = dataset.meta.researchBatches!.find(
  (batch) => batch.id === "response-pass2-2026-12-08-1",
)!;
const eventIds = new Set(batch.eventIds);
const reviewIds = new Set(batch.reviewIds);
const before = {
  ...dataset,
  events: dataset.events.filter((event) => !eventIds.has(event.id)),
  reviews: reviewsThrough(batch.cutoff!).filter(
    (review) => !reviewIds.has(review.id),
  ),
};

describe("partial additional response-search checkpoint", () => {
  it("transitions exactly the three existing no-record profiles using unique primary publications", () => {
    expect(batch.stage).toBe("partial-checkpoint");
    expect(batch.researchedOn).toBe("2026-12-08");
    expect(batch.cutoff).toBe("2026-12-08T07:43:41.918712Z");
    expect(batch.profileIds).toEqual([]);
    expect(batch.responsePersonIds).toEqual([
      "mazie-hirono",
      "mark-takano",
      "derek-tran",
    ]);
    expect(batch.eventIds).toHaveLength(3);
    expect(batch.sourceIds).toHaveLength(3);
    for (const id of batch.responsePersonIds!) {
      expect(responseCardStatus(id, before).responded).toBe(false);
      expect(responseStatus(id, before)).toBe("research-incomplete");
      expect(responseCardStatus(id, dataset).responded).toBe(true);
      expect(responseStatus(id, dataset)).toBe("documented");
      expect(dataset.people.filter((person) => person.id === id)).toHaveLength(
        1,
      );
      expect(
        hasAsianTag(dataset.people.find((person) => person.id === id)!),
      ).toBe(true);
    }
    for (const id of batch.eventIds)
      expect(dataset.events.filter((event) => event.id === id)).toHaveLength(1);
    for (const id of batch.sourceIds)
      expect(dataset.sources.filter((source) => source.id === id)).toHaveLength(
        1,
      );
    expect(
      new Set(
        batch.eventIds.map(
          (id) => dataset.events.find((event) => event.id === id)!.originalUrl,
        ),
      ).size,
    ).toBe(3);
    expect(new Set(dataset.sources.map((source) => source.url)).size).toBe(
      dataset.sources.length,
    );
  });
  it.each([
    ["mazie-hirono", "2026-12-07", 3, "late"],
    ["mark-takano", "2026-12-07", 3, "late"],
    ["derek-tran", "2026-12-06", 2, "middle"],
  ])(
    "keeps %s's displayed date, unknown time and request-versus-action distinction",
    (personId, date, days, band) => {
      const event = earliestDocumentedResponse(personId, dataset.events)!;
      expect(event).toMatchObject({
        date,
        dateBasis: "source-date",
        evidence: "primary",
        kind: "statement",
        publicStatement: true,
        actions:
          personId === "mazie-hirono"
            ? ["statement", "accountability", "reshare"]
            : ["statement", "accountability"],
      });
      expect(event.originalUrl).toContain("https://www.instagram.com/");
      expect(event.occurredAt).toBeUndefined();
      expect(event.timeZone).toBeUndefined();
      expect(event.sharedStatementId).toBeUndefined();
      expect(event.review).toMatchObject({
        checkedOn: "2026-12-08",
        humanReviewed: false,
      });
      const timing = responseTiming(event, dataset.meta.deathDate);
      expect(timing).toMatchObject({
        date,
        calendarDays: days,
        band,
        timeText: null,
        precision: "Source date · time / timezone unverified",
      });
      expect(event.actions).not.toContain("official-action");
      expect(event.actions).not.toContain("rally");
      expect(
        latestSearch(
          personId,
          dataset.reviews.filter((review) => reviewIds.has(review.id)),
        ),
      ).toMatchObject({
        checkedOn: "2026-12-08",
        checkedAt: batch.cutoff,
        outcome: "response-found",
        humanReviewed: false,
      });
    },
  );
  it("retains separate co-publications and full-image provenance without inferring other caucus responses", () => {
    for (const personId of ["mazie-hirono", "mark-takano"]) {
      const event = earliestDocumentedResponse(personId, dataset.events)!;
      expect(event.dateNote).toContain("separate statement");
      expect(
        dataset.sources.find((source) => event.sourceIds.includes(source.id))!
          .note,
      ).toContain("CAPAC");
    }
    const tran = earliestDocumentedResponse("derek-tran", dataset.events)!;
    const source = dataset.sources.find((source) =>
      tran.sourceIds.includes(source.id),
    )!;
    expect(source.note).toContain("all three paragraphs");
    expect(source.note).toContain("caption was not exposed");
    expect(source.url).not.toContain("cdninstagram");
    expect(dataset.people.some((person) => person.id === "officialcapac")).toBe(
      false,
    );
  });
  it("extends only the explicitly scoped response records, not biography exceptions or other people's checks", () => {
    expect(integrityErrors(dataset)).toEqual([]);
    expect(dataset.meta.researchAsOf).toBe("2026-12-07");
    const later = dataset.reviews.filter(
      (review) => review.checkedOn > dataset.meta.researchAsOf,
    );
    const scopedBatches = dataset.meta.researchBatches!.filter(
      (item) => item.responsePersonIds,
    );
    expect(new Set(later.map((review) => review.personId))).toEqual(
      new Set(scopedBatches.flatMap((item) => item.responsePersonIds!)),
    );
    expect(
      later.every((review) =>
        scopedBatches.some((item) => item.reviewIds?.includes(review.id)),
      ),
    ).toBe(true);
    expect(latestSearch("aisha-wahab", dataset.reviews)!.checkedOn).toBe(
      "2026-12-19",
    );
    expect(latestSearch("aisha-wahab", dataset.reviews)!.id).toBe(
      "dec18-liang-bounded-review-aisha-wahab",
    );
    const noScope = {
      ...dataset,
      indexEvidence: undefined,
      meta: {
        ...dataset.meta,
        researchBatches: dataset.meta.researchBatches!.filter(
          (item) => !item.responsePersonIds,
        ),
      },
    };
    expect(integrityErrors(noScope)).toContain(
      `${batch.eventIds[0]}: date exceeds the explicit research cutoff`,
    );
    expect(integrityErrors(noScope)).toContain(
      `${batch.sourceIds[0]}: date exceeds the explicit research cutoff`,
    );
    expect(integrityErrors(noScope)).toContain(
      `${batch.reviewIds![0]}: date exceeds the explicit research cutoff`,
    );
    const wrongScope = {
      ...dataset,
      meta: {
        ...dataset.meta,
        researchBatches: dataset.meta.researchBatches!.map((item) =>
          item.id === batch.id
            ? { ...item, responsePersonIds: ["tammy-duckworth"] }
            : item,
        ),
      },
    };
    expect(integrityErrors(wrongScope)).toContain(
      `${batch.id}: response entry outside its checked scope ${batch.eventIds[0]}`,
    );
    expect(
      integrityErrors({
        ...dataset,
        events: [
          {
            ...dataset.events[0],
            review: { ...dataset.events[0].review, checkedOn: "2026-12-14" },
          },
          ...dataset.events.slice(1),
        ],
      }),
    ).toContain(
      `${dataset.events[0].id}: date exceeds the explicit research cutoff`,
    );
  });
  it("adds three distinct speakers without changing profile membership, flags or other evidence", () => {
    const prior = summarize(before);
    expect(summarize(dataset)).toMatchObject({
      people: prior.people,
      documented: prior.documented + 3,
      events: prior.events + 3,
    });
    const current = summarize(dataset);
    expect(current.unresearched + current.researchIncomplete).toBe(
      prior.unresearched + prior.researchIncomplete - 3,
    );
    const counts = statementCounts(dataset, emptyFilters);
    const priorCounts = statementCounts(before, emptyFilters);
    expect(counts.CA).toBe((priorCounts.CA ?? 0) + 2);
    expect(counts.HI).toBe((priorCounts.HI ?? 0) + 1);
    expect(counts.NY).toBe(priorCounts.NY);
    expect(Object.values(counts).reduce((sum, count) => sum + count, 0)).toBe(
      Object.values(priorCounts).reduce((sum, count) => sum + count, 0) + 3,
    );
    expect(
      statementCounts(
        {
          ...dataset,
          events: [
            ...dataset.events,
            ...dataset.events.filter((event) => eventIds.has(event.id)),
          ],
        },
        emptyFilters,
      ),
    ).toEqual(counts);
    expect(dataset.people).toEqual(before.people);
    expect(dataset.people.filter(hasAsianTag)).toHaveLength(28);
    expect(
      dataset.people.find((person) => person.id === "chi-osse")!.showAsianTag,
    ).toBe(false);
    expect(
      dataset.people.find((person) => person.id === "larry-he")!.offices[0]
        .status,
    ).toBe("elected");
    expect(dataset.events.some((event) => event.personId === "ted-lieu")).toBe(
      false,
    );
  });
});
