import { describe, expect, it } from "vitest";
import { dataset } from "../src/lib/dataset";
import { integrityErrors } from "../src/lib/integrity";
import {
  eventsThrough,
  eventsThroughBatch,
  peopleThroughBatch,
  reviewsThrough,
} from "./research-fixtures";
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
  responseStatus,
  statementCounts,
  summarize,
} from "../src/lib/tracker";

const batch = dataset.meta.researchBatches!.find(
  (item) => item.id === "evening-update-2026-12-08-checkpoint-1",
)!;
const eventIds = new Set(batch.eventIds);
const profileIds = new Set(batch.profileIds);
const reviewIds = new Set(batch.reviewIds);
const scopedCheckpoint = {
  ...dataset,
  people: peopleThroughBatch(batch.id),
  events: eventsThroughBatch(batch.id),
  reviews: reviewsThrough(batch.cutoff!),
  indexEvidence: undefined,
};
const before = {
  ...scopedCheckpoint,
  people: scopedCheckpoint.people.filter(
    (person) => !profileIds.has(person.id),
  ),
  events: scopedCheckpoint.events.filter((event) => !eventIds.has(event.id)),
  reviews: reviewsThrough(batch.cutoff!).filter(
    (review) => !reviewIds.has(review.id),
  ),
};

