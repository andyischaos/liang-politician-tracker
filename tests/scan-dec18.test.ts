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
    expect(occurrence.personIds).toEqual(
      expect.arrayContaining(records.map((event) => event.personId)),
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

  describe("named funeral expansion and former-office eligibility", () => {
    const expansion = researchBatch(
      "public-rescan-2026-12-18-funeral-expansion-v2-v3",
    );

    it("adds former/candidate political roles without treating interviews or a written recap as podium speeches", () => {
      const former = dataset.people.find(
        (person) => person.id === "rachel-storch",
      )!;
      const candidate = dataset.people.find(
        (person) => person.id === "curtis-sliwa",
      )!;
      expect(former.offices[0]).toMatchObject({
        title: "Missouri State Representative · District 64",
        status: "former",
        region: "MO",
      });
      expect(candidate.offices[0]).toMatchObject({
        status: "past-candidate",
        campaignYear: 2025,
        region: "NY",
      });
      for (const person of [former, candidate]) {
        expect(person.showAsianTag).toBeUndefined();
        expect(person.identity.category).toBe("unverified");
        expect(
          dataset.indexEvidence!.contentReviews.some(
            (review) => review.eventId === `${person.id}-dec18-liang-funeral`,
          ),
        ).toBe(false);
      }
      const gonzalez = dataset.events.find(
        (event) => event.id === "eric-gonzalez-dec18-liang-funeral",
      )!;
      expect(gonzalez.publicStatement).toBe(true);
      expect(gonzalez.occurredAt).toBeUndefined();
      expect(gonzalez.dateNote).toContain("04:31:47.551 UTC");
      expect(gonzalez.summary).toContain("written recap");
      expect(gonzalez.summary).toContain("do not establish");
      expect(
        dataset.events.filter((event) => event.id === gonzalez.id),
      ).toHaveLength(1);
      expect(
        dataset.events.find(
          (event) => event.id === "steve-chan-dec18-liang-funeral",
        )!.sourceIds,
      ).toContain("dec18-voa-completed-funeral-and-chao-tribute");
      expect(
        dataset.events.find(
          (event) => event.id === "chan-dec16-s9938a-formal-amendment",
        )!.date,
      ).toBe("2026-12-16");
    });

    it("retains one fourteen-person occurrence and reported spelling caveats without inferring speech from attendance", () => {
      const all = dataset.events.filter(
        (event) => event.sharedEvidenceId === "brooklyn-dec18-liang-funeral",
      );
      expect(all).toHaveLength(14);
      expect(expansion.eventIds).toHaveLength(9);
      expect(new Set(all.map((event) => event.personId)).size).toBe(14);
      const levine = all.find((event) => event.personId === "mark-levine")!;
      expect(levine.summary).toContain("spells his surname Levin");
      expect(levine.summary).toContain("official current NYC comptroller");
      for (const id of ["mark-levine", "john-liu", "grace-meng"]) {
        const attendance = all.find((event) => event.personId === id)!;
        expect(attendance.publicStatement).toBe(false);
        expect(attendance.actions).not.toContain("rally");
        expect(attendance.sourceIds).toContain(
          "dec18-aljazeera-completed-funeral",
        );
        expect(attendance.occurredAt).toBeUndefined();
      }
      expect(
        dataset.events.filter(
          (event) => event.id === "letitia-james-dec18-liang-funeral",
        ),
      ).toHaveLength(1);
      expect(
        dataset.sources.filter(
          (source) =>
            source.url ===
            "https://nymag.com/intelligencer/article/funeral-for-jacky-liang-doubles-as-call-to-action.html",
        ),
      ).toHaveLength(1);
    });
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
