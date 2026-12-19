import { describe, expect, it } from "vitest";
import { dataset } from "../src/lib/dataset";
import { calculateLiangIndex } from "../src/lib/liang-index";
import { earliestDocumentedResponse } from "../src/lib/response-summary";
import {
  emptyFilters,
  eventsFor,
  filterPeople,
  hasPublicRemarks,
  statementCounts,
} from "../src/lib/tracker";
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
      for (const id of ["mark-levine", "john-liu"]) {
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
    ).toContain("primary written request");
    expect(
      dataset.indexEvidence!.contentReviews.find(
        (review) => review.eventId === "mamdani-dec18-liang-funeral",
      )!.sourceIds,
    ).toEqual([
      "dec18-phoenix-completed-funeral",
      "dec18-native-zohran-kwame-mamdani-3n4xyue2xxc2h",
    ]);
    const meng = dataset.events.find(
      (event) => event.id === "grace-meng-dec18-liang-funeral",
    )!;
    expect(meng.publicStatement).toBe(true);
    expect(meng.summary).toContain("not verified podium remarks");
    expect(meng.occurredAt).toBeUndefined();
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
    const clinton = eventsFor("hillary-clinton", dataset.events)[0];
    expect(clinton.originalUrl).toContain("instagram.com/");
    expect(clinton.occurredAt).toBeUndefined();
    expect(clinton.dateNote).toContain("18:54:01.586 UTC");
    expect(clinton.dateNote).toContain("clock belongs to the copy only");
    expect(clinton.sourceIds).toEqual([
      "dec17-hillary-dec15-full-original-image",
      "dec18-hillary-dec15-matching-native-copy",
    ]);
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

  describe("frozen former, regional and original-source follow-ups", () => {
    const followups = researchBatch("public-rescan-2026-12-18-followups-v4-v7");

    it("resolves two genuinely supported political-role leads without erasing their original holds", () => {
      for (const [id, name] of [
        ["nydia-velazquez", "Nydia Velazquez"],
        ["joann-ariola", "Joann Ariola"],
      ]) {
        expect(dataset.meta.researchHolds!.some((hold) => hold.id === id)).toBe(
          false,
        );
        const resolution = dataset.meta.researchHoldResolutions!.find(
          (record) => record.hold.id === id,
        )!;
        expect(resolution.hold).toEqual({
          id,
          name,
          reportedOffice:
            "Office not independently established for an active profile in this bounded pass",
          reason:
            "Preliminary checks did not verify a case-specific response. This lead remains incomplete and is not an active profile or a finding of silence.",
          sourceIds: [],
          eventIds: [],
        });
        const person = dataset.people.find((record) => record.id === id)!;
        expect(
          person.offices.some((office) =>
            office.sourceIds.some((source) =>
              resolution.sourceIds.includes(source),
            ),
          ),
        ).toBe(true);
        expect(eventsFor(id, dataset.events).length).toBeGreaterThan(0);
      }
      for (const id of followups.profileIds) {
        const person = dataset.people.find((record) => record.id === id)!;
        expect(person.showAsianTag).toBeUndefined();
        expect(
          person.offices.some((office) => office.title.startsWith("Former ")),
        ).toBe(false);
      }
      expect(
        dataset.people
          .find((person) => person.id === "andrew-yang")!
          .offices.every((office) => office.status === "past-candidate"),
      ).toBe(true);
      expect(
        dataset.people.find((person) => person.id === "elaine-chao")!.offices,
      ).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ status: "former", region: "US" }),
        ]),
      );
    });

    it("uses personal House attestations, a printed coauthor and a distinct Borough Hall occurrence without staff or speech inference", () => {
      for (const id of [
        "jerry-nadler",
        "nydia-velazquez",
        "sydney-kamlager-dove",
      ]) {
        const participation = eventsFor(id, dataset.events).find(
          (event) =>
            event.sharedEvidenceId === "house-dec8-liang-moment-of-silence",
        )!;
        expect(participation.sourceIds).toContain(
          "congress-dec8-clerk-floor-log",
        );
        expect(participation.sourceIds.length).toBeGreaterThan(1);
        expect(participation.publicStatement).toBe(false);
        expect(participation.occurredAt).toBeUndefined();
      }
      for (const id of ["gregory-meeks", "josh-gottheimer"]) {
        expect(
          eventsFor(id, dataset.events).some(
            (event) =>
              event.sharedEvidenceId === "house-dec8-liang-moment-of-silence",
          ),
        ).toBe(false);
        expect(eventsFor(id, dataset.events).some(hasPublicRemarks)).toBe(true);
      }
      const fields = eventsFor("c-virginia-fields", dataset.events)[0];
      expect(fields.sharedStatementId).toBe(
        "naacp-nys-dec11-liang-signed-letter",
      );
      const attendance = eventsFor("sam-pirozzolo", dataset.events)[0];
      expect(attendance.sharedEvidenceId).toBe(
        "staten-island-dec12-borough-hall-liang-rally",
      );
      expect(hasPublicRemarks(attendance)).toBe(false);
    });

    it("keeps timing-boundary posts and reporter interviews unresolved while distinguishing a documented clip from its recording", () => {
      for (const id of [
        "thomas-dinapoli",
        "julia-salazar",
        "joann-ariola",
        "eric-dinowitz",
        "antonio-reynoso",
      ]) {
        expect(
          eventsFor(id, dataset.events).every((event) => event.date === null),
        ).toBe(true);
        expect(
          calculateLiangIndex(id, dataset, dataset.indexEvidence!.rules!),
        ).toMatchObject({ status: "insufficient", score: null });
      }
      for (const id of [
        "john-liu-dec15-reported-transit-safety-response",
        "phil-wong-reported-funeral-coverage-justice-system-interview",
      ]) {
        const interview = dataset.events.find((event) => event.id === id)!;
        expect(interview.date).toBeNull();
        expect(interview.occurredAt).toBeUndefined();
      }
      const clip = dataset.events.find(
        (event) =>
          event.id ===
          "andrew-yang-newsnation-liang-interview-documented-dec10",
      )!;
      expect(clip.title).toBe(
        "Documented clip of a separate NewsNation interview",
      );
      expect(clip.summary).toContain("recording day and time are unknown");
      expect(clip.dateBasis).toBe("source-date");
      expect(
        eventsFor("edward-ra", dataset.events).some(
          (event) => event.date === null,
        ),
      ).toBe(true);
      for (const id of [
        "mark-pocan-dec10-personal-liang-condolences",
        "jerry-nadler-dec9-authored-liang-self-thread",
        "sydney-kamlager-dove-dec9-authored-liang-self-thread",
        "gregory-meeks-dec8-authored-liang-condemnation",
      ]) {
        const copy = dataset.events.find((event) => event.id === id)!;
        expect(copy.dateNote).toContain(copy.occurredAt!);
        expect(copy.dateNote).toContain("Bluesky copy only");
        expect(copy.dateNote).not.toContain(
          "not a verified exact New York instant",
        );
      }
    });

    it("keeps comparison-only Khanna out of Liang responses and the map while retaining dated regional office transitions", () => {
      expect(eventsFor("ro-khanna", dataset.events)).toEqual([]);
      expect(
        statementCounts(dataset, { ...emptyFilters, query: "Ro Khanna" }),
      ).toEqual({});
      expect(
        calculateLiangIndex(
          "ro-khanna",
          dataset,
          dataset.indexEvidence!.rules!,
        ),
      ).toMatchObject({ score: 1, provisional: true });
      expect(
        dataset.indexEvidence!.comparison!.responses.some(
          (record) => record.personId === "ro-khanna",
        ),
      ).toBe(true);
      const offices = (id: string) =>
        dataset.people.find((person) => person.id === id)!.offices;
      expect(
        offices("liang-chao").every((office) => office.status === "former"),
      ).toBe(true);
      expect(offices("jr-fruen")[0]).toMatchObject({
        title: "Mayor of Cupertino",
        status: "current",
      });
      expect(offices("wayne-lee")).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            status: "current",
            title: expect.stringContaining("Trustee"),
          }),
          expect.objectContaining({
            status: "former",
            title: "Mayor of Millbrae",
          }),
        ]),
      );
    });

    it("closes the finite retained scope with separate stable review views rather than replaying responses or treating incomplete checks as silence", () => {
      const final = researchBatch("public-rescan-2026-12-18-final-v10");
      expect(final.stage).toBe("completed-bounded-review");
      expect(final.profileIds).toEqual([]);
      expect(final.eventIds).toEqual([]);
      expect(final.upgradedEventIds).toEqual([]);
      expect(final.responsePersonIds).toHaveLength(236);
      for (const id of final.responsePersonIds!) {
        const liang = dataset.reviews.find(
          (review) => review.id === `dec18-liang-bounded-review-${id}`,
        )!;
        const comparison = dataset.indexEvidence!.comparisonReviews!.find(
          (review) => review.id === `dec18-milwaukee-bounded-review-${id}`,
        )!;
        for (const review of [liang, comparison]) {
          expect(review.personId).toBe(id);
          expect(review.humanReviewed).toBe(false);
          expect(review.outcome).not.toBe("no-response-found");
          expect(review.scope).toContain("not a new check");
        }
      }
      const khanna = dataset.reviews.find(
        (review) => review.id === "dec18-liang-bounded-review-ro-khanna",
      )!;
      expect(khanna.outcome).toBe("research-incomplete");
      expect(khanna.accessGaps).toEqual(
        expect.arrayContaining([
          expect.stringContaining("staff representation"),
        ]),
      );
      expect(eventsFor(khanna.personId, dataset.events)).toHaveLength(0);
    });
  });
});
