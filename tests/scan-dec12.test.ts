import { describe, expect, it } from "vitest";
import { dataset } from "../src/lib/dataset";
import { integrityErrors } from "../src/lib/integrity";
import { eventsThroughBatch, researchBatch } from "./research-fixtures";
import { calculateLiangIndex } from "../src/lib/liang-index";
import {
  earliestDocumentedResponse,
  responseCardStatus,
} from "../src/lib/response-summary";
import { emptyFilters, eventsFor, statementCounts } from "../src/lib/tracker";

const batch = dataset.meta.researchBatches!.find(
  (batch) => batch.id === "public-rescan-2026-12-12-checkpoint-1",
)!;
const event = (id: string) => dataset.events.find((event) => event.id === id)!;
const index = (personId: string) =>
  calculateLiangIndex(personId, dataset, dataset.indexEvidence!.rules!);

describe("first source-verified December 12 rally checkpoint", () => {
  it("keeps recovered originals on stable records and applies source-based blue/yellow comparison rules", () => {
    expect(event("gillibrand-undated-liang-prayers")).toMatchObject({
      date: "2026-12-04",
      occurredAt: "2026-12-04T21:22:07.000Z",
      evidence: "primary",
    });
    expect(index("kirsten-gillibrand")).toMatchObject({
      score: 4,
      dimensions: { comparison: { deduction: 0, established: true } },
    });
    expect(event("duckworth-undated-liang-condolences")).toMatchObject({
      date: "2026-12-05",
      occurredAt: "2026-12-05T14:17:42.000Z",
      evidence: "primary",
    });
    expect(index("tammy-duckworth")).toMatchObject({
      score: 2,
      dimensions: {
        speed: { points: 3 },
        content: { points: 0 },
        comparison: { deduction: 1 },
      },
    });
    expect(eventsFor("dan-koh", dataset.events)).toHaveLength(2);
    expect(index("dan-koh")).toMatchObject({
      score: 3,
      dimensions: {
        speed: { eventId: "dan-koh-dec7-authored-liang-thread" },
        content: { points: 1 },
      },
    });
    expect(index("kathy-hochul")).toMatchObject({
      score: 5,
      dimensions: {
        speed: { eventId: "hochul-dec2-original-assault-response" },
        comparison: { deduction: 0, established: true },
      },
    });
    expect(event("schumer-dec4-casework").occurredAt).toBeUndefined();
    expect(event("schumer-dec4-casework").dateNote).toContain("17:27:42.849");
    expect(event("schumer-dec4-casework").dateNote).toContain("17:27:57");
    expect(index("alexandria-ocasio-cortez").score).toBe(1);
  });

  it("includes only the researched comparison cohort without making Milwaukee-only evidence a Liang response", () => {
    expect(dataset.indexEvidence!.rules!.id).toBe("liang-index-v2");
    expect(dataset.indexEvidence!.cohort).toHaveLength(25);
    const checkpointDate = researchBatch(
      "public-rescan-2026-12-13-paired-v6",
    ).researchedOn;
    const checkpointResponses =
      dataset.indexEvidence!.comparison!.responses.filter(
        (record) => record.review.checkedOn <= checkpointDate,
      );
    expect(checkpointResponses).toHaveLength(56);
    expect(
      new Set(checkpointResponses.map((record) => record.personId)).size,
    ).toBe(50);
    expect(responseCardStatus("karen-bass", dataset).responded).toBe(false);
    expect(index("karen-bass")).toMatchObject({
      score: 1,
      provisional: true,
    });
    expect(eventsFor("karen-bass", dataset.events)).toEqual([]);
    expect(
      statementCounts(dataset, { ...emptyFilters, query: "Karen Bass" }),
    ).toEqual({});
    expect(index("brandon-scott")).toMatchObject({
      status: "no-record",
      score: null,
    });
    expect(
      dataset.events.some((record) => record.personId === "ted-lieu"),
    ).toBe(false);
    expect(dataset.indexEvidence!.publishedResponseRefs).toEqual([
      expect.objectContaining({
        personId: "ted-lieu",
        id: "f943d540-2526-4553-8943-2374d98e4943",
      }),
    ]);
  });

  it("adds six distinct dated records and three current-office profiles without rescoping the earlier research or assigning markers", () => {
    expect(integrityErrors(dataset)).toEqual([]);
    expect(batch.stage).toBe("partial-checkpoint");
    expect(batch.eventIds).toHaveLength(6);
    expect(batch.profileIds).toEqual([
      "ed-markey",
      "elizabeth-warren",
      "john-whitmire",
    ]);
    expect(batch.reviewIds).toHaveLength(6);
    expect(batch.researchedOn).toBe("2026-12-13");
    expect(dataset.meta.researchAsOf).toBe("2026-12-07");
    for (const id of batch.eventIds) {
      expect(dataset.events.filter((event) => event.id === id)).toHaveLength(1);
      expect(event(id).date).toBe("2026-12-12");
      expect(event(id).occurredAt).toBeUndefined();
      expect(event(id).review.humanReviewed).toBe(false);
    }
    for (const id of batch.profileIds) {
      const person = dataset.people.find((person) => person.id === id)!;
      expect(person.identity.category).toBe("unverified");
      expect(person.showAsianTag).toBeUndefined();
      expect(person.offices[0].status).toBe("current");
    }
    expect(
      dataset.sources.some(
        (source) => source.id === "dec12-current-senate-directory",
      ),
    ).toBe(false);
    expect(
      dataset.people.find((person) => person.id === "ed-markey")!.offices[0]
        .sourceIds,
    ).toEqual(["senate-2026"]);
  });

  describe("Boston incoming-official election resolution", () => {
    it("uses general-election evidence for three elected-not-seated participants without inventing remarks or another vigil", () => {
      const incoming = researchBatch(
        "public-rescan-2026-12-12-boston-incoming-v5",
      );
      expect(incoming.profileIds).toEqual([
        "dan-koh",
        "leila-migliorelli",
        "ravi-simon",
      ]);
      const group = dataset.meta.sharedEvidence!.find(
        (record) => record.id === "boston-dec12-liang-vigil",
      )!;
      expect(group.personIds).toHaveLength(21);
      for (const id of incoming.profileIds) {
        const person = dataset.people.find((person) => person.id === id)!;
        const entries = eventsFor(id, dataset.events).filter((event) =>
          incoming.eventIds.includes(event.id),
        );
        const attendanceOnly = { ...dataset, events: entries };
        expect(person.offices[0]).toMatchObject({
          status: "elected",
          region: "MA",
        });
        expect(person.offices[0].start).toBeUndefined();
        expect(
          person.offices[0].sourceIds.some((sourceId) =>
            dataset.sources
              .find((source) => source.id === sourceId)
              ?.url.startsWith(
                "https://electionstats.state.ma.us/candidates/view/",
              ),
          ),
        ).toBe(true);
        expect(entries).toHaveLength(1);
        expect(entries[0]).toMatchObject({
          sharedEvidenceId: group.id,
          date: "2026-12-12",
          kind: "action",
          publicStatement: false,
          evidence: "reported",
        });
        expect(entries[0].occurredAt).toBeUndefined();
        expect(
          group.personIds.filter((personId) => personId === id),
        ).toHaveLength(1);
        expect(responseCardStatus(id, dataset).responded).toBe(true);
        expect(
          calculateLiangIndex(
            id,
            attendanceOnly,
            dataset.indexEvidence!.rules!,
          ),
        ).toMatchObject({
          score: 2,
          provisional: true,
          dimensions: {
            content: { points: 0 },
            comparison: { deduction: 0, established: false },
          },
        });
        expect(
          statementCounts(attendanceOnly, {
            ...emptyFilters,
            query: person.name,
          }),
        ).toEqual({});
        expect(person.showAsianTag).toBeUndefined();
        const resolution = dataset.meta.researchHoldResolutions!.find(
          (record) => record.hold.id === id,
        )!;
        expect(resolution.hold.sourceIds).toEqual([
          "dec12-necaa-boston-actual-vigil",
        ]);
        expect(resolution.hold.eventIds).toEqual([entries[0].id]);
        expect(resolution.hold.reason).toContain("completed NECAA report");
        expect(dataset.meta.researchHolds!.some((hold) => hold.id === id)).toBe(
          false,
        );
        expect(
          researchBatch("public-rescan-2026-12-12-remaining-v3-v4")
            .heldProfileIds,
        ).toContain(id);
      }
      expect(
        dataset.people.find((person) => person.id === "leila-migliorelli")!
          .offices[0].title,
      ).toContain("32nd Middlesex");
      expect(
        dataset.people.find((person) => person.id === "ravi-simon")!.offices[0]
          .title,
      ).toContain("13th Middlesex");
      expect(
        dataset.people.find((person) => person.id === "dan-koh")!.offices[0]
          .title,
      ).toContain("MA-06");
      expect(index("alexandria-ocasio-cortez").score).toBe(1);
    });

    it("rejects a duplicated resolution or a resolution missing its own active response", () => {
      const resolutions = dataset.meta.researchHoldResolutions!;
      const first = resolutions[0];
      expect(
        integrityErrors({
          ...dataset,
          meta: {
            ...dataset.meta,
            researchHoldResolutions: [...resolutions, first],
          },
        }),
      ).toContain(`Duplicate research hold resolution ID: ${first.hold.id}`);
      expect(
        integrityErrors({
          ...dataset,
          events: dataset.events.filter(
            (event) => !first.hold.eventIds.includes(event.id),
          ),
        }),
      ).toContain(
        `${first.hold.id}: resolved hold needs its own active response`,
      );
    });
  });

  it("restores Wu only through new personal remarks while preserving the withdrawn office-only record and one shared Boston occurrence", () => {
    const old = dataset.meta.responseCorrections!.find(
      (correction) => correction.event.personId === "michelle-wu",
    )!;
    expect(dataset.events.some((event) => event.id === old.event.id)).toBe(
      false,
    );
    const personal = event("michelle-wu-dec12-boston-liang-vigil");
    expect(personal).toMatchObject({
      kind: "action",
      publicStatement: true,
      evidence: "reported",
    });
    expect(personal.sourceIds).toEqual(
      expect.arrayContaining([
        "dec12-necaa-boston-actual-vigil",
        "dec12-aljazeera-nationwide-vigils",
      ]),
    );
    expect(responseCardStatus("michelle-wu", dataset).responded).toBe(true);
    expect(
      earliestDocumentedResponse("michelle-wu", dataset.events)!.date,
    ).toBe("2026-12-12");
    expect(index("michelle-wu")).toMatchObject({
      score: 2,
      provisional: false,
      dimensions: {
        content: { points: 1 },
        comparison: { deduction: 1 },
      },
    });
    const group = dataset.meta.sharedEvidence!.find(
      (group) => group.id === "boston-dec12-liang-vigil",
    )!;
    expect(group.personIds).toEqual(
      expect.arrayContaining(["michelle-wu", "katherine-clark", "ed-flynn"]),
    );
    expect(
      eventsThroughBatch(batch.id).filter(
        (event) => event.sharedEvidenceId === group.id,
      ),
    ).toHaveLength(3);
    expect(event("ed-flynn-dec12-boston-liang-vigil").publicStatement).toBe(
      false,
    );
  });

  it("uses later explicit requests for one content point without moving Clark's or Flynn's older response dates", () => {
    expect(
      earliestDocumentedResponse("katherine-clark", dataset.events)!.date,
    ).toBe("2026-12-07");
    expect(earliestDocumentedResponse("ed-flynn", dataset.events)!.date).toBe(
      "2026-12-05",
    );
    expect(index("katherine-clark")).toMatchObject({
      score: 2,
      dimensions: {
        speed: { points: 2 },
        content: { points: 1 },
        comparison: { deduction: 1 },
      },
    });
    expect(index("ed-flynn")).toMatchObject({
      score: 4,
      dimensions: { speed: { points: 3 }, content: { points: 1 } },
    });
    expect(
      statementCounts(dataset, { ...emptyFilters, query: "Ed Flynn" }).MA,
    ).toBe(1);
    expect(
      statementCounts(dataset, { ...emptyFilters, query: "Michelle Wu" }).MA,
    ).toBe(1);
    expect(eventsFor("katherine-clark", dataset.events)).toHaveLength(2);
  });

  it("keeps one Warren document in separate incident datasets and derives a single whole-window deduction without an attack clock", () => {
    const message = event("elizabeth-warren-dec12-liang-written-statement");
    expect(message.evidence).toBe("reported");
    expect(eventsFor("elizabeth-warren", dataset.events)).toHaveLength(1);
    const comparison = dataset.indexEvidence!.comparison!;
    expect(comparison.incident).not.toHaveProperty("occurredAt");
    expect(comparison.incident.date).toBe("2026-12-11");
    expect(
      comparison.responses.filter((response) =>
        ["katherine-clark", "elizabeth-warren"].includes(response.personId),
      ),
    ).toHaveLength(2);
    const warren = comparison.responses.find(
      (response) => response.personId === "elizabeth-warren",
    )!;
    expect(warren.sourceIds).toEqual(message.sourceIds);
    expect(warren.windowVerified).toBe(true);
    expect(warren.occurredAt).toBeUndefined();
    expect(dataset.events.some((event) => event.id === warren.id)).toBe(false);
    expect(index("elizabeth-warren")).toMatchObject({
      score: 2,
      dimensions: {
        speed: { points: 2 },
        content: { points: 1 },
        comparison: { deduction: 1 },
      },
    });
    expect(batch.profileIds).not.toContain("tammy-baldwin");
  });

  it("retains first-checkpoint source precision while Houston gains a later supported multi-actor group", () => {
    for (const id of [
      "ed-markey-dec12-liang-written-statement",
      "elizabeth-warren-dec12-liang-written-statement",
    ]) {
      expect(event(id)).toMatchObject({
        kind: "statement",
        evidence: "reported",
        dateBasis: "source-date",
      });
      expect(event(id).sharedEvidenceId).toBeUndefined();
    }
    const houston = event("john-whitmire-dec12-houston-liang-rally");
    expect(houston).toMatchObject({
      publicStatement: true,
      evidence: "reported",
    });
    expect(houston.sharedEvidenceId).toBe("houston-dec12-liang-rally");
    expect(
      researchBatch("public-rescan-2026-12-12-remaining-v3-v4")
        .upgradedEventIds,
    ).toContain(houston.id);
    const participants = dataset.events.filter(
      (event) => event.sharedEvidenceId === houston.sharedEvidenceId,
    );
    expect(participants.map((event) => event.personId)).toEqual([
      "john-whitmire",
      "gene-wu",
      "al-green",
    ]);
    expect(
      eventsThroughBatch(batch.id).filter(
        (event) => event.sharedEvidenceId === houston.sharedEvidenceId,
      ),
    ).toEqual([houston]);
    expect(houston.dateNote).toContain("unestablished display timezone");
    expect(index("john-whitmire").dimensions.content.points).toBe(1);
    expect(
      Date.parse(dataset.indexEvidence!.rules!.cutoff),
    ).toBeGreaterThanOrEqual(Date.parse(batch.cutoff!));
    expect(batch.note).toContain(
      "full known/prominent paired scan is continuing",
    );
  });
});
