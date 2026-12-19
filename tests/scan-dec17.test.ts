import { describe, expect, it } from "vitest";
import { dataset } from "../src/lib/dataset";
import { integrityErrors } from "../src/lib/integrity";
import { calculateLiangIndex } from "../src/lib/liang-index";
import { earliestDocumentedResponse } from "../src/lib/response-summary";
import { emptyFilters, statementCounts } from "../src/lib/tracker";
import { researchBatch } from "./research-fixtures";

const batch = researchBatch("public-rescan-2026-12-17-checkpoint-1");
const event = (id: string) =>
  dataset.events.find((record) => record.id === id)!;
const index = (id: string) =>
  calculateLiangIndex(id, dataset, dataset.indexEvidence!.rules!);

describe("December 17 selected-source refresh", () => {
  describe("San Francisco formal sponsorship and adoption", () => {
    const legislation = researchBatch(
      "public-rescan-2026-12-17-sf-legislation",
    );

    it("attributes one bundled adoption to eleven actual voters without inventing speeches or a request bonus", () => {
      const adoption = dataset.meta.sharedEvidence!.find(
        (record) => record.id === "sf-dec15-liang-resolution-adoption",
      )!;
      const votes = dataset.events.filter(
        (record) => record.sharedEvidenceId === adoption.id,
      );
      expect(votes).toHaveLength(11);
      expect(new Set(votes.map((record) => record.personId))).toEqual(
        new Set(adoption.personIds),
      );
      for (const vote of votes) {
        expect(vote).toMatchObject({
          date: "2026-12-15",
          publicStatement: false,
          evidence: "primary",
        });
        expect(vote.occurredAt).toBeUndefined();
        expect(vote.sourceIds).toContain(adoption.sourceId);
        expect(
          dataset.indexEvidence!.contentReviews.find(
            (review) => review.eventId === vote.id,
          )!.supportsJusticeOrAccountability,
        ).toBe(false);
      }
      expect(index("connie-chan")).toMatchObject({
        score: 2,
        dimensions: { content: { points: 0 } },
      });
      expect(
        statementCounts(dataset, { ...emptyFilters, query: "Connie Chan" }),
      ).toEqual({});
      expect(legislation.note).toContain(
        "Board adoption does not prove later mayoral approval",
      );
    });

    it("credits named sponsorship while retaining the earlier introduction and later attendance as distinct evidence", () => {
      const document = dataset.meta.sharedStatements!.find(
        (record) => record.id === "sf-dec8-liang-resolution-261368",
      )!;
      const sponsors = dataset.events.filter(
        (record) => record.sharedStatementId === document.id,
      );
      expect(sponsors).toHaveLength(8);
      expect(new Set(sponsors.map((record) => record.personId))).toEqual(
        new Set(document.signerPersonIds),
      );
      expect(legislation.eventIds).not.toContain(
        "alan-wong-dec8-sf-liang-remarks",
      );
      expect(legislation.upgradedEventIds).toEqual([
        "alan-wong-dec8-sf-liang-remarks",
      ]);
      const wong = event("alan-wong-dec8-sf-liang-remarks");
      expect(wong.sharedEvidenceId).toBe("sf-dec8-liang-memorial-business");
      expect(wong.sharedStatementId).toBe(document.id);
      expect(wong.publicStatement).toBe(true);
      expect(wong.sourceIds).toContain("dec10-sf-dec8-official-captions");
      expect(
        earliestDocumentedResponse("rafael-mandelman", dataset.events)?.id,
      ).toBe("rafael-mandelman-dec8-liang-resolution-cosponsorship");
      expect(event("rafael-mandelman-dec12-reported-sf-remembrance").date).toBe(
        "2026-12-12",
      );
      expect(index("rafael-mandelman")).toMatchObject({
        score: 3,
        dimensions: { content: { points: 1 } },
      });
      expect(index("matt-dorsey")).toMatchObject({
        score: 3,
        dimensions: { content: { points: 1 } },
      });
      expect(
        statementCounts(dataset, { ...emptyFilters, query: "Matt Dorsey" }),
      ).toEqual({});
      for (const id of legislation.profileIds) {
        const person = dataset.people.find((record) => record.id === id)!;
        expect(person.identity.category).toBe("unverified");
        expect(person.showAsianTag).toBeUndefined();
        expect(person.offices[0].status).toBe("current");
        expect(person.offices[0].sourceIds).toContain(
          "dec17-sf-current-board-roster",
        );
      }
    });

    it("allows a sourced same-day occurrence and shared document but rejects conflicting double attribution", () => {
      expect(integrityErrors(dataset)).toEqual([]);
      const wong = event("alan-wong-dec8-sf-liang-remarks");
      const wrongKind = {
        ...dataset,
        meta: {
          ...dataset.meta,
          sharedEvidence: dataset.meta.sharedEvidence!.map((record) =>
            record.id === wong.sharedEvidenceId
              ? { ...record, kind: "document" as const }
              : record,
          ),
        },
      };
      expect(integrityErrors(wrongKind)).toContain(
        `${wong.id}: invalid shared-evidence attribution`,
      );
      const wrongDate = {
        ...dataset,
        meta: {
          ...dataset.meta,
          sharedStatements: dataset.meta.sharedStatements!.map((record) =>
            record.id === wong.sharedStatementId
              ? { ...record, date: "2026-12-09" }
              : record,
          ),
        },
      };
      expect(integrityErrors(wrongDate)).toContain(
        `${wong.id}: invalid shared-evidence attribution`,
      );
    });
  });
  it("adds a later justice request without replacing Mamdani's earlier date or penalizing blue", () => {
    const interview = event("mamdani-dec13-meet-the-press-liang");
    expect(interview).toMatchObject({
      date: "2026-12-13",
      kind: "statement",
      evidence: "reported",
      publicStatement: true,
    });
    expect(interview.occurredAt).toBeUndefined();
    expect(interview.dateNote).toContain("12:01 PM EST publication time");
    expect(
      earliestDocumentedResponse("zohran-kwame-mamdani", dataset.events)?.id,
    ).toBe("mamdani-dec2-statement");
    expect(index("zohran-kwame-mamdani")).toMatchObject({
      score: 5,
      dimensions: {
        speed: { points: 4, band: "early" },
        content: { points: 1, supportsJusticeOrAccountability: true },
        comparison: { established: true, deduction: 0 },
      },
    });
    expect(index("zohran-kwame-mamdani").dimensions.content.eventIds).toContain(
      interview.id,
    );
  });

  it("keeps the personal Milwaukee response separate and deducts once for a yellow Liang record", () => {
    const comparison = dataset.indexEvidence!.comparison!.responses.find(
      (record) => record.id === "trump-dec12-reported-milwaukee-remarks",
    )!;
    expect(comparison).toMatchObject({
      personId: "donald-trump",
      date: "2026-12-12",
      windowVerified: true,
      evidence: "reported",
    });
    expect(comparison.occurredAt).toBeUndefined();
    expect(dataset.events.some((record) => record.id === comparison.id)).toBe(
      false,
    );
    expect(batch.responsePersonIds).not.toContain("donald-trump");
    expect(index("donald-trump")).toMatchObject({
      score: 3,
      dimensions: {
        speed: { points: 3, band: "middle" },
        content: { points: 1 },
        comparison: { established: true, deduction: 1 },
      },
    });
    expect(index("karen-bass")).toMatchObject({
      score: 1,
      provisional: true,
    });
  });

  it("enriches existing SF appearances without creating another rally or dating an unrelated quotation", () => {
    const lurie = event("daniel-lurie-dec12-sf-chinatown-remembrance");
    const jenkins = event("brooke-jenkins-dec12-sf-remembrance");
    expect(lurie.sharedEvidenceId).toBe("sf-dec12-ccba-liang-remembrance");
    expect(jenkins.sharedEvidenceId).toBe("sf-dec12-cityhall-waterfront-march");
    for (const record of [lurie, jenkins]) {
      expect(
        dataset.events.filter((item) => item.id === record.id),
      ).toHaveLength(1);
      expect(record.publicStatement).toBe(true);
      expect(record.occurredAt).toBeUndefined();
      expect(record.sourceIds).toContain(
        "dec17-voice-sf-dec12-named-participation",
      );
    }
    expect(lurie.sourceIds).toContain("dec12-sf-ccba-named-report");
    expect(jenkins.sourceIds).toContain("dec12-missionlocal-sf-rally");
    expect(event("daniel-lurie-undated-reported-solidarity").date).toBeNull();
    expect(index("brooke-jenkins")).toMatchObject({
      score: 3,
      dimensions: { content: { points: 1 } },
    });
    expect(index("daniel-lurie").dimensions.content.points).toBe(0);
    for (const id of ["catherine-stefani", "rafael-mandelman"]) {
      const attendance = dataset.events.find(
        (record) => record.personId === id,
      )!;
      expect(attendance.publicStatement).toBe(false);
      expect(attendance.sourceIds).toEqual([
        "dec17-voice-sf-dec12-named-participation",
        "dec12-sf-la-specific-report",
      ]);
      expect(
        statementCounts(dataset, {
          ...emptyFilters,
          query: id.split("-")[1],
        }),
      ).toEqual({});
    }
  });

  it("uses the official statement date and current offices without inferring ancestry or fresh whole-roster coverage", () => {
    expect(event("stavisky-dec15-original-liang-statement")).toMatchObject({
      date: "2026-12-15",
      dateBasis: "source-date",
      evidence: "primary",
    });
    expect(index("toby-ann-stavisky")).toMatchObject({
      score: 3,
      dimensions: { content: { points: 1 } },
    });
    for (const id of batch.profileIds) {
      const person = dataset.people.find((record) => record.id === id)!;
      expect(person.identity.category).toBe("unverified");
      expect(person.showAsianTag).toBeUndefined();
      expect(person.offices[0]).toMatchObject({
        status: "current",
        asOf: "2026-12-18",
      });
      expect(person.offices[0].start).toBeUndefined();
    }
    expect(batch.responsePersonIds).toHaveLength(6);
    expect(batch.stage).toBe("partial-checkpoint");
    for (const id of batch.reviewIds!) {
      const review = dataset.reviews.find((record) => record.id === id)!;
      expect(review.outcome).toBe("response-found");
      expect(review.checkedOn).toBe("2026-12-18");
      expect(review.humanReviewed).toBe(false);
      expect(review.scope).toContain("not a complete incident-period");
      expect(review.xAudit).toBeUndefined();
    }
    expect(dataset.meta.researchAsOf).toBe("2026-12-07");
    expect(
      dataset.meta.researchHoldResolutions!.filter(
        (resolution) => resolution.resolvedOn < "2026-12-19",
      ),
    ).toHaveLength(8);
    expect(
      dataset.events.some((record) => record.personId === "ted-lieu"),
    ).toBe(false);
  });
});
