import { describe, expect, it } from "vitest";
import { dataset } from "../src/lib/dataset";
import { integrityErrors } from "../src/lib/integrity";
import { eventsThroughBatch, reviewsThrough } from "./research-fixtures";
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
  statementCounts,
  summarize,
} from "../src/lib/tracker";

const batch = dataset.meta.researchBatches!.find(
  (item) => item.id === "response-pass2-2026-12-08-final",
)!;
const addedEvents = dataset.events.filter((event) =>
  batch.eventIds.includes(event.id),
);
const checkpoint = dataset.meta.researchBatches!.find(
  (item) => item.id === "response-pass2-2026-12-08-1",
)!;

describe("completed additional response-search batch", () => {
  it("adds only the seven new profiles and twelve unique entries, preserving the earlier checkpoint", () => {
    expect(integrityErrors(dataset)).toEqual([]);
    expect(batch.stage).toBe("completed-bounded-review");
    expect(batch.cutoff).toBe("2026-12-08T08:06:14.361970Z");
    expect(batch.profileIds).toHaveLength(7);
    expect(batch.eventIds).toHaveLength(12);
    expect(batch.projectionSha256).toBe(
      "40655f8ad362085774929a69d062ed23b945c3b70eb741f79c0420d30c792dab",
    );
    expect(new Set(dataset.sources.map((source) => source.url)).size).toBe(
      dataset.sources.length,
    );
    for (const id of [...batch.eventIds, ...checkpoint.eventIds])
      expect(dataset.events.filter((event) => event.id === id)).toHaveLength(1);
    expect(batch.eventIds.some((id) => checkpoint.eventIds.includes(id))).toBe(
      false,
    );
    for (const id of checkpoint.reviewIds!)
      expect(batch.reviewIds).toContain(id);
    for (const id of batch.profileIds) {
      const person = dataset.people.find((person) => person.id === id)!;
      expect(hasAsianTag(person)).toBe(false);
      expect(person.identity).toMatchObject({
        category: "unverified",
        sourceIds: [],
      });
      expect(person.offices[0]).toMatchObject({
        status: "current",
        asOf: "2026-12-08",
      });
      expect(responseCardStatus(id, dataset).responded).toBe(true);
    }
    expect(
      dataset.people.find((person) => person.id === "ed-flynn")!.offices[0]
        .title,
    ).toBe("Boston City Councilor · District 2");
    expect(
      dataset.people.find((person) => person.id === "randy-fine")!.offices[0]
        .start,
    ).toBe("2025-04-02");
    expect(
      dataset.people.find((person) => person.id === "pat-fallon")!.offices[0]
        .note,
    ).toContain("2021");
    expect(
      addedEvents.filter((event) => event.evidence === "primary"),
    ).toHaveLength(7);
    expect(
      addedEvents.filter((event) => event.evidence === "reported"),
    ).toHaveLength(5);
    expect(addedEvents.filter((event) => event.date === null)).toHaveLength(4);
    expect(addedEvents.every((event) => !event.review.humanReviewed)).toBe(
      true,
    );
  });

  it("keeps the Boston proposal as one undated joint document and two commitments, not filing, adoption or a mayoral response", () => {
    const shared = dataset.meta.sharedEvidence!.find(
      (item) => item.id === "boston-liang-murphy-flynn-proposed-resolution",
    )!;
    expect(shared.kind).toBe("document");
    expect(shared.date).toBeNull();
    expect(shared.personIds).toEqual(["erin-murphy", "ed-flynn"]);
    const entries = addedEvents.filter(
      (event) => event.sharedEvidenceId === shared.id,
    );
    expect(entries).toHaveLength(2);
    expect(new Set(entries.map((event) => event.originalUrl)).size).toBe(1);
    for (const event of entries) {
      expect(event).toMatchObject({
        date: null,
        kind: "commitment",
        publicStatement: false,
        evidence: "primary",
        actions: ["policy"],
      });
      expect(event.sharedStatementId).toBeUndefined();
      expect(event.sourceIds).toContain(shared.sourceId);
      expect(hasPublicRemarks(event)).toBe(false);
      expect(
        responseTiming(event, dataset.meta.deathDate).calendarDays,
      ).toBeNull();
    }
    expect(shared.note).toContain("December 6");
    expect(shared.note).toContain("December 9");
    expect(shared.note).toContain(
      "original proposal and completed-filing dates unresolved",
    );
    expect(shared.note).toContain("now verifies unanimous adoption");
    expect(
      eventsFor("erin-murphy", dataset.events).map((event) => event.date),
    ).toEqual(["2026-12-06", "2026-12-07", "2026-12-09", null]);
    expect(
      eventsFor("ed-flynn", dataset.events).map((event) => event.date),
    ).toEqual([
      "2026-12-05",
      "2026-12-06",
      "2026-12-09",
      "2026-12-10",
      "2026-12-12",
      null,
    ]);
    expect(
      eventsFor("michelle-wu", dataset.events).filter(
        (event) =>
          event.sharedEvidenceId === "boston-dec9-liang-resolution-2318",
      ),
    ).toEqual([]);
  });

  it("attributes one station occurrence to both participants without turning it into speech, a march or a family meeting", () => {
    const shared = dataset.meta.sharedEvidence!.find(
      (item) => item.id === "chan-chang-dec5-station-appearance",
    )!;
    expect(shared.kind).toBe("occurrence");
    const entries = addedEvents.filter(
      (event) => event.sharedEvidenceId === shared.id,
    );
    expect(entries).toHaveLength(2);
    expect(new Set(entries.map((event) => event.personId))).toEqual(
      new Set(shared.personIds),
    );
    expect(new Set(entries.flatMap((event) => event.sourceIds)).size).toBe(1);
    for (const event of entries) {
      expect(event).toMatchObject({
        date: "2026-12-05",
        kind: "action",
        evidence: "reported",
        publicStatement: false,
        actions: ["other"],
      });
      expect(hasPublicRemarks(event)).toBe(false);
      expect(event.sharedStatementId).toBeUndefined();
    }
    const without = {
      ...dataset,
      events: dataset.events.filter(
        (event) => event.sharedEvidenceId !== shared.id,
      ),
    };
    expect(statementCounts(dataset, emptyFilters)).toEqual(
      statementCounts(without, emptyFilters),
    );
    expect(
      earliestDocumentedResponse("stephen-t-chan", dataset.events)!.date,
    ).toBe("2026-12-03");
    expect(
      earliestDocumentedResponse("lester-chang", dataset.events)!.date,
    ).toBe("2026-12-04");
    const broken = {
      ...dataset,
      events: dataset.events.map((event) =>
        event.id === entries[0].id ? { ...event, date: null } : event,
      ),
    };
    expect(integrityErrors(broken)).toContain(
      `${entries[0].id}: invalid shared-evidence attribution`,
    );
  });

  it("does not borrow article dates for Fine, Fallon or Chan's reported intent, or turn prior bills into new laws", () => {
    for (const personId of ["randy-fine"]) {
      const event = addedEvents.find((event) => event.personId === personId)!;
      expect(event).toMatchObject({
        date: null,
        evidence: "reported",
        kind: "statement",
        publicStatement: true,
        actions: ["statement"],
      });
      expect(event.originalUrl).toBeUndefined();
      expect(
        responseCardStatus(personId, {
          ...dataset,
          events: eventsThroughBatch(batch.id),
        }),
      ).toMatchObject({
        responded: true,
        dateUnknown: true,
      });
      expect(responseTiming(event, dataset.meta.deathDate)).toMatchObject({
        dateText: "Date unknown",
        calendarDays: null,
        band: "unknown",
      });
    }
    expect(eventsFor("pat-fallon", dataset.events)[0]).toMatchObject({
      date: "2026-12-07",
      occurredAt: "2026-12-07T18:10:15.000Z",
      evidence: "primary",
      kind: "statement",
    });
    const intent = addedEvents.find(
      (event) => event.id === "chan-undated-jacky-bill-intent",
    )!;
    expect(intent).toMatchObject({
      date: null,
      kind: "commitment",
      evidence: "reported",
      actions: ["policy"],
      publicStatement: false,
    });
    const novakhov = addedEvents.find(
      (event) => event.id === "novakhov-dec5-instagram-statement",
    )!;
    expect(novakhov.kind).toBe("statement");
    expect(novakhov.actions).toEqual(["statement", "accountability"]);
    for (const id of [
      "pass2-novakhov-prior-bill-a10124",
      "pass2-chan-preexisting-bill-s9938",
    ])
      expect(dataset.sources.find((source) => source.id === id)!.note).toMatch(
        /predates|April 16/,
      );
    for (const event of addedEvents.filter(
      (event) => event.dateBasis === "source-date",
    )) {
      expect(responseTiming(event, dataset.meta.deathDate).timeText).toBeNull();
      expect(responseTiming(event, dataset.meta.deathDate).precision).toBe(
        "Source date · time / timezone unverified",
      );
    }
  });

  it("dates exactly the actual response scope and seven new office profiles, leaving nine unresolved original searches incomplete", () => {
    expect(batch.responsePersonIds).toHaveLength(21);
    expect(batch.reviewIds).toHaveLength(21);
    const later = dataset.reviews.filter((review) =>
      batch.reviewIds!.includes(review.id),
    );
    expect(later).toHaveLength(21);
    expect(new Set(later.map((review) => review.personId))).toEqual(
      new Set(batch.responsePersonIds),
    );
    expect(
      later.filter((review) => review.outcome === "research-incomplete"),
    ).toHaveLength(9);
    expect(
      dataset.reviews.some((review) => review.outcome === "no-response-found"),
    ).toBe(false);
    expect(
      latestSearch("aisha-wahab", reviewsThrough(batch.cutoff!))!.checkedOn,
    ).toBe("2026-12-07");
    expect(batch.heldProfileIds).toHaveLength(8);
    for (const id of batch.heldProfileIds!) {
      expect(
        dataset.people.some((person) => person.id === id) &&
          !dataset.meta.researchHoldResolutions?.some(
            (record) => record.hold.id === id,
          ),
      ).toBe(false);
      expect(
        reviewsThrough(batch.cutoff!).some((review) => review.personId === id),
      ).toBe(false);
    }
    const refreshedOffice = {
      ...dataset,
      people: dataset.people.map((person) =>
        person.id === "gene-wu"
          ? {
              ...person,
              offices: person.offices.map((office) => ({
                ...office,
                asOf: "2026-12-14",
              })),
            }
          : person,
      ),
    };
    expect(integrityErrors(refreshedOffice)).toContain(
      "gene-wu: date exceeds the explicit research cutoff",
    );
  });

  it("preserves the historical 68-person X audit without pretending the seven new profiles were audited", () => {
    const audit = dataset.meta.xAudit!;
    expect(audit.personIds).toHaveLength(68);
    expect(audit.reviewIds).toHaveLength(68);
    expect(batch.profileIds.every((id) => !audit.personIds.includes(id))).toBe(
      true,
    );
    const widened = {
      ...dataset,
      meta: {
        ...dataset.meta,
        xAudit: {
          ...audit,
          personIds: [...audit.personIds, batch.profileIds[0]],
        },
      },
    };
    expect(integrityErrors(widened)).toContain(
      `${audit.batchId}: audit must retain exactly its recorded source-history scope`,
    );
  });

  it("derives current directory and distinct-speaker totals while preserving all individual display choices", () => {
    expect(dataset.people).toHaveLength(236);
    expect(summarize(dataset)).toMatchObject({
      people: 225,
      documented: 203,
      events: 401,
      researchIncomplete: 22,
    });
    expect(statementCounts(dataset, emptyFilters)).toEqual({
      NY: 78,
      MO: 1,
      OH: 1,
      NJ: 4,
      CA: 33,
      US: 5,
      DC: 1,
      MA: 12,
      HI: 2,
      TX: 6,
      WA: 9,
      FL: 2,
      CT: 2,
      AZ: 2,
      IL: 2,
      MI: 1,
      SC: 3,
      MD: 2,
      VT: 1,
      NV: 2,
      WI: 1,
    });
    expect(dataset.people.filter(hasAsianTag)).toHaveLength(28);
    expect(
      filterPeople(
        dataset.people,
        {
          ...emptyFilters,
          identity: "asian",
          response: "documented",
        },
        dataset,
      ),
    ).toHaveLength(23);
    expect(
      hasAsianTag(dataset.people.find((person) => person.id === "chi-osse")!),
    ).toBe(false);
    for (const id of ["larry-he", "stephen-t-chan"])
      expect(
        hasAsianTag(dataset.people.find((person) => person.id === id)!),
      ).toBe(true);
    expect(dataset.events.some((event) => event.personId === "ted-lieu")).toBe(
      false,
    );
  });
});
