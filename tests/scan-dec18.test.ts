import { describe, expect, it } from "vitest";
import { dataset } from "../src/lib/dataset";
import { calculateLiangIndex } from "../src/lib/liang-index";
import { earliestDocumentedResponse } from "../src/lib/response-summary";
import { emptyFilters, eventsFor, filterPeople } from "../src/lib/tracker";
import { researchBatch } from "./research-fixtures";

const batch = researchBatch("public-rescan-2026-12-18-funeral-checkpoint-1");
const records = batch.eventIds.map((id) =>
  dataset.events.find((event) => event.id === id)!,
);

describe("December 18 public funeral evidence", () => {
  it("uses one memorial occurrence and individually distinguishes the four speakers from named attendance", () => {
    const occurrence = dataset.meta.sharedEvidence!.find(
      (record) => record.id === "brooklyn-dec18-liang-funeral",
    )!;
    expect(records).toHaveLength(5);
    expect(records.filter((event) => event.publicStatement)).toHaveLength(4);
    expect(new Set(records.map((event) => event.personId))).toEqual(
      new Set(occurrence.personIds),
    );
    for (const event of records) {
      expect(event.sharedEvidenceId).toBe(occurrence.id);
      expect(event.date).toBe("2026-12-18");
      expect(event.dateBasis).toBe("new-york");
      expect(event.occurredAt).toBeUndefined();
      expect(event.actions).toContain("other");
      expect(event.actions).not.toContain("rally");
      expect(event.sourceIds).toContain(occurrence.sourceId);
      expect(event.evidence).toBe("reported");
    }
    const menin = records.find((event) => event.personId === "julie-menin")!;
    expect(menin.publicStatement).toBe(false);
    expect(menin.sourceIds).toContain("dec18-vinnews-completed-funeral");
    const governor = records.find(
      (event) => event.personId === "kathy-hochul",
    )!;
    expect(governor.actions).not.toContain("family-assistance");
    expect(governor.actions).not.toContain("policy");
    expect(governor.summary).toContain("pledged");
  });

  it("credits attributed request language without moving earlier dates or filling unknown speech content", () => {
    const james = calculateLiangIndex(
      "letitia-james",
      dataset,
      dataset.indexEvidence!.rules!,
    );
    expect(james).toMatchObject({
      score: 5,
      dimensions: {
        speed: { eventId: "james-dec2-bluesky-statement", points: 4 },
        content: { points: 1 },
        comparison: { deduction: 0 },
      },
    });
    expect(
      dataset.indexEvidence!.contentReviews.find(
        (review) => review.eventId === "letitia-james-dec18-liang-funeral",
      )!.sourceIds,
    ).toEqual(["dec18-intelligencer-funeral-james-justice"]);
    expect(
      dataset.indexEvidence!.contentReviews.find(
        (review) => review.eventId === "mamdani-dec18-liang-funeral",
      )!.rationale,
    ).toContain("paraphrases");
    expect(
      dataset.indexEvidence!.contentReviews.some(
        (review) => review.eventId === "william-tong-dec18-liang-funeral",
      ),
    ).toBe(false);
    expect(
      dataset.indexEvidence!.contentReviews.find(
        (review) => review.eventId === "julie-menin-dec18-liang-funeral",
      )!.supportsJusticeOrAccountability,
    ).toBe(false);
    expect(
      earliestDocumentedResponse("zohran-kwame-mamdani", dataset.events)?.id,
    ).toBe("mamdani-dec2-statement");
    expect(
      dataset.events.filter(
        (event) => event.id === "mamdani-dec14-separate-press-qa",
      ),
    ).toHaveLength(1);
    expect(
      dataset.events.find(
        (event) => event.id === "mamdani-dec14-separate-press-qa",
      )!.summary,
    ).toContain("not completed funeral attendance");
  });

  it("keeps former officials searchable and preserves Clinton's already-recorded statement without reimporting it", () => {
    expect(
      filterPeople(
        dataset.people,
        { ...emptyFilters, query: "Hillary", officeStatus: "former" },
        dataset,
      ).map((person) => person.id),
    ).toEqual(["hillary-clinton"]);
    expect(eventsFor("hillary-clinton", dataset.events)).toHaveLength(1);
    expect(batch.profileIds).toEqual([]);
    expect(batch.responsePersonIds).not.toContain("hillary-clinton");
    expect(dataset.meta.researchAsOf).toBe("2026-12-07");
    for (const id of batch.reviewIds!) {
      const review = dataset.reviews.find((record) => record.id === id)!;
      expect(review.outcome).toBe("response-found");
      expect(review.humanReviewed).toBe(false);
      expect(review.scope).toContain("not a complete attendee roll");
    }
    expect(dataset.events.some((event) => event.personId === "ted-lieu")).toBe(
      false,
    );
    expect(
      dataset.indexEvidence!.comparison!.responses.find(
        (record) =>
          record.id ===
          "mary-sheffield-milwaukee-statement-documented-by-dec13",
      ),
    ).toMatchObject({ date: null, documentedBy: "2026-12-13" });
  });
});
