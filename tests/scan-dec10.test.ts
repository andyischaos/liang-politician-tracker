import { describe, expect, it } from "vitest";
import { dataset } from "../src/lib/dataset";
import { integrityErrors } from "../src/lib/integrity";
import { eventsThroughBatch, reviewsThrough } from "./research-fixtures";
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
  statementCounts,
  summarize,
} from "../src/lib/tracker";

const batch = dataset.meta.researchBatches!.find(
  (item) => item.id === "public-rescan-2026-12-10-checkpoint-1",
)!;
const ids = new Set(batch.eventIds);
const additions = dataset.events.filter((event) => ids.has(event.id));
const checkpoint = {
  ...dataset,
  events: eventsThroughBatch(batch.id),
  reviews: reviewsThrough(batch.cutoff!),
};
const before = {
  ...checkpoint,
  events: checkpoint.events.filter((event) => !ids.has(event.id)),
  reviews: reviewsThrough(batch.cutoff!).filter(
    (review) => !batch.reviewIds!.includes(review.id),
  ),
};
const event = (id: string) => additions.find((item) => item.id === id)!;

describe("first partial December 10 rescan checkpoint", () => {
  it("adds only the eight resolved people's positive checks without creating profiles, flags or a completed full-roster claim", () => {
    expect(integrityErrors(dataset)).toEqual([]);
    expect(batch.stage).toBe("partial-checkpoint");
    expect(batch.profileIds).toEqual([]);
    expect(batch.eventIds).toHaveLength(9);
    expect(batch.reviewIds).toHaveLength(8);
    expect(new Set(batch.responsePersonIds)).toEqual(
      new Set(additions.map((item) => item.personId)),
    );
    const prior = summarize(before);
    expect(summarize(checkpoint)).toMatchObject({
      people: prior.people + 1,
      documented: prior.documented + 2,
      events: prior.events + 9,
    });
    const current = summarize(checkpoint);
    expect(current.unresearched + current.researchIncomplete).toBe(
      prior.unresearched + prior.researchIncomplete - 1,
    );
  });

  describe("second partial December 10 rescan checkpoint", () => {
    const second = dataset.meta.researchBatches!.find(
      (item) => item.id === "public-rescan-2026-12-10-checkpoint-2",
    )!;
    const additions = dataset.events.filter((event) =>
      second.eventIds.includes(event.id),
    );
    const byId = (id: string) =>
      dataset.events.find((event) => event.id === id)!;

    it("adds thirteen distinct records and eight untagged current profiles without repeating the first checkpoint", () => {
      expect(integrityErrors(dataset)).toEqual([]);
      expect(second.stage).toBe("partial-checkpoint");
      expect(second.eventIds).toHaveLength(13);
      expect(second.profileIds).toHaveLength(8);
      expect(second.reviewIds).toHaveLength(13);
      expect(second.upgradedEventIds).toHaveLength(4);
      expect(second.eventIds.some((id) => batch.eventIds.includes(id))).toBe(
        false,
      );
      for (const id of second.profileIds) {
        const person = dataset.people.find((person) => person.id === id)!;
        expect(person.identity).toMatchObject({
          category: "unverified",
          sourceIds: [],
        });
        expect(person.showAsianTag).toBeUndefined();
        expect(person.offices[0].status).toBe("current");
      }
      for (const id of second.eventIds)
        expect(dataset.events.filter((event) => event.id === id)).toHaveLength(
          1,
        );
      expect(
        additions.filter((event) => event.evidence === "primary"),
      ).toHaveLength(9);
      expect(
        additions.filter((event) => event.evidence === "reported"),
      ).toHaveLength(4);
      expect(additions.every((event) => event.occurredAt === undefined)).toBe(
        true,
      );
      expect(new Set(dataset.sources.map((source) => source.url)).size).toBe(
        dataset.sources.length,
      );
    });

    it("records one adopted Boston resolution while keeping historical proposal dates unknown and the commission a request", () => {
      const shared = dataset.meta.sharedEvidence!.find(
        (item) => item.id === "boston-dec9-liang-resolution-2318",
      )!;
      expect(
        additions.filter((event) => event.sharedEvidenceId === shared.id),
      ).toHaveLength(5);
      expect(shared.note).toContain("One December 9");
      expect(shared.note).toContain("04:08:48–04:08:55");
      expect(shared.note).toContain("not wall-clock times");
      for (const id of [
        "murphy-undated-liang-resolution-proposal",
        "flynn-undated-liang-resolution-proposal",
      ]) {
        expect(byId(id).date).toBeNull();
        expect(byId(id).kind).toBe("commitment");
        expect(byId(id).summary).toContain("now confirms unanimous adoption");
      }
      expect(byId("ed-flynn-dec9-boston-liang-resolution").summary).toContain(
        "commission remained a request",
      );
      expect(
        earliestDocumentedResponse("erin-murphy", dataset.events)!.date,
      ).toBe("2026-12-06");
      expect(earliestDocumentedResponse("ed-flynn", dataset.events)!.date).toBe(
        "2026-12-05",
      );
      expect(
        dataset.people.find((person) => person.id === "ruthzee-louijeune")!
          .offices[0].title,
      ).toBe("Boston City Councilor · At-Large");
    });

    it("uses actual SF captions for four named speeches without claiming passage, a completed memorial adjournment or vigil attendance", () => {
      const shared = dataset.meta.sharedEvidence!.find(
        (item) => item.id === "sf-dec8-liang-memorial-business",
      )!;
      const speeches = additions.filter(
        (event) => event.sharedEvidenceId === shared.id,
      );
      expect(speeches).toHaveLength(4);
      for (const speech of speeches) {
        expect(speech.sourceIds).toContain("dec10-sf-dec8-official-captions");
        expect(speech.date).toBe("2026-12-08");
        expect(speech.occurredAt).toBeUndefined();
        expect(speech.publicStatement).toBe(true);
      }
      expect(byId("alan-wong-dec8-sf-liang-remarks").summary).toContain(
        "could not attend",
      );
      expect(byId("alan-wong-dec8-sf-liang-remarks").summary).toContain(
        "do not establish resolution adoption",
      );
      expect(byId("chyanne-chen-dec8-sf-liang-remarks").summary).toContain(
        "final adjournment deferred",
      );
      expect(byId("bilal-mahmood-dec8-sf-liang-remarks").dateNote).toContain(
        "00:20:19",
      );
      expect(byId("bilal-mahmood-dec8-sf-liang-remarks").summary).toContain(
        "different earlier vigil",
      );
    });

    it("distinguishes the reported roundtable, future shared vigil and attributed sentencing commentary", () => {
      const roundtable = byId("mamdani-dec9-aapi-safety-roundtable");
      expect(roundtable).toMatchObject({
        date: "2026-12-09",
        kind: "action",
        evidence: "reported",
      });
      expect(roundtable.occurredAt).toBeUndefined();
      expect(roundtable.sharedEvidenceId).toBeUndefined();
      const vigil = additions.filter(
        (event) =>
          event.sharedEvidenceId === "chan-chang-dec9-vigil-announcement",
      );
      expect(vigil).toHaveLength(2);
      for (const event of vigil) {
        expect(event.kind).toBe("commitment");
        expect(event.date).toBe("2026-12-09");
        expect(event.summary).toContain("not a completed vigil");
      }
      const mace = byId("nancy-mace-dec8-liang-interview");
      expect(mace.evidence).toBe("reported");
      expect(mace.date).toBe("2026-12-08");
      expect(mace.summary).toContain("constitutional restrictions");
      expect(mace.occurredAt).toBeUndefined();
    });
  });

  it("preserves existing profile flags and the first checkpoint's scoped reviews", () => {
    expect(dataset.people).toEqual(before.people);
    expect(dataset.people.filter(hasAsianTag)).toEqual(
      before.people.filter(hasAsianTag),
    );
    for (const id of batch.responsePersonIds!) {
      const review = latestSearch(
        id,
        dataset.reviews.filter((review) =>
          batch.reviewIds!.includes(review.id),
        ),
      )!;
      expect(batch.reviewIds).toContain(review.id);
      expect(review.checkedAt).toBe(batch.cutoff);
      expect(review.outcome).toBe("response-found");
      expect(review.humanReviewed).toBe(false);
      expect(review.scope).toContain("not a completed full-roster");
    }
    for (const id of ["michelle-wu", "marilyn-strickland", "young-kim"])
      expect(latestSearch(id, reviewsThrough(batch.cutoff!))).toEqual(
        latestSearch(id, before.reviews),
      );
    expect(dataset.meta.xAudit!.personIds).toHaveLength(68);
    expect(dataset.meta.researchAsOf).toBe("2026-12-07");
  });

  it("records the completed forum once without turning earlier announcements, staffing requests or an incoming senator into enacted action", () => {
    const group = dataset.meta.sharedEvidence!.find(
      (item) => item.id === "brooklyn-dec9-liang-safety-townhall",
    )!;
    const participants = additions.filter(
      (item) => item.sharedEvidenceId === group.id,
    );
    expect(group.kind).toBe("occurrence");
    expect(group.personIds).toEqual([
      "susan-zhuang",
      "julie-menin",
      "larry-he",
    ]);
    expect(participants).toHaveLength(3);
    for (const item of participants) {
      expect(item.date).toBe("2026-12-09");
      expect(item.sourceIds).toContain(group.sourceId);
      expect(item.occurredAt).toBeUndefined();
      expect(hasPublicRemarks(item)).toBe(true);
    }
    const he = event("larry-he-dec9-safety-townhall");
    expect(he.evidence).toBe("reported");
    expect(he.actions).not.toContain("official-action");
    expect(
      dataset.people.find((person) => person.id === "larry-he")!.offices[0]
        .status,
    ).toBe("elected");
    expect(event("julie-menin-dec9-safety-townhall").summary).toContain(
      "not enacted appropriations, hires or disbursements",
    );
    for (const id of [
      "zhuang-dec7-safety-forum-announcement",
      "menin-dec7-safety-forum-announcement",
      "zhuang-dec8-forum-reminder",
    ]) {
      const original = before.events.find((item) => item.id === id)!;
      expect(dataset.events.find((item) => item.id === id)).toEqual(original);
      expect(original.kind).toBe("commitment");
    }
    for (const id of group.personIds)
      expect(earliestDocumentedResponse(id, dataset.events)).toEqual(
        earliestDocumentedResponse(id, before.events),
      );
  });

  it("groups three separate Council quotations by source document without inferring joint signatures or forum attendance", () => {
    const group = dataset.meta.sharedEvidence!.find(
      (item) => item.id === "council-dec9-liang-safety-statements",
    )!;
    expect(group.kind).toBe("document");
    expect(group.personIds).toEqual(["linda-lee", "sandra-ung", "phil-wong"]);
    const quotes = additions.filter(
      (item) => item.sharedEvidenceId === group.id,
    );
    expect(quotes).toHaveLength(3);
    for (const item of quotes) {
      expect(item.kind).toBe("statement");
      expect(item.sourceIds).toContain(group.sourceId);
      expect(item.sharedStatementId).toBeUndefined();
      expect(item.occurredAt).toBeUndefined();
    }
    const forum = dataset.meta.sharedEvidence!.find(
      (item) => item.id === "brooklyn-dec9-liang-safety-townhall",
    )!;
    for (const id of group.personIds) expect(forum.personIds).not.toContain(id);
    expect(
      dataset.sources.find(
        (source) => source.id === "dec10-ny1-dec9-townhall-report",
      )!.publishedOn,
    ).toBe("2026-12-09");
    expect(
      dataset.sources.find(
        (source) => source.id === "dec10-abc-brooklyn-forum-report",
      )!.publishedOn,
    ).toBe("2026-12-09");
  });

  it("separates Matsui's earlier self-attested participation from her later two-part authored thread and counts her once", () => {
    const participation = event("doris-matsui-dec8-house-moment-of-silence");
    const statement = event("doris-matsui-dec9-liang-thread");
    expect(responseCardStatus("doris-matsui", before).responded).toBe(false);
    expect(participation).toMatchObject({
      date: "2026-12-08",
      evidence: "primary",
      publicStatement: false,
      sharedEvidenceId: "house-dec8-liang-moment-of-silence",
    });
    expect(participation.occurredAt).toBeUndefined();
    expect(responseTiming(participation, dataset.meta.deathDate)).toMatchObject(
      {
        calendarDays: 4,
        band: "late",
        timeText: null,
      },
    );
    expect(statement.occurredAt).toBe("2026-12-10T01:10:13.000Z");
    expect(statement.additionalEvidenceUrls).toHaveLength(2);
    expect(responseTiming(statement, dataset.meta.deathDate)).toMatchObject({
      date: "2026-12-09",
      timeText: "8:10 PM EST",
      calendarDays: 5,
    });
    expect(eventsFor("doris-matsui", dataset.events)).toHaveLength(3);
    expect(earliestDocumentedResponse("doris-matsui", dataset.events)!.id).toBe(
      participation.id,
    );
    const house = dataset.meta.sharedEvidence!.find(
      (item) => item.id === participation.sharedEvidenceId,
    )!;
    expect(house.personIds).toHaveLength(11);
    expect(house.personIds).toContain("doris-matsui");
    expect(
      statementCounts(dataset, { ...emptyFilters, query: "Doris Matsui" }).CA,
    ).toBe(1);
  });

  it("restores Thanedar's existing MI-13 profile with no new marker and retains exact New York timing", () => {
    const person = dataset.people.find(
      (person) => person.id === "shri-thanedar",
    )!;
    expect(dataset.people.filter((item) => item.id === person.id)).toHaveLength(
      1,
    );
    expect(person.showAsianTag).toBeUndefined();
    expect(person.offices[0]).toMatchObject({
      title: "U.S. Representative · MI-13",
      status: "current",
      asOf: "2026-12-07",
    });
    expect(
      filterPeople(
        before.people,
        { ...emptyFilters, query: person.name },
        before,
      ),
    ).toEqual([]);
    expect(
      filterPeople(
        dataset.people,
        { ...emptyFilters, query: person.name },
        dataset,
      ),
    ).toEqual([person]);
    const statement = event("shri-thanedar-dec10-liang-condolences");
    expect(responseTiming(statement, dataset.meta.deathDate)).toMatchObject({
      date: "2026-12-10",
      timeText: "4:11 PM EST",
      calendarDays: 6,
      band: "late",
    });
    expect(statement.actions).toEqual(["statement"]);
    for (const id of batch.eventIds)
      expect(dataset.events.filter((item) => item.id === id)).toHaveLength(1);
    expect(statementCounts(checkpoint, emptyFilters)).toEqual({
      ...statementCounts(before, emptyFilters),
      CA: statementCounts(before, emptyFilters).CA + 1,
      MI: 1,
    });
    expect(dataset.events.some((item) => item.personId === "ted-lieu")).toBe(
      false,
    );
  });
});