describe("partial evening response checkpoint", () => {
  it("adds only two untagged current-office profiles and four unique records with canonical sources", () => {
    expect(integrityErrors(dataset)).toEqual([]);
    expect(batch.stage).toBe("partial-checkpoint");
    expect(batch.profileIds).toEqual(["ayanna-pressley", "gavin-newsom"]);
    expect(batch.eventIds).toHaveLength(4);
    for (const id of batch.eventIds)
      expect(dataset.events.filter((event) => event.id === id)).toHaveLength(1);
    expect(new Set(dataset.sources.map((source) => source.url)).size).toBe(
      dataset.sources.length,
    );
    for (const id of batch.profileIds) {
      const person = dataset.people.find((person) => person.id === id)!;
      expect(person.identity).toMatchObject({
        category: "unverified",
        sourceIds: [],
      });
      expect(person.showAsianTag).toBeUndefined();
      expect(hasAsianTag(person)).toBe(false);
      expect(person.offices[0].status).toBe("current");
      expect(person.offices[0].asOf).toBe("2026-12-08");
    }
    expect(
      dataset.people.find((person) => person.id === "ayanna-pressley")!
        .offices[0],
    ).toMatchObject({
      title: "U.S. Representative · MA-07",
      region: "MA",
      level: "federal",
    });
    expect(
      dataset.people.find((person) => person.id === "gavin-newsom")!.offices[0],
    ).toMatchObject({
      title: "Governor of California",
      region: "CA",
      level: "state",
    });
    for (const id of ["sean-teare", "george-qin", "bernie-moreno"])
      expect(batch.profileIds).not.toContain(id);
  });

  it("transitions Gene Wu from incomplete/no-record to responded without changing any of his profile facts", () => {
    expect(latestSearch("gene-wu", before.reviews)!.outcome).toBe(
      "research-incomplete",
    );
    expect(responseCardStatus("gene-wu", before).responded).toBe(false);
    expect(responseStatus("gene-wu", dataset)).toBe("documented");
    expect(responseCardStatus("gene-wu", dataset).responded).toBe(true);
    const gene = dataset.people.find((person) => person.id === "gene-wu")!;
    expect(gene).toEqual(before.people.find((person) => person.id === gene.id));
    expect(gene.offices[0]).toMatchObject({
      title: "Texas State Representative · District 137",
      status: "current",
      asOf: "2026-12-07",
    });
    expect(hasAsianTag(gene)).toBe(true);
    const first = earliestDocumentedResponse(gene.id, dataset.events)!;
    expect(first.id).toBe("gene-wu-dec7-virtual-townhall");
    expect(responseTiming(first, dataset.meta.deathDate)).toMatchObject({
      date: "2026-12-07",
      calendarDays: 3,
      band: "late",
      compactLabel: "3 days after Liang’s death",
    });
  });

  describe("second partial evening checkpoint", () => {
    const second = dataset.meta.researchBatches!.find(
      (item) => item.id === "evening-update-2026-12-08-checkpoint-2",
    )!;
    const event = (id: string) =>
      dataset.events.find((event) => event.id === id)!;

    it("adds fourteen unique events and four untagged profiles without repeating the first checkpoint", () => {
      expect(integrityErrors(dataset)).toEqual([]);
      expect(second.stage).toBe("partial-checkpoint");
      expect(second.eventIds).toHaveLength(14);
      expect(second.upgradedEventIds).toHaveLength(7);
      expect(second.profileIds).toEqual([
        "bernie-moreno",
        "sean-teare",
        "brad-lander",
        "mercedes-narcisse",
      ]);
      expect(second.eventIds.some((id) => eventIds.has(id))).toBe(false);
      for (const id of [
        ...second.eventIds,
        ...second.upgradedEventIds,
        ...batch.eventIds,
      ])
        expect(dataset.events.filter((event) => event.id === id)).toHaveLength(
          1,
        );
      for (const id of second.profileIds) {
        const person = dataset.people.find((person) => person.id === id)!;
        expect(person.identity.category).toBe("unverified");
        expect(person.showAsianTag).toBeUndefined();
      }
      const additions = dataset.events.filter((event) =>
        second.eventIds.includes(event.id),
      );
      expect(
        additions.filter((event) => event.evidence === "primary"),
      ).toHaveLength(9);
      expect(
        additions.filter((event) => event.evidence === "reported"),
      ).toHaveLength(5);
      expect(additions.filter((event) => event.date === null)).toHaveLength(2);
      expect(new Set(dataset.sources.map((source) => source.url)).size).toBe(
        dataset.sources.length,
      );
    });

    it("upgrades the same Newsom and Jayapal records from recovered originals while preserving reporting and date precision", () => {
      const jayapal = event("jayapal-liang-statement-reported-undated");
      expect(jayapal).toMatchObject({
        date: "2026-12-07",
        dateBasis: "source-date",
        evidence: "primary",
        originalUrl: "https://x.com/RepJayapal/status/2129995278765703308",
      });
      expect(jayapal.sourceIds).toContain("x-audit-aoc-fox-dec7");
      expect(jayapal.occurredAt).toBeUndefined();
      expect(responseTiming(jayapal, dataset.meta.deathDate)).toMatchObject({
        calendarDays: 3,
        band: "late",
        timeText: null,
      });
      const newsom = event("newsom-dec8-reported-statement");
      expect(newsom.evidence).toBe("primary");
      expect(newsom.sourceIds).toContain("evening-fox-newsom-responses");
      expect(newsom.sourceIds).toContain("evening-newsom-original-x");
      expect(newsom.occurredAt).toBeUndefined();
      expect(responseTiming(newsom, dataset.meta.deathDate).calendarDays).toBe(
        4,
      );
      expect(eventsFor("gavin-newsom", dataset.events)).toHaveLength(1);
      expect(eventsFor("pramila-jayapal", dataset.events)).toHaveLength(1);
      expect(event("hirono-dec7-instagram-statement").actions).toContain(
        "reshare",
      );
      expect(eventsFor("mazie-hirono", dataset.events)).toHaveLength(1);
    });

    it("links Teare's reported attendance to Wu's one meeting without giving Teare an inferred speech", () => {
      const teare = event("teare-dec7-reported-townhall-participation");
      const gene = event("gene-wu-dec7-virtual-townhall");
      expect(teare).toMatchObject({
        date: "2026-12-07",
        evidence: "reported",
        kind: "action",
        publicStatement: false,
        actions: ["other"],
      });
      expect(teare.sharedEvidenceId).toBe(gene.sharedEvidenceId);
      const shared = dataset.meta.sharedEvidence!.find(
        (item) => item.id === teare.sharedEvidenceId,
      )!;
      expect(shared.personIds).toEqual(["gene-wu", "sean-teare"]);
      expect(teare.sourceIds).toContain(shared.sourceId);
      expect(gene.sourceIds).toContain(shared.sourceId);
      expect(
        statementCounts(dataset, { ...emptyFilters, query: "Sean Teare" }).TX ??
          0,
      ).toBe(0);
      expect(
        statementCounts(dataset, { ...emptyFilters, query: "Gene Wu" }).TX,
      ).toBe(1);
      expect(eventsFor("gene-wu", eventsThroughBatch(second.id))).toHaveLength(
        2,
      );
    });

    it("keeps Lander representative-elect, an invitation separate from attendance and his undated interview unresolved", () => {
      const person = dataset.people.find(
        (person) => person.id === "brad-lander",
      )!;
      expect(person.offices[0]).toMatchObject({
        title: "U.S. Representative-elect · NY-10",
        status: "elected",
        region: "NY",
      });
      expect(person.offices.some((office) => office.status === "current")).toBe(
        false,
      );
      expect(person.offices[0].start).toBeUndefined();
      const invitation = event("lander-dec4-liang-rally-invitation");
      expect(invitation.actions).toEqual(["statement"]);
      expect(
        responseTiming(invitation, dataset.meta.deathDate).compactLabel,
      ).toBe("Same day as Liang’s death");
      expect(event("lander-dec5-liang-rally-recap").actions).toContain("rally");
      expect(
        eventsFor(person.id, dataset.events).map((event) => event.date),
      ).toEqual(["2026-12-04", "2026-12-05", null]);
      expect(
        event("lander-undated-reported-case-interview").occurredAt,
      ).toBeUndefined();
      expect(
        earliestDocumentedResponse("mercedes-narcisse", dataset.events)!.date,
      ).toBe("2026-12-05");
    });

    it("distinguishes the mayor's reported100-officer deployment from Menin's580-officer request and Hochul's announced measures", () => {
      const mayor = event("mamdani-dec8-officers-statement");
      expect(mayor).toMatchObject({
        kind: "statement",
        occurredAt: "2026-12-08T17:01:56.935Z",
        publicStatement: true,
        actions: ["statement", "official-action"],
      });
      const budget = event("menin-dec8-police-budget-renewal");
      expect(budget.kind).toBe("commitment");
      expect(budget.actions).toEqual(["statement", "policy"]);
      expect(budget.summary).toContain("not an adopted budget");
      const guard = event("hochul-dec8-subway-safety-announcement");
      expect(guard.kind).toBe("commitment");
      expect(guard.occurredAt).toBeUndefined();
      expect(guard.summary).toContain("self-reported past contact");
      expect(eventsFor("kathy-hochul", dataset.events)).toHaveLength(5);
      expect(
        earliestDocumentedResponse("kathy-hochul", dataset.events)!.date,
      ).toBe("2026-12-02");
    });

    it("dates pure PBS amplification from the DA's own action, not the original or index time, without new speech", () => {
      const repost = event("gonzalez-dec8-pbs-case-report-reshare");
      expect(repost).toMatchObject({
        kind: "action",
        publicStatement: false,
        actions: ["reshare"],
        occurredAt: "2026-12-08T21:39:38.440Z",
      });
      expect(repost.occurredAt).not.toBe("2026-12-08T21:39:38.942Z");
      expect(repost.occurredAt).not.toBe("2026-12-08T01:02:01.391471978Z");
      expect(hasPublicRemarks(repost)).toBe(false);
      expect(event("andy-kim-dec8-solidarity-followup").actions).toEqual([
        "statement",
      ]);
      expect(eventsFor("andy-kim", dataset.events)).toHaveLength(7);
      expect(earliestDocumentedResponse("andy-kim", dataset.events)!.date).toBe(
        "2026-12-04",
      );
    });

    it("keeps uncertain interviews and unreviewed media qualified rather than creating duplicate acts or fabricated dates", () => {
      for (const id of [
        "fine-undated-case-interview",
        "paladino-undated-reported-case-interview",
        "zhuang-undated-viktor-frankl-interview",
        "lander-undated-reported-case-interview",
      ]) {
        expect(event(id).date).toBeNull();
        expect(event(id).occurredAt).toBeUndefined();
      }
      expect(event("chan-dec7-florida-radio-interview")).toMatchObject({
        date: "2026-12-07",
        evidence: "reported",
      });
      expect(
        event("chan-dec7-florida-radio-interview").occurredAt,
      ).toBeUndefined();
      expect(event("zhuang-dec8-afp-interview").date).toBe("2026-12-08");
      expect(event("zhuang-nov30-reported-hospital-visit").date).toBe(
        "2026-11-30",
      );
      expect(event("zhuang-nov30-reported-hospital-visit").sourceIds).toContain(
        "evening-commonthreads-zhuang-hospital-corroboration",
      );
      expect(
        dataset.events.some((event) => event.id.includes("don-lemon")),
      ).toBe(false);
      expect(event("murphy-undated-liang-resolution-proposal").date).toBeNull();
      expect(
        eventsFor("michelle-wu", dataset.events).filter(
          (event) =>
            event.sharedEvidenceId === "boston-dec9-liang-resolution-2318",
        ),
      ).toEqual([]);
    });

    it("scopes partial check dates to the17 resolved people without changing missing-response checks or individual markers", () => {
      expect(second.responsePersonIds).toHaveLength(17);
      expect(second.reviewIds).toHaveLength(17);
      for (const id of second.responsePersonIds!) {
        const review = latestSearch(
          id,
          dataset.reviews.filter((review) =>
            second.reviewIds!.includes(review.id),
          ),
        )!;
        expect(second.reviewIds).toContain(review.id);
        expect(review.checkedAt).toBe(second.cutoff);
        expect(review.humanReviewed).toBe(false);
      }
      expect(second.responsePersonIds).not.toContain("tammy-duckworth");
      expect(
        latestSearch("tammy-duckworth", reviewsThrough(second.cutoff!))!.id,
      ).toBe("public-update-final-tammy-duckworth-2026-12-08");
      expect(dataset.people.filter(hasAsianTag)).toHaveLength(28);
      expect(
        dataset.people.find((person) => person.id === "chi-osse")!.showAsianTag,
      ).toBe(false);
      expect(
        dataset.events.some((event) => event.personId === "ted-lieu"),
      ).toBe(false);
    });

    describe("partial national response checkpoint", () => {
      const national = dataset.meta.researchBatches!.find(
        (item) => item.id === "national-update-2026-12-08-checkpoint-1",
      )!;
      const additions = dataset.events.filter((event) =>
        national.eventIds.includes(event.id),
      );
      const scoped = {
        ...dataset,
        events: eventsThrough(national.cutoff!),
        reviews: reviewsThrough(national.cutoff!),
        indexEvidence: undefined,
      };
      const previous = {
        ...scoped,
        people: dataset.people.filter(
          (person) => !national.profileIds.includes(person.id),
        ),
        events: scoped.events.filter(
          (event) => !national.eventIds.includes(event.id),
        ),
        reviews: reviewsThrough(national.cutoff!).filter(
          (review) => !national.reviewIds!.includes(review.id),
        ),
      };
      const event = (personId: string) =>
        additions.find((item) => item.personId === personId)!;

      it("adds six distinct respondents with one individual flag, scoped positive checks and no national-completion claim", () => {
        expect(integrityErrors(dataset)).toEqual([]);
        expect(national.stage).toBe("partial-checkpoint");
        expect(national.profileIds).toHaveLength(5);
        expect(national.eventIds).toHaveLength(6);
        expect(national.upgradedEventIds).toEqual([]);
        expect(national.reviewIds).toHaveLength(6);
        expect(new Set(national.responsePersonIds)).toEqual(
          new Set(additions.map((item) => item.personId)),
        );
        const old = summarize(previous);
        expect(summarize(scoped)).toMatchObject({
          people: old.people + 5,
          documented: old.documented + 6,
          events: old.events + 6,
          researchIncomplete: old.researchIncomplete - 1,
        });
        for (const id of national.responsePersonIds!) {
          expect(responseCardStatus(id, dataset).responded).toBe(true);
          expect(responseCardStatus(id, previous).responded).toBe(false);
          const review = latestSearch(
            id,
            dataset.reviews.filter((review) =>
              national.reviewIds!.includes(review.id),
            ),
          )!;
          expect(national.reviewIds).toContain(review.id);
          expect(review.checkedAt).toBe(national.cutoff);
          expect(review.humanReviewed).toBe(false);
          expect(review.outcome).toBe("response-found");
          expect(review.scope).toContain("No census, all-state completion");
          expect(review.accessGaps!.length).toBeGreaterThan(0);
        }
        for (const id of [
          "tammy-duckworth",
          "michelle-wu",
          "marilyn-strickland",
        ])
          expect(latestSearch(id, reviewsThrough(national.cutoff!))).toEqual(
            latestSearch(id, previous.reviews),
          );
        expect(dataset.people.filter(hasAsianTag)).toHaveLength(
          previous.people.filter(hasAsianTag).length + 1,
        );
        const both = {
          ...emptyFilters,
          identity: "asian",
          response: "documented",
        };
        expect(filterPeople(scoped.people, both, scoped)).toHaveLength(
          filterPeople(previous.people, both, previous).length + 2,
        );
        for (const id of national.profileIds.filter(
          (id) => id !== "fiona-ma",
        )) {
          const person = dataset.people.find((person) => person.id === id)!;
          expect(person.showAsianTag).toBeUndefined();
          expect(person.identity.category).toBe("unverified");
        }
        expect(dataset.meta.xAudit!.personIds).toHaveLength(68);
        expect(
          dataset.events.some((item) => item.personId === "ted-lieu"),
        ).toBe(false);
      });

      it("moves existing Dave Min to responded with a date-only original, preserving his dated office and individual marker", () => {
        expect(responseStatus("dave-min", previous)).toBe(
          "research-incomplete",
        );
        expect(responseStatus("dave-min", dataset)).toBe("documented");
        const min = dataset.people.find((person) => person.id === "dave-min")!;
        expect(min.offices[0]).toMatchObject({
          region: "CA",
          status: "current",
          asOf: "2026-12-07",
        });
        expect(min.identity.heritage).toContain("Korean");
        expect(hasAsianTag(min)).toBe(true);
        expect(event(min.id)).toMatchObject({
          date: "2026-12-08",
          dateBasis: "source-date",
          kind: "statement",
          evidence: "primary",
          originalUrl: "https://www.instagram.com/repdavemin/p/DgtRrufx_Tl/",
        });
        expect(event(min.id).occurredAt).toBeUndefined();
        expect(
          responseTiming(event(min.id), dataset.meta.deathDate),
        ).toMatchObject({
          calendarDays: 4,
          band: "late",
          timeText: null,
          precision: "Source date · time / timezone unverified",
        });
        expect(event(min.id).dateNote).toContain(
          "whether it preceded an earlier check",
        );
      });

      it("keeps Fiona's same-day crossposts together, her explicitly sourced heritage separate from incoming office and her map count at one", () => {
        const fiona = dataset.people.find(
          (person) => person.id === "fiona-ma",
        )!;
        expect(fiona.identity).toMatchObject({
          category: "asian",
          heritage: "Chinese descent",
          sourceIds: ["national-fiona-dec8-instagram"],
        });
        expect(fiona.identity.note).toContain("daughter of Chinese immigrants");
        expect(hasAsianTag(fiona)).toBe(true);
        expect(fiona.offices.map((office) => office.status)).toEqual([
          "current",
          "elected",
        ]);
        expect(fiona.offices[0].title).toBe("California State Treasurer");
        expect(fiona.offices[1].start).toBe("2027-01-04");
        expect(eventsFor(fiona.id, scoped.events)).toHaveLength(1);
        expect(event(fiona.id).sourceIds).toHaveLength(2);
        expect(event(fiona.id).additionalEvidenceUrls).toEqual([
          "https://www.instagram.com/fionamacpa/p/DgtFWtaBgQL/",
        ]);
        expect(event(fiona.id).occurredAt).toBe("2026-12-08T22:36:59.475Z");
        expect(
          responseTiming(event(fiona.id), dataset.meta.deathDate),
        ).toMatchObject({
          date: "2026-12-08",
          timeText: "5:36 PM EST",
          calendarDays: 4,
        });
        expect(
          statementCounts(dataset, { ...emptyFilters, query: "Fiona Ma" }).CA,
        ).toBe(1);
      });

      it("converts Clark and Bonta's native instants to New York without mixing MA-05 with Pressley's MA-07", () => {
        const clark = dataset.people.find(
          (person) => person.id === "katherine-clark",
        )!;
        expect(clark.offices[0]).toMatchObject({
          title: "U.S. Representative · MA-05; House Democratic Whip",
          region: "MA",
          status: "current",
        });
        expect(
          dataset.people.find((person) => person.id === "ayanna-pressley")!
            .offices[0].title,
        ).toBe("U.S. Representative · MA-07");
        expect(event(clark.id).occurredAt).toBe("2026-12-07T14:44:35.306Z");
        expect(
          responseTiming(event(clark.id), dataset.meta.deathDate),
        ).toMatchObject({
          date: "2026-12-07",
          timeText: "9:44 AM EST",
          calendarDays: 3,
          band: "late",
        });
        expect(event("rob-bonta").occurredAt).toBe("2026-12-08T23:19:17.533Z");
        expect(
          responseTiming(event("rob-bonta"), dataset.meta.deathDate),
        ).toMatchObject({
          date: "2026-12-08",
          timeText: "6:19 PM EST",
          calendarDays: 4,
        });
        const counts = statementCounts(scoped, emptyFilters);
        const oldCounts = statementCounts(previous, emptyFilters);
        expect(counts.CA).toBe(oldCounts.CA + 3);
        expect(counts.MA).toBe(oldCounts.MA + 1);
        expect(counts.CT).toBe((oldCounts.CT ?? 0) + 1);
        expect(counts.AZ).toBe((oldCounts.AZ ?? 0) + 1);
        expect(counts.NY).toBe(oldCounts.NY);
      });

      it("retains Tong's actual December 5 date and Ansari's funding request without invented instants or completed actions", () => {
        expect(event("william-tong").date).toBe("2026-12-05");
        expect(
          responseTiming(event("william-tong"), dataset.meta.deathDate),
        ).toMatchObject({
          calendarDays: 1,
          band: "middle",
          timeText: null,
        });
        const ansari = dataset.people.find(
          (person) => person.id === "yassamin-ansari",
        )!;
        expect(ansari.offices[0]).toMatchObject({
          title: "U.S. Representative · AZ-03",
          status: "current",
        });
        expect(ansari.identity.heritage).toBe("Iranian American");
        expect(event(ansari.id)).toMatchObject({
          kind: "statement",
          actions: ["statement", "accountability", "policy"],
          publicStatement: true,
        });
        expect(event(ansari.id).summary).toContain("not enacted funding");
        for (const id of ["dave-min", "william-tong", ansari.id]) {
          expect(event(id).occurredAt).toBeUndefined();
          expect(event(id).timeZone).toBeUndefined();
          expect(event(id).dateBasis).toBe("source-date");
        }
      });
    });

    describe("early congressional-event checkpoint", () => {
      const congress = dataset.meta.researchBatches!.find(
        (item) => item.id === "congress-event-2026-12-08-checkpoint-1",
      )!;
      const addedIds = new Set(congress.eventIds);
      const entries = dataset.events.filter((event) => addedIds.has(event.id));
      const before = {
        ...dataset,
        people: dataset.people.filter(
          (person) => !congress.profileIds.includes(person.id),
        ),
        events: dataset.events.filter((event) => !addedIds.has(event.id)),
        reviews: dataset.reviews.filter(
          (review) => !congress.reviewIds!.includes(review.id),
        ),
      };
      const occurrence = dataset.meta.sharedEvidence!.find(
        (item) => item.id === "house-dec8-liang-moment-of-silence",
      )!;
      const joint = dataset.meta.sharedStatements!.find(
        (item) => item.id === "tri-caucus-dec8-liang-joint-statement",
      )!;

      it("maps four named participants to one completed floor occurrence with only Meng's oral remarks and no invented member clock", () => {
        expect(integrityErrors(dataset)).toEqual([]);
        const participants = entries.filter(
          (event) => event.sharedEvidenceId === occurrence.id,
        );
        expect(new Set(participants.map((event) => event.personId))).toEqual(
          new Set(congress.responsePersonIds),
        );
        expect(participants).toHaveLength(4);
        expect(
          participants.filter(hasPublicRemarks).map((event) => event.personId),
        ).toEqual(["grace-meng"]);
        for (const event of participants) {
          expect(event.kind).toBe("action");
          expect(event.sourceIds).toContain(occurrence.sourceId);
          expect(event.sharedStatementId).toBeUndefined();
          expect(event.occurredAt).toBeUndefined();
          expect(event.date).toBe("2026-12-08");
          expect(responseTiming(event, dataset.meta.deathDate)).toMatchObject({
            timeText: null,
            calendarDays: 4,
            precision: "Date only · time not recorded",
          });
        }
        expect(occurrence.note).toContain("7:14:41 PM EST");
        expect(occurrence.note).toContain("not an exhaustive attendee roll");
        expect(occurrence.note).toContain("Event video was not reviewed");
        expect(
          participants.find((event) => event.personId === "grace-meng")!
            .summary,
        ).toContain("not passage of legislation");
      });

      it("keeps the separate joint written statement as one document with three public coauthors, not extra oral speeches", () => {
        const coauthors = entries.filter(
          (event) => event.sharedStatementId === joint.id,
        );
        expect(coauthors).toHaveLength(3);
        expect(new Set(coauthors.map((event) => event.personId))).toEqual(
          new Set(["grace-meng", "yvette-clarke", "adriano-espaillat"]),
        );
        for (const event of coauthors) {
          expect(hasPublicRemarks(event)).toBe(true);
          expect(event.sharedEvidenceId).toBeUndefined();
          expect(event.sourceIds).toContain(joint.sourceId);
          expect(event.occurredAt).toBeUndefined();
          expect(event.summary).toContain("not completed investigations");
          expect(event.dateNote).toContain("not the statement's drafting");
        }
        expect(
          dataset.meta.sharedEvidence!.some((item) => item.id === joint.id),
        ).toBe(false);
        const participationOnly = {
          ...dataset,
          events: dataset.events.filter(
            (event) => event.sharedStatementId !== joint.id,
          ),
        };
        expect(responseStatus("adriano-espaillat", participationOnly)).toBe(
          "documented",
        );
        expect(statementCounts(dataset, emptyFilters).NY).toBe(
          statementCounts(participationOnly, emptyFilters).NY + 1,
        );
        expect(
          statementCounts(
            { ...dataset, events: [...dataset.events, ...entries] },
            emptyFilters,
          ),
        ).toEqual(statementCounts(dataset, emptyFilters));
      });

      it("adds only Espaillat to the public roster and preserves the three existing earliest dates, all followups and flags", () => {
        const person = dataset.people.find(
          (person) => person.id === "adriano-espaillat",
        )!;
        expect(congress.profileIds).toEqual([person.id]);
        expect(person.offices[0]).toMatchObject({
          title: "U.S. Representative · NY-13",
          status: "current",
          region: "NY",
        });
        expect(person.identity).toMatchObject({
          category: "unverified",
          heritage: "Dominican American",
        });
        expect(person.showAsianTag).toBeUndefined();
        expect(dataset.people.filter(hasAsianTag)).toEqual(
          before.people.filter(hasAsianTag),
        );
        const prior = summarize(before);
        expect(summarize(dataset)).toMatchObject({
          people: prior.people + 1,
          documented: prior.documented + 1,
          events: prior.events + 7,
          researchIncomplete: prior.researchIncomplete,
        });
        expect(statementCounts(dataset, emptyFilters).NY).toBe(
          statementCounts(before, emptyFilters).NY + 1,
        );
        for (const [id, date, added] of [
          ["grace-meng", "2026-12-01", 2],
          ["hakeem-jeffries", "2026-12-01", 1],
          ["yvette-clarke", "2026-12-05", 2],
        ] as const) {
          expect(earliestDocumentedResponse(id, dataset.events)).toEqual(
            earliestDocumentedResponse(id, before.events),
          );
          expect(earliestDocumentedResponse(id, dataset.events)!.date).toBe(
            date,
          );
          expect(eventsFor(id, dataset.events)).toHaveLength(
            eventsFor(id, before.events).length + added,
          );
        }
        expect(
          dataset.people.find((person) => person.id === "hakeem-jeffries")!
            .offices[0].title,
        ).not.toMatch(/Speaker/);
      });

      it("limits the partial positive checks to the named subset without refreshing other searches or claiming human approval", () => {
        expect(congress.stage).toBe("partial-checkpoint");
        expect(occurrence.personIds).toEqual(
          expect.arrayContaining(congress.responsePersonIds!),
        );
        expect(congress.reviewIds).toHaveLength(4);
        expect(entries).toHaveLength(7);
        for (const event of entries) {
          expect(
            dataset.events.filter((item) => item.id === event.id),
          ).toHaveLength(1);
          expect(event.review.humanReviewed).toBe(false);
        }
        for (const id of congress.responsePersonIds!) {
          const review = latestSearch(
            id,
            dataset.reviews.filter((review) =>
              congress.reviewIds!.includes(review.id),
            ),
          )!;
          expect(congress.reviewIds).toContain(review.id);
          expect(review.checkedAt).toBe(congress.cutoff);
          expect(review.outcome).toBe("response-found");
          expect(review.humanReviewed).toBe(false);
          expect(review.scope).toContain("not a full room roll");
          expect(review.accessGaps!.length).toBeGreaterThan(0);
        }
        for (const id of [
          "tammy-duckworth",
          "michelle-wu",
          "marilyn-strickland",
        ])
          expect(latestSearch(id, reviewsThrough(congress.cutoff!))).toEqual(
            latestSearch(id, reviewsThrough(congress.cutoff!, before.reviews)),
          );
        expect(dataset.meta.xAudit!.personIds).toHaveLength(68);
        expect(
          dataset.events.some((event) => event.personId === "ted-lieu"),
        ).toBe(false);
      });
    });
  });

  it("keeps the Monday hosting occurrence and distinct Tuesday authored quote-post without inventing a second meeting or clock", () => {
    const entries = eventsFor("gene-wu", dataset.events).filter((event) =>
      eventIds.has(event.id),
    );
    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({
      id: "gene-wu-dec7-virtual-townhall",
      date: "2026-12-07",
      kind: "action",
      publicStatement: false,
      actions: ["other"],
      evidence: "primary",
    });
    expect(entries[1]).toMatchObject({
      id: "gene-wu-dec8-townhall-quote-post",
      date: "2026-12-08",
      kind: "statement",
      publicStatement: true,
      actions: ["statement", "reshare"],
      evidence: "primary",
    });
    expect(entries[0].originalUrl).toBe(entries[1].originalUrl);
    expect(entries[0].sourceIds).toContain("evening-chron-texas-townhall");
    for (const entry of entries) {
      expect(entry.sourceIds).toContain("evening-gene-wu-townhall-x");
      expect(entry.occurredAt).toBeUndefined();
      expect(entry.timeZone).toBeUndefined();
      expect(responseTiming(entry, dataset.meta.deathDate).precision).toBe(
        "Source date · time / timezone unverified",
      );
    }
    expect(hasPublicRemarks(entries[0])).toBe(false);
    expect(hasPublicRemarks(entries[1])).toBe(true);
    expect(
      statementCounts(dataset, { ...emptyFilters, query: "Gene Wu" }).TX,
    ).toBe(1);
    expect(
      statementCounts(
        {
          ...dataset,
          events: [...dataset.events, ...entries],
        },
        emptyFilters,
      ),
    ).toEqual(statementCounts(dataset, emptyFilters));
  });

  it("keeps Pressley's complete four-part thread and X copy as one December 7 New York statement", () => {
    const entries = eventsFor("ayanna-pressley", dataset.events);
    expect(entries).toHaveLength(1);
    const event = entries[0];
    expect(event).toMatchObject({
      date: "2026-12-07",
      occurredAt: "2026-12-08T02:34:06.000Z",
      timeZone: "America/New_York",
      evidence: "primary",
      kind: "statement",
      publicStatement: true,
      actions: ["statement"],
    });
    expect(event.additionalEvidenceUrls).toHaveLength(5);
    expect(responseTiming(event, dataset.meta.deathDate)).toMatchObject({
      date: "2026-12-07",
      timeText: "9:34 PM EST",
      calendarDays: 3,
      band: "late",
    });
    expect(event.summary).toContain("not her own casework");
    expect(event.actions).not.toContain("family-assistance");
  });

  it("keeps Newsom date-only when the recovered original upgrades his existing record", () => {
    const event = eventsFor("gavin-newsom", dataset.events)[0];
    expect(event).toMatchObject({
      date: "2026-12-08",
      dateBasis: "source-date",
      evidence: "primary",
      actions: ["statement", "accountability"],
      publicStatement: true,
    });
    expect(event.occurredAt).toBeUndefined();
    expect(event.originalUrl).toBe(
      "https://x.com/CAgovernor/status/2130349543925686439",
    );
    expect(responseTiming(event, dataset.meta.deathDate)).toMatchObject({
      date: "2026-12-08",
      timeText: null,
      calendarDays: 4,
      band: "late",
      compactLabel: "4 days after Liang’s death",
    });
  });

  it("freshens only the three resolved people in a partial evening batch, preserving the midday review and other missing-record dates", () => {
    expect(batch.researchedOn).toBe("2026-12-08");
    expect(batch.responsePersonIds).toEqual([
      "gene-wu",
      "ayanna-pressley",
      "gavin-newsom",
    ]);
    expect(batch.reviewIds).toHaveLength(3);
    for (const id of batch.responsePersonIds!) {
      const review = latestSearch(
        id,
        dataset.reviews.filter((review) => reviewIds.has(review.id)),
      )!;
      expect(reviewIds.has(review.id)).toBe(true);
      expect(review.checkedAt).toBe(batch.cutoff);
      expect(review.outcome).toBe("response-found");
      expect(review.humanReviewed).toBe(false);
      expect(review.accessGaps!.length).toBeGreaterThan(0);
    }
    for (const id of ["michelle-wu", "marilyn-strickland"])
      expect(latestSearch(id, reviewsThrough(batch.cutoff!))).toEqual(
        latestSearch(id, before.reviews),
      );
    expect(
      dataset.meta.researchBatches!.find(
        (item) => item.id === "public-update-2026-12-08-final",
      )!.responsePersonIds,
    ).toHaveLength(57);
    expect(dataset.meta.xAudit!.personIds).toHaveLength(68);
    expect(dataset.meta.researchAsOf).toBe("2026-12-07");
    expect(dataset.events.some((event) => event.personId === "ted-lieu")).toBe(
      false,
    );
  });

  it("derives recorded first-checkpoint directory and distinct-speaker growth while preserving display choices", () => {
    const previous = summarize(before),
      current = summarize(scopedCheckpoint);
    expect(current).toMatchObject({
      people: previous.people + 2,
      documented: previous.documented + 3,
      events: previous.events + 4,
      researchIncomplete: previous.researchIncomplete - 1,
    });
    expect(scopedCheckpoint.people.length).toBe(before.people.length + 2);
    const counts = statementCounts(scopedCheckpoint, emptyFilters);
    const oldCounts = statementCounts(before, emptyFilters);
    expect(counts.NY).toBe(oldCounts.NY);
    expect(counts.TX).toBe(oldCounts.TX + 1);
    for (const region of ["MA", "CA"])
      expect(counts[region]).toBe(oldCounts[region] + 1);
    expect(scopedCheckpoint.people.filter(hasAsianTag)).toEqual(
      before.people.filter(hasAsianTag),
    );
    const both = { ...emptyFilters, identity: "asian", response: "documented" };
    expect(
      filterPeople(scopedCheckpoint.people, both, scopedCheckpoint).length,
    ).toBe(filterPeople(before.people, both, before).length + 1);
    expect(
      dataset.people.find((person) => person.id === "chi-osse")!.showAsianTag,
    ).toBe(false);
    for (const id of ["larry-he", "stephen-t-chan"])
      expect(
        hasAsianTag(dataset.people.find((person) => person.id === id)!),
      ).toBe(true);
  });
});

