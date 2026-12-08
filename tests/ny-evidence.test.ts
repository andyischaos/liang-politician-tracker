import { describe, expect, it } from "vitest";
import { dataset } from "../src/lib/dataset";
import {
  earliestDocumentedResponse,
  responseTiming,
} from "../src/lib/response-summary";
import { statementCounts, summarize, emptyFilters } from "../src/lib/tracker";

describe("partial New York evidence checkpoint", () => {
  it("integrates stable identifiers without duplicating profiles, sources or the upgraded December 4 entries", () => {
    const batch = dataset.meta.researchBatches!.find(
      (batch) => batch.id === "ny-checkpoint-2026-12-07-1",
    )!;
    expect(batch.stage).toBe("partial-checkpoint");
    for (const id of batch.profileIds)
      expect(dataset.people.filter((person) => person.id === id)).toHaveLength(
        1,
      );
    for (const id of batch.sourceIds)
      expect(dataset.sources.filter((source) => source.id === id)).toHaveLength(
        1,
      );
    for (const id of [...batch.eventIds, ...batch.upgradedEventIds]) {
      const entries = dataset.events.filter((event) => event.id === id);
      expect(entries).toHaveLength(1);
      expect(entries[0].review.humanReviewed).toBe(false);
    }
    for (const id of batch.upgradedEventIds) {
      const event = dataset.events.find((event) => event.id === id)!;
      expect(event.evidence).toBe("primary");
      expect(
        event.sourceIds.filter(
          (sourceId) => sourceId === "brooklyn-da-statement-dec4-primary",
        ),
      ).toHaveLength(1);
      expect(event.sourceIds).toContain("ap-dec5");
    }
  });
  it("moves Menin's earliest documented response to the December 4 primary statement, without replacing attendance", () => {
    const first = earliestDocumentedResponse("julie-menin", dataset.events)!;
    expect(first.id).toBe("menin-dec4-primary-statement");
    expect(first.evidence).toBe("primary");
    expect(responseTiming(first, "2026-12-04").elapsedLabel).toBe(
      "Same day as Dec 4",
    );
    expect(responseTiming(first, "2026-12-04").band).toBe("early");
    expect(
      dataset.events.some((event) => event.id === "menin-dec5-rally"),
    ).toBe(true);
  });
  it("does not backdate the inspected Chan edit or substitute future incumbents", () => {
    const event = earliestDocumentedResponse("stephen-t-chan", dataset.events)!;
    expect(event.date).toBe("2026-12-03");
    expect(event.dateNote).toContain("Do not backdate");
    expect(event.dateNote).toContain("November 26");
    expect(event.occurredAt).toBeUndefined();
    expect(event.actions).not.toContain("family-assistance");
    const person = dataset.people.find(
      (person) => person.id === "stephen-t-chan",
    )!;
    expect(person.identity.category).toBe("unverified");
    expect(person.offices[0].title).toContain("District 17");
    expect(person.offices[0].status).toBe("current");
    expect(
      dataset.people.find((person) => person.id === "john-liu")!.offices[0]
        .title,
    ).toBe("New York State Senator");
  });
  it("keeps a sent request and policy request separate from opened investigations, enacted policy or guilt", () => {
    const letter = dataset.events.find(
      (event) => event.id === "malliotakis-dec7-federal-letter",
    )!;
    expect(letter.kind).toBe("action");
    expect(letter.actions).toEqual(["accountability", "official-action"]);
    expect(letter.summary).toContain("not an opened investigation");
    expect(responseTiming(letter, "2026-12-04").elapsedLabel).toBe(
      "3 days after Dec 4",
    );
    const policy = dataset.events.find(
      (event) => event.id === "gonzalez-dec7-juvenile-law-request",
    )!;
    expect(policy.kind).toBe("statement");
    expect(policy.summary).toContain("not enacted legislation");
    expect(
      dataset.events.find((event) => event.id === "gonzalez-dec4-commitment")!
        .kind,
    ).toBe("commitment");
  });
  it("does not treat attendance or organizing as a spoken statement, and deduplicates each speaker", () => {
    for (const id of ["john-liu", "mark-levine", "william-colton"]) {
      const events = dataset.events.filter((event) => event.personId === id);
      expect(events.length).toBeGreaterThan(0);
      expect(
        events.every(
          (event) => event.kind === "action" && event.publicStatement === false,
        ),
      ).toBe(true);
      expect(
        statementCounts(dataset, {
          ...emptyFilters,
          query: dataset.people.find((person) => person.id === id)!.name,
        }).NY ?? 0,
      ).toBe(0);
    }
    const counts = statementCounts(dataset, emptyFilters);
    expect(counts.NY).toBe(12);
    expect(counts.CA).toBe(1);
    expect(Object.values(counts).reduce((sum, count) => sum + count, 0)).toBe(
      15,
    );
    const totals = summarize(dataset);
    expect(totals.people).toBe(46);
    expect(totals.documented).toBe(18);
    expect(totals.unresearched).toBe(28);
    expect(totals.events).toBe(28);
    expect(dataset.reviews).toEqual([]);
  });
});
