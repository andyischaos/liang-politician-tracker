import { describe, expect, it } from "vitest";
import { dataset } from "../src/lib/dataset";
import {
  earliestDocumentedResponse,
  responseCardStatus,
  responseTiming,
} from "../src/lib/response-summary";
import {
  emptyFilters,
  filterPeople,
  isInPublicDirectory,
  latestSearch,
  responseStatus,
  statementCounts,
} from "../src/lib/tracker";

describe("bounded finite-roster X audit", () => {
  it("preserves the full 68-profile research scope independently of current public membership", () => {
    expect(
      dataset.people.filter((person) => isInPublicDirectory(person, dataset))
        .length,
    ).toBeLessThan(dataset.people.length);
    const audit = dataset.meta.xAudit!;
    expect(new Set(audit.personIds)).toEqual(
      new Set(
        dataset.people
          .filter((person) => audit.personIds.includes(person.id))
          .map((person) => person.id),
      ),
    );
    expect(audit.personIds).toHaveLength(68);
    expect(dataset.people.length).toBeGreaterThan(audit.personIds.length);
    const reviews = dataset.reviews.filter((review) =>
      audit.reviewIds.includes(review.id),
    );
    expect(reviews).toHaveLength(68);
    expect(
      reviews.every(
        (review) =>
          review.xAudit?.fullTimelineReviewed === false &&
          review.outcome === "research-incomplete" &&
          !review.humanReviewed,
      ),
    ).toBe(true);
    const accounts = reviews.flatMap((review) => review.xAudit!.accounts);
    expect(accounts).toHaveLength(83);
    expect(
      accounts.every(
        (account) => account.indexOutcome === "no indexed results returned",
      ),
    ).toBe(true);
    expect(
      reviews.filter((review) => review.xAudit!.outcome === "accessible-posts"),
    ).toHaveLength(9);
    expect(
      reviews.filter((review) => review.xAudit!.outcome === "timeline-blocked"),
    ).toHaveLength(57);
    expect(
      reviews
        .filter(
          (review) =>
            review.xAudit!.outcome === "no-authenticated-account-located",
        )
        .map((review) => review.personId)
        .sort(),
    ).toEqual(["larry-he", "william-colton"]);
    expect(audit.supplementalQueries).toBe(32);
    expect(
      dataset.reviews.some((review) => review.outcome === "no-response-found"),
    ).toBe(false);
  });
  it("adds AOC's December 7 statement once with the death-based red three-day timing, without inventing post form or clock time", () => {
    const event = earliestDocumentedResponse(
      "alexandria-ocasio-cortez",
      dataset.events,
    )!;
    expect(
      dataset.events.filter((candidate) => candidate.id === event.id),
    ).toHaveLength(1);
    expect(event.id).toBe("aoc-dec7-statement-x");
    expect(event).toMatchObject({
      date: "2026-12-07",
      dateBasis: "new-york",
      evidence: "primary",
      actions: ["statement"],
      publicStatement: true,
    });
    expect(event.occurredAt).toBeUndefined();
    expect(event.dateNote).toContain("wrapper was exposed");
    expect(responseTiming(event, dataset.meta.deathDate)).toMatchObject({
      calendarDays: 3,
      band: "late",
      compactLabel: "3 days after Liang’s death",
    });
    expect(responseStatus(event.personId, dataset)).toBe("documented");
    expect(
      statementCounts(dataset, {
        ...emptyFilters,
        query: "Alexandria Ocasio-Cortez",
      }).NY,
    ).toBe(1);
  });
  it("resolves the same Jayapal statement from its recovered original while retaining earlier attribution", () => {
    const event = dataset.events.find(
      (event) => event.id === "jayapal-liang-statement-reported-undated",
    )!;
    expect(event).toMatchObject({
      personId: "pramila-jayapal",
      date: "2026-12-07",
      dateBasis: "source-date",
      evidence: "primary",
      actions: ["statement", "accountability"],
    });
    expect(event.originalUrl).toBe(
      "https://x.com/RepJayapal/status/2129995278765703308",
    );
    expect(event.occurredAt).toBeUndefined();
    expect(event.sourceIds).toEqual([
      "x-audit-aoc-fox-dec7",
      "evening-jayapal-original-x",
      "evening-jayapal-original-provider",
    ]);
    expect(responseCardStatus(event.personId, dataset)).toMatchObject({
      responded: true,
      dateUnknown: false,
    });
    expect(responseTiming(event, dataset.meta.deathDate)).toMatchObject({
      dateText: "Dec 7, 2026",
      calendarDays: 3,
      band: "late",
    });
  });
  it("corrects Wahab to the already-seated House office while retaining former state service and leaving ancestry unchanged", () => {
    const person = dataset.people.find(
      (person) => person.id === "aisha-wahab",
    )!;
    expect(person.identity.category).toBe("unverified");
    expect(person.website).toBe("https://clerk.house.gov/members/W000832");
    expect(person.offices[0]).toMatchObject({
      title: "U.S. Representative · CA-14",
      status: "current",
      level: "federal",
      start: "2026-09-02",
    });
    expect(person.offices[0].sourceIds).toEqual([
      "house-2026",
      "aisha-wahab-current-house-profile",
    ]);
    expect(person.offices[1]).toMatchObject({
      title: "California State Senator · District 10",
      status: "former",
    });
    expect(person.offices[1].end).toBeUndefined();
    expect(
      filterPeople(
        dataset.people,
        {
          ...emptyFilters,
          query: person.name,
          level: "state",
          officeStatus: "current",
        },
        dataset,
      ),
    ).toEqual([]);
  });
  it("upgrades existing evidence without inflating entries or making the mayor's Trump account direct Trump confirmation", () => {
    const batch = dataset.meta.researchBatches!.find(
      (batch) => batch.id === "finite-x-audit-2026-12-07",
    )!;
    expect(batch.eventIds).toEqual([
      "aoc-dec7-statement-x",
      "jayapal-liang-statement-reported-undated",
    ]);
    expect(batch.upgradedEventIds).toHaveLength(8);
    for (const id of batch.upgradedEventIds) {
      const entries = dataset.events.filter((event) => event.id === id);
      expect(entries).toHaveLength(1);
      expect(entries[0].review.humanReviewed).toBe(false);
      expect(entries[0].evidence).toBe(
        id === "trump-dec6-visas" ? "reported" : "primary",
      );
    }
    for (const id of ["mamdani-dec6-visas", "trump-dec6-visas"]) {
      const event = dataset.events.find((event) => event.id === id)!;
      expect(event.date).toBe("2026-12-06");
      expect(event.occurredAt).toBeUndefined();
      expect(event.sourceIds).toContain("hill-visas");
      expect(event.sourceIds).toContain("x-audit-mamdani-visas-original");
      expect(event.summary).toContain("consular");
    }
    expect(
      dataset.events.filter((event) => event.personId === "ted-lieu"),
    ).toEqual([]);
    expect(
      dataset.sources.filter((source) =>
        source.url.includes("/tedlieu/status/"),
      ),
    ).toEqual([]);
    const sources = batch.sourceIds.map((id) =>
      dataset.sources.find((source) => source.id === id)!,
    );
    expect(sources).toHaveLength(11);
    expect(new Set(dataset.sources.map((source) => source.url)).size).toBe(
      dataset.sources.length,
    );
  });
  it("selects the later compiled same-day audit without discarding earlier non-X evidence", () => {
    const latest = latestSearch(
      "letitia-james",
      dataset.reviews.filter((review) => review.checkedOn === "2026-12-07"),
    )!;
    expect(latest.xAudit).toBeDefined();
    expect(latest.checkedAt).toBe("2026-12-08T04:53:42.983882Z");
    expect(responseStatus("letitia-james", dataset)).toBe("documented");
    expect(
      dataset.events.some(
        (event) => event.id === "james-dec4-bluesky-condolences",
      ),
    ).toBe(true);
    expect(
      dataset.reviews.some(
        (review) => review.id === "ny-review-letitia-james-2026-12-07",
      ),
    ).toBe(true);
    expect(
      latestSearch(
        "tammy-duckworth",
        dataset.reviews.filter((review) => review.checkedOn <= "2026-12-11"),
      ),
    ).toMatchObject({
      checkedOn: "2026-12-11",
      outcome: "research-incomplete",
    });
    expect(responseStatus("tammy-duckworth", dataset)).toBe("documented");
    expect(
      dataset.reviews.find(
        (review) => review.personId === "tammy-duckworth" && review.xAudit,
      )!.xAudit!.outcome,
    ).toBe("timeline-blocked");
  });
});