describe("attributed senator statements and Meng's authored followup", () => {
  const addendum = dataset.meta.researchBatches!.find(
    (item) => item.id === "congress-event-2026-12-08-checkpoint-2",
  )!;
  const ids = new Set(addendum.eventIds);
  const before = {
    ...dataset,
    events: dataset.events.filter((event) => !ids.has(event.id)),
    reviews: dataset.reviews.filter(
      (review) => !addendum.reviewIds!.includes(review.id),
    ),
  };
  const event = (id: string) =>
    dataset.events.find((event) => event.id === id)!;

  it("restores Gillibrand's existing profile and transitions Duckworth without adding people or changing individual markers", () => {
    expect(integrityErrors(dataset)).toEqual([]);
    expect(addendum.profileIds).toEqual([]);
    expect(
      dataset.people.filter((person) => person.id === "kirsten-gillibrand"),
    ).toHaveLength(1);
    const gillibrand = dataset.people.find(
      (person) => person.id === "kirsten-gillibrand",
    )!;
    expect(gillibrand.showAsianTag).toBeUndefined();
    expect(gillibrand.offices[0]).toMatchObject({
      title: "U.S. Senator · New York",
      status: "current",
      asOf: "2026-12-07",
    });
    expect(
      filterPeople(
        before.people,
        { ...emptyFilters, query: "Kirsten Gillibrand" },
        before,
      ),
    ).toEqual([]);
    expect(
      filterPeople(
        dataset.people,
        { ...emptyFilters, query: "Kirsten Gillibrand" },
        dataset,
      ),
    ).toEqual([gillibrand]);
    expect(responseCardStatus("tammy-duckworth", before).responded).toBe(false);
    expect(responseCardStatus("tammy-duckworth", dataset)).toMatchObject({
      responded: true,
      dateUnknown: false,
      earliest: expect.objectContaining({ date: "2026-12-05" }),
    });
    const prior = summarize(before);
    expect(summarize(dataset)).toMatchObject({
      people: prior.people + 1,
      documented: prior.documented + 2,
      events: prior.events + 3,
    });
    const current = summarize(dataset);
    expect(current.unresearched + current.researchIncomplete).toBe(
      prior.unresearched + prior.researchIncomplete - 1,
    );
    expect(dataset.people.filter(hasAsianTag)).toEqual(
      before.people.filter(hasAsianTag),
    );
    const both = { ...emptyFilters, identity: "asian", response: "documented" };
    expect(filterPeople(dataset.people, both, dataset)).toHaveLength(
      filterPeople(before.people, both, before).length + 1,
    );
  });

  it("retains both archive messages with recovered native dates without borrowing the archive clock or claiming attendance", () => {
    const archiveId = "congress-dec6-capac-attributed-statement-gallery";
    const archive = dataset.sources.find((source) => source.id === archiveId)!;
    expect(archive.publishedOn).toBe("2026-12-06");
    const messages = dataset.events.filter((event) =>
      event.sourceIds.includes(archiveId),
    );
    expect(messages.map((event) => event.id)).toEqual([
      "duckworth-undated-liang-condolences",
      "gillibrand-undated-liang-prayers",
    ]);
    for (const message of messages) {
      expect(message.evidence).toBe("primary");
      expect(message.date).toBe(
        message.personId === "tammy-duckworth" ? "2026-12-05" : "2026-12-04",
      );
      expect(message.occurredAt).toBe(
        message.personId === "tammy-duckworth"
          ? "2026-12-05T14:17:42.000Z"
          : "2026-12-04T21:22:07.000Z",
      );
      expect(message.originalUrl).toMatch(/^https:\/\/x.com\//);
      expect(message.sharedStatementId).toBeUndefined();
      expect(message.sharedEvidenceId).toBeUndefined();
      expect(message.publicStatement).toBe(true);
      expect(message.actions).toEqual(["statement"]);
      expect(responseTiming(message, dataset.meta.deathDate)).toMatchObject({
        calendarDays: message.personId === "tammy-duckworth" ? 1 : 0,
        band: message.personId === "tammy-duckworth" ? "middle" : "early",
      });
    }
    expect(statementCounts(dataset, emptyFilters).IL).toBe(
      (statementCounts(before, emptyFilters).IL ?? 0) + 1,
    );
    expect(statementCounts(dataset, emptyFilters).NY).toBe(
      statementCounts(before, emptyFilters).NY + 1,
    );
    const house = dataset.meta.sharedEvidence!.find(
      (item) => item.id === "house-dec8-liang-moment-of-silence",
    )!;
    expect(house.personIds).not.toContain("tammy-duckworth");
    expect(house.personIds).not.toContain("kirsten-gillibrand");
  });

  it("keeps Meng's exact native-time authored caption and Instagram copy as one followup without replacing any earlier response", () => {
    const caption = event("grace-meng-dec8-federal-response-post");
    expect(caption).toMatchObject({
      date: "2026-12-08",
      kind: "statement",
      evidence: "primary",
      occurredAt: "2026-12-09T01:57:35.809Z",
      timeZone: "America/New_York",
      actions: ["statement", "accountability", "policy"],
    });
    expect(caption.sourceIds).toHaveLength(2);
    expect(caption.additionalEvidenceUrls).toEqual([
      "https://www.instagram.com/repgracemeng/reel/DgtbsHku4Ml/",
    ]);
    expect(caption.sharedEvidenceId).toBeUndefined();
    expect(caption.summary).toContain("not enacted appropriations");
    expect(responseTiming(caption, dataset.meta.deathDate)).toMatchObject({
      date: "2026-12-08",
      timeText: "8:57 PM EST",
      calendarDays: 4,
    });
    expect(eventsFor("grace-meng", dataset.events)).toHaveLength(
      eventsFor("grace-meng", before.events).length + 1,
    );
    expect(earliestDocumentedResponse("grace-meng", dataset.events)).toEqual(
      earliestDocumentedResponse("grace-meng", before.events),
    );
    for (const prior of before.events.filter(
      (event) => event.personId === "grace-meng",
    ))
      expect(event(prior.id)).toEqual(prior);
  });

  it("adds only three positive reviews while retaining the earlier incomplete Duckworth review and other unresolved searches", () => {
    expect(addendum.stage).toBe("partial-checkpoint");
    expect(addendum.responsePersonIds).toEqual([
      "tammy-duckworth",
      "kirsten-gillibrand",
      "grace-meng",
    ]);
    expect(addendum.reviewIds).toHaveLength(3);
    for (const id of addendum.responsePersonIds!) {
      const review = latestSearch(
        id,
        dataset.reviews.filter((review) =>
          addendum.reviewIds!.includes(review.id),
        ),
      )!;
      expect(addendum.reviewIds).toContain(review.id);
      expect(review.checkedAt).toBe(addendum.cutoff);
      expect(review.outcome).toBe("response-found");
      expect(review.humanReviewed).toBe(false);
    }
    expect(
      dataset.reviews.find(
        (review) =>
          review.id === "public-update-final-tammy-duckworth-2026-12-08",
      )!.outcome,
    ).toBe("research-incomplete");
    for (const id of ["michelle-wu", "marilyn-strickland"])
      expect(latestSearch(id, reviewsThrough(addendum.cutoff!))).toEqual(
        latestSearch(id, reviewsThrough(addendum.cutoff!, before.reviews)),
      );
    for (const id of addendum.eventIds)
      expect(dataset.events.filter((event) => event.id === id)).toHaveLength(1);
  });
});
