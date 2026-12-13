import { describe, expect, it } from "vitest";
import historicalHolds from "../data/research-ny-holds.json";
import { dataset } from "../src/lib/dataset";
import { integrityErrors } from "../src/lib/integrity";
import { eventsThroughBatch } from "./research-fixtures";
import {
  earliestDocumentedResponse,
  responseCardStatus,
  responseTiming,
} from "../src/lib/response-summary";
import {
  emptyFilters,
  eventsFor,
  filterPeople,
  responseStatus,
  statementCounts,
} from "../src/lib/tracker";

const final = dataset.meta.researchBatches!.find(
  (batch) => batch.id === "public-rescan-2026-12-10-final",
)!;
const fourth = dataset.meta.researchBatches!.find(
  (batch) => batch.id === "public-rescan-2026-12-10-checkpoint-4",
)!;
const event = (id: string) => dataset.events.find((event) => event.id === id)!;

describe("final coherent December 10 rescan", () => {
  it("distinguishes all 87 initial-roster attempts from 18 source-led additions without inventing exact clocks or negative findings", () => {
    expect(integrityErrors(dataset)).toEqual([]);
    expect(final.stage).toBe("completed-bounded-review");
    expect(final.cutoff).toBe("2026-12-11T05:39:19.376373+00:00");
    expect(final.eventIds).toEqual([]);
    const reviews = dataset.reviews.filter((review) =>
      final.reviewIds!.includes(review.id),
    );
    const full = reviews.filter((review) =>
      review.id.startsWith("scan-dec10-full-"),
    );
    const positive = reviews.filter((review) =>
      review.id.startsWith("scan-dec10-positive-"),
    );
    expect(full).toHaveLength(87);
    expect(positive).toHaveLength(18);
    expect(new Set(reviews.map((review) => review.personId))).toEqual(
      new Set(final.responsePersonIds),
    );
    expect(
      full.filter((review) => review.outcome === "response-found"),
    ).toHaveLength(34);
    expect(
      full.filter((review) => review.outcome === "research-incomplete"),
    ).toHaveLength(53);
    expect(
      positive.every((review) => review.outcome === "response-found"),
    ).toBe(true);
    for (const review of reviews) {
      expect(review.checkedOn).toBe("2026-12-11");
      expect(review.checkedAt).toBeUndefined();
      expect(review.humanReviewed).toBe(false);
      expect(review.outcome).not.toBe("no-response-found");
      expect(review.accessGaps!.length).toBeGreaterThan(0);
    }
    expect(final.note).toContain("414 actual public machine requests");
    expect(final.note).toContain("twelve roles in nine states");
    expect(final.note).toContain("not proof of silence or a national census");
  });

  it("releases the canonical held identities and reactions without rewriting historical evidence or seating incoming officials early", () => {
    expect(historicalHolds.resolutions).toHaveLength(2);
    expect(historicalHolds.originalStatus).not.toBe(historicalHolds.status);
    for (const resolution of historicalHolds.resolutions) {
      const person = dataset.people.find(
        (person) => person.id === resolution.personId,
      )!;
      expect(person).toBeDefined();
      expect(
        person.offices.every((office) => office.status === "elected"),
      ).toBe(true);
      expect(person.offices.every((office) => office.start === undefined)).toBe(
        true,
      );
      expect(
        dataset.meta.researchHolds!.some((hold) => hold.id === person.id),
      ).toBe(false);
      for (const id of resolution.admittedHistoricalEventIds)
        expect(dataset.events.filter((event) => event.id === id)).toHaveLength(
          1,
        );
      expect(resolution.priorActiveHold.id).toBe(person.id);
    }
    expect(dataset.people.some((person) => person.id === "joyce-xie")).toBe(
      false,
    );
    expect(event("mccreight-dec5-march").sourceIds).toContain(
      "mccreight-x-march-dec5",
    );
    expect(
      dataset.sources.some(
        (source) => source.id === "dec10-mccreight-march-original",
      ),
    ).toBe(false);
    for (const id of fourth.profileIds) {
      const person = dataset.people.find((person) => person.id === id)!;
      expect(person.identity.category).toBe("unverified");
      expect(person.showAsianTag).toBeUndefined();
    }
  });

  it("keeps all named march participants on one occurrence while distinguishing attendance and a later three-coauthor document", () => {
    const rally = dataset.meta.sharedEvidence!.find(
      (group) => group.id === "liang-dec5-brooklyn-march-new-actor-mappings",
    )!;
    const participants = dataset.events.filter(
      (event) => event.sharedEvidenceId === rally.id,
    );
    expect(participants).toHaveLength(26);
    expect(new Set(participants.map((event) => event.personId))).toEqual(
      new Set(rally.personIds),
    );
    expect(event("zhuang-dec5-rally").sharedEvidenceId).toBe(rally.id);
    expect(final.upgradedEventIds).toEqual(["zhuang-dec5-rally"]);
    const rita = participants.find(
      (event) => event.personId === "rita-joseph",
    )!;
    expect(rita.publicStatement).toBe(false);
    expect(responseStatus("rita-joseph", dataset)).toBe("documented");
    expect(
      statementCounts(dataset, { ...emptyFilters, query: "Rita Joseph" }).NY ??
        0,
    ).toBe(0);
    expect(
      filterPeople(
        dataset.people,
        { ...emptyFilters, query: "Rita Joseph" },
        dataset,
      ).map((person) => person.id),
    ).toEqual(["rita-joseph"]);
    const joint = dataset.meta.sharedStatements!.find(
      (group) => group.id === "zhuang-he-xie-dec8-joint-safety-statement",
    )!;
    const coauthors = dataset.events.filter(
      (event) => event.sharedStatementId === joint.id,
    );
    expect(coauthors).toHaveLength(3);
    expect(new Set(coauthors.map((event) => event.personId))).toEqual(
      new Set(joint.signerPersonIds),
    );
    expect(
      coauthors.every(
        (event) => event.occurredAt === "2026-12-08T20:24:50.000Z",
      ),
    ).toBe(true);
  });

  it("moves only newly established earlier SF cards to December 5 and retains December 8 remarks without borrowing an update clock", () => {
    for (const id of ["bilal-mahmood", "chyanne-chen"]) {
      expect(
        eventsFor(id, eventsThroughBatch(fourth.id)).map((event) => event.date),
      ).toEqual(["2026-12-05", "2026-12-08"]);
      const earliest = earliestDocumentedResponse(id, dataset.events)!;
      expect(earliest.occurredAt).toBeUndefined();
      expect(responseTiming(earliest, dataset.meta.deathDate)).toMatchObject({
        date: "2026-12-05",
        calendarDays: 1,
        band: "middle",
      });
    }
    const source = dataset.sources.find(
      (source) => source.id === "dec10-sf-dec5-vigil-specific-report",
    )!;
    expect(source.publishedOn).toBeUndefined();
    expect(source.note).toContain(
      "Original first-publication time remains unknown",
    );
    const wiener = dataset.people.find(
      (person) => person.id === "scott-wiener",
    )!;
    expect(
      wiener.offices.find((office) => office.level === "state"),
    ).toMatchObject({
      status: "current",
      region: "CA",
      title: "California State Senator · District 11",
    });
    expect(
      wiener.offices.find((office) => office.level === "federal"),
    ).toMatchObject({
      status: "elected",
      region: "CA",
    });
  });

  it("retains the withdrawn Wu office-plan history and Flynn's record without claiming speech or increasing the speaker map", () => {
    const wu = dataset.meta.responseCorrections!.find(
      (correction) =>
        correction.event.id === "michelle-wu-dec10-boston-remembrance-plan",
    )!.event;
    expect(wu).toMatchObject({
      kind: "commitment",
      date: "2026-12-10",
      evidence: "reported",
      publicStatement: false,
    });
    expect(wu.summary).toContain("organizer-reported future role");
    expect(wu.summary).toContain("not direct government confirmation");
    expect(wu.occurredAt).toBeUndefined();
    expect(dataset.events.some((event) => event.id === wu.id)).toBe(false);
    expect(
      eventsFor("michelle-wu", dataset.events).map((event) => event.date),
    ).toEqual(["2026-12-12"]);
    expect(responseCardStatus("michelle-wu", dataset).responded).toBe(true);
    expect(
      statementCounts(dataset, { ...emptyFilters, query: "Michelle Wu" }).MA ??
        0,
    ).toBe(1);
    const group = dataset.meta.sharedEvidence!.find(
      (group) => group.id === wu.sharedEvidenceId,
    )!;
    expect(group).toMatchObject({ kind: "document", date: "2026-12-10" });
    expect(group.personIds).toEqual(["michelle-wu", "ed-flynn"]);
    expect(
      event("ed-flynn-dec10-boston-remembrance-plan").publicStatement,
    ).toBe(false);
  });

  it("resolves Wong's original undated record in place without losing reporting or moving his earlier card", () => {
    const id = "wong-reported-enforcement-statement-date-unresolved";
    expect(dataset.events.filter((event) => event.id === id)).toHaveLength(1);
    const wong = event(id);
    expect(wong).toMatchObject({
      date: "2026-12-04",
      dateBasis: "source-date",
      evidence: "primary",
    });
    expect(wong.occurredAt).toBeUndefined();
    expect(wong.sourceIds).toContain("dec10-wong-dec4-primary-release");
    expect(
      wong.sourceIds.some(
        (id) =>
          dataset.sources.find((source) => source.id === id)!.type ===
          "reporting",
      ),
    ).toBe(true);
    expect(fourth.eventIds).not.toContain(id);
    expect(fourth.upgradedEventIds).toContain(id);
    expect(earliestDocumentedResponse("phil-wong", dataset.events)!.date).toBe(
      "2026-12-03",
    );
  });

  it("separates Trump's completed signing from reported remarks and unimplemented model-legislation directions", () => {
    const order = event("trump-dec10-fbi-remarks-crime-compact");
    expect(order).toMatchObject({
      date: "2026-12-10",
      kind: "action",
      evidence: "reported",
    });
    expect(order.occurredAt).toBeUndefined();
    expect(order.sourceIds).toEqual(
      expect.arrayContaining([
        "dec10-trump-fbi-case-report",
        "dec10-trump-signed-crime-compact",
      ]),
    );
    expect(order.summary).toContain("model state legislation within 45 days");
    expect(order.summary).toContain(
      "New York enactment, a Liang case opening and completed implementation are not established",
    );
    expect(
      earliestDocumentedResponse("donald-trump", dataset.events)!.date,
    ).toBe("2026-12-06");
  });
});
