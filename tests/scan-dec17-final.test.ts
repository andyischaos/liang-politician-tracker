import { describe, expect, it } from "vitest";
import { dataset } from "../src/lib/dataset";
import { integrityErrors } from "../src/lib/integrity";
import { calculateLiangIndex } from "../src/lib/liang-index";
import { responseCardStatus } from "../src/lib/response-summary";
import { researchBatch } from "./research-fixtures";

const batch = researchBatch("public-rescan-2026-12-17-final-v7");
const event = (id: string) =>
  dataset.events.find((record) => record.id === id)!;
const score = (id: string) =>
  calculateLiangIndex(id, dataset, dataset.indexEvidence!.rules!);

describe("final bounded December 17 refresh", () => {
  it("preserves historical mayoral authorship through a source-backed office transition", () => {
    const bass = dataset.people.find((person) => person.id === "karen-bass")!;
    const raman = dataset.people.find(
      (person) => person.id === "nithya-raman",
    )!;
    expect(bass.offices[0]).toMatchObject({
      status: "former",
      asOf: "2026-12-17",
    });
    expect(raman.offices[0]).toMatchObject({
      status: "current",
      start: "2026-12-14",
    });
    expect(score(bass.id)).toMatchObject({ score: 1, provisional: true });
    expect(score(raman.id)).toMatchObject({
      status: "no-record",
      score: null,
    });
    expect(
      dataset.indexEvidence!.comparison!.responses.filter(
        (record) => record.personId === raman.id,
      ),
    ).toEqual([]);
    expect(
      dataset.indexEvidence!.comparison!.responses.some(
        (record) => record.personId === bass.id && record.date === "2026-12-11",
      ),
    ).toBe(true);
    expect(integrityErrors(dataset)).toEqual([]);
    const unverifiedRole = {
      ...dataset,
      people: dataset.people.map((person) =>
        person.id === bass.id
          ? {
              ...person,
              offices: person.offices.map((office) => ({
                ...office,
                status: "unverified" as const,
              })),
            }
          : person,
      ),
    };
    expect(integrityErrors(unverifiedRole)).toContain(
      "karen-bass: Index cohort needs current or former-office evidence",
    );
    const outsideScope = {
      ...dataset,
      meta: {
        ...dataset.meta,
        researchBatches: dataset.meta.researchBatches!.map((record) =>
          record.id === batch.id
            ? {
                ...record,
                responsePersonIds: record.responsePersonIds!.filter(
                  (id) => id !== bass.id,
                ),
              }
            : record,
        ),
      },
    };
    expect(integrityErrors(outsideScope)).toContain(
      `${batch.id}: office profile outside its checked scope karen-bass`,
    );
  });

  it("keeps image-read findings distinct from ten genuinely unknown content items", () => {
    const unreviewed = batch.eventIds.filter(
      (id) =>
        !dataset.indexEvidence!.contentReviews.some(
          (review) => review.eventId === id,
        ),
    );
    expect(unreviewed).toHaveLength(10);
    expect(unreviewed).toEqual(
      expect.arrayContaining([
        "analilia-mejia-original-liang-2130391959839633806",
        "jamie-raskin-original-liang-2131750755228934209",
        "andy-kim-dec16-personal-liang-caption",
      ]),
    );
    for (const id of ["analilia-mejia", "jamie-raskin"])
      expect(score(id)).toMatchObject({
        provisional: true,
        dimensions: { content: { points: null, reviewed: false } },
      });
    expect(score("hillary-clinton").dimensions.content).toMatchObject({
      reviewed: true,
      points: 0,
    });
    expect(score("lateefah-simon").dimensions.content).toMatchObject({
      reviewed: true,
      points: 1,
    });
    expect(
      event("hillary-clinton-dec15-liang-statement-image").originalUrl,
    ).toBe("https://www.instagram.com/hillaryclinton/p/Dg-oZT-xFlC/");
  });

  it("separates native publication, team outreach and physical participation clocks", () => {
    expect(responseCardStatus("katie-wilson", dataset).responded).toBe(true);
    expect(
      dataset.events.filter((record) => record.personId === "katie-wilson"),
    ).toHaveLength(1);
    expect(score("katie-wilson")).toMatchObject({
      score: 2,
      dimensions: {
        content: { points: 1 },
        comparison: { deduction: 1 },
      },
    });
    const min = event("dave-min-dec12-irvine-remembrance");
    expect(min.date).toBe("2026-12-12");
    expect(min.dateNote).toContain("December 13 at 19:09:25 UTC");
    expect(min.occurredAt).toBeUndefined();
    expect(min.sharedEvidenceId).toBeUndefined();
    const team = event("andy-kim-dec13-team-vigil-recap");
    expect(team.kind).toBe("statement");
    expect(team.actions).not.toContain("rally");
    expect(team.summary).toContain("not evidence that Kim personally attended");
    for (const person of ["greg-stanton", "nick-lalota"]) {
      const participation = event(
        `${person}-dec8-house-liang-moment-of-silence`,
      );
      expect(participation).toMatchObject({
        date: "2026-12-08",
        publicStatement: false,
        sharedEvidenceId: "house-dec8-liang-moment-of-silence",
      });
      expect(participation.sourceIds).toContain(
        "congress-dec8-clerk-floor-log",
      );
      expect(participation.occurredAt).toBeUndefined();
    }
    expect(event("greg-stanton-house-liang-personal-message").date).toBe(
      "2026-12-08",
    );
    expect(event("nick-lalota-house-liang-personal-message").date).toBe(
      "2026-12-09",
    );
  });

  it("records Senate amendment follow-through without backdating the earlier proposal or claiming passage", () => {
    const earlier = event("chan-undated-jacky-bill-intent");
    const amendment = event("chan-dec16-s9938a-formal-amendment");
    expect(earlier.date).toBeNull();
    expect(amendment).toMatchObject({
      date: "2026-12-16",
      kind: "action",
      publicStatement: false,
    });
    expect(amendment.sourceIds).toEqual([
      "pass2-chan-preexisting-bill-s9938",
      "dec17-chan-amended-s9938a-print",
    ]);
    expect(amendment.summary).toContain("recommittal to Codes");
    expect(amendment.summary).toContain(
      "not passage, enactment or an Assembly",
    );
    expect(
      dataset.sources.filter(
        (source) =>
          source.url ===
          "https://www.nysenate.gov/legislation/bills/2025/S9938",
      ),
    ).toHaveLength(1);
    expect(event("mamdani-dec14-separate-press-qa").summary).toContain(
      "not completed funeral attendance",
    );
  });

  it("adds honest per-subject request views without erasing old source checks or fabricating a full-platform search", () => {
    const fresh = dataset.reviews.filter((review) =>
      review.id.startsWith("dec17-liang-fresh-review-"),
    );
    const paired = dataset.indexEvidence!.comparisonReviews!.filter((review) =>
      review.id.startsWith("dec17-milwaukee-fresh-review-"),
    );
    expect(fresh).toHaveLength(198);
    expect(paired).toHaveLength(198);
    expect(new Set(fresh.map((review) => review.personId))).toEqual(
      new Set(dataset.people.map((person) => person.id)),
    );
    for (const review of [...fresh, ...paired]) {
      expect(review.outcome).not.toBe("no-response-found");
      expect(review.humanReviewed).toBe(false);
      if (review.checkedAt)
        expect(review.checkedOn).toBe(review.checkedAt.slice(0, 10));
    }
    expect(dataset.meta.researchAsOf).toBe("2026-12-07");
    expect(batch.note).toContain("not 172 individual news searches");
    expect(batch.cutoff).toBe("2026-12-18T03:11:01.621581+00:00");
    expect(dataset.indexEvidence!.rules!.id).toBe("liang-index-v2");
    expect(
      Date.parse(dataset.indexEvidence!.rules!.cutoff),
    ).toBeGreaterThanOrEqual(Date.parse(batch.cutoff!));
    expect(
      dataset.events.filter((record) => record.personId === "michelle-wu"),
    ).toHaveLength(1);
    expect(score("michelle-wu")).toMatchObject({
      score: 2,
      dimensions: {
        content: { points: 1 },
        comparison: { deduction: 1 },
      },
    });
    expect(
      dataset.indexEvidence!.comparison!.responses.find(
        (record) =>
          record.id === "michelle-wu-dec12-spoken-milwaukee-reference",
      )!.sourceIds,
    ).toEqual(["dec17-nbcboston-wu-dec12-full-quoted-passage"]);
  });
});
