import { describe, expect, it } from "vitest";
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
  hasPublicRemarks,
  latestSearch,
  statementCounts,
  summarize,
} from "../src/lib/tracker";

const batch = dataset.meta.researchBatches!.find(
  (item) => item.id === "public-update-2026-12-08-checkpoint-1",
)!;
const addedIds = new Set(batch.eventIds);
const eventById = (id: string) =>
  dataset.events.find((event) => event.id === id)!;
const finalEventIds = new Set(
  dataset.meta.researchBatches!.find(
    (item) => item.id === "public-update-2026-12-08-final",
  )!.eventIds,
);
const checkpointEvents = eventsThroughBatch(batch.id);

describe("partial public update checkpoint", () => {
  it("adds four distinct responses and upgrades eight entries without duplicating sources, threads or reprints", () => {
    expect(integrityErrors(dataset)).toEqual([]);
    expect(batch.stage).toBe("partial-checkpoint");
    expect(batch.profileIds).toEqual([]);
    expect(batch.eventIds).toHaveLength(4);
    expect(batch.upgradedEventIds).toHaveLength(8);
    expect(batch.sourceIds).toHaveLength(9);
    expect(new Set(batch.upgradedEventIds).size).toBe(8);
    for (const id of [...batch.eventIds, ...batch.upgradedEventIds]) {
      expect(dataset.events.filter((event) => event.id === id)).toHaveLength(1);
      expect(eventById(id).review.humanReviewed).toBe(false);
    }
    expect(new Set(dataset.sources.map((source) => source.url)).size).toBe(
      dataset.sources.length,
    );
    const column = eventById("malliotakis-dec7-authored-column");
    const letter = eventById("malliotakis-dec7-federal-letter");
    expect(column.sourceIds).toHaveLength(2);
    expect(column.kind).toBe("statement");
    expect(letter.kind).toBe("action");
    expect(column.originalUrl).not.toBe(letter.originalUrl);
    expect(
      dataset.events.filter((event) =>
        event.sourceIds.includes("update-dec8-malliotakis-column-reprint"),
      ),
    ).toEqual([column]);
    expect(
      dataset.events.filter((event) =>
        event.sourceIds.includes("update-dec8-meng-bluesky-dec1"),
      ),
    ).toHaveLength(1);
    expect(dataset.events.some((event) => event.personId === "ted-lieu")).toBe(
      false,
    );
  });

  it("retains Meng's December 1, 4 and 5 responses while deriving the card from the older newly found root", () => {
    const entries = eventsFor("grace-meng", checkpointEvents);
    expect(entries.map((event) => event.date)).toEqual([
      "2026-12-01",
      "2026-12-04",
      "2026-12-05",
    ]);
    expect(
      earliestDocumentedResponse(
        "grace-meng",
        checkpointEvents.filter((event) => !addedIds.has(event.id)),
      )!.date,
    ).toBe("2026-12-05");
    const first = responseCardStatus("grace-meng", dataset).earliest!;
    expect(first.id).toBe("meng-dec1-investigation-language-statement");
    expect(first.additionalEvidenceUrls).toEqual([
      "https://bsky.app/profile/meng.house.gov/post/3n3msd5f2ec2l",
    ]);
    expect(responseTiming(first, dataset.meta.deathDate)).toMatchObject({
      date: "2026-12-01",
      timeText: "12:43 PM EST",
      calendarDays: -3,
      band: "early",
      compactLabel: "3 days before Liang’s death",
    });
    expect(responseTiming(entries[1], dataset.meta.deathDate)).toMatchObject({
      date: "2026-12-04",
      timeText: "7:31 PM EST",
      calendarDays: 0,
      band: "early",
      compactLabel: "Same day as Liang’s death",
    });
    expect(entries[1].occurredAt).toBe("2026-12-05T00:31:23.434Z");
    expect(entries[2].id).toBe("meng-dec5-rally-speech");
  });

  it("keeps all Larry He followups, his earlier date and his existing distinct-speaker status", () => {
    const entries = eventsFor("larry-he", dataset.events);
    expect(entries).toHaveLength(6);
    expect(entries.map((event) => event.date)).toEqual([
      "2026-12-01",
      "2026-12-01",
      "2026-12-05",
      "2026-12-05",
      "2026-12-08",
      "2026-12-09",
    ]);
    const statement = eventById("larry-he-dec5-primary-statement");
    expect(statement).toMatchObject({
      dateBasis: "source-date",
      kind: "statement",
      evidence: "primary",
      publicStatement: true,
      actions: ["statement", "accountability"],
    });
    expect(statement.occurredAt).toBeUndefined();
    expect(responseTiming(statement, dataset.meta.deathDate).precision).toBe(
      "Source date · time / timezone unverified",
    );
    expect(earliestDocumentedResponse("larry-he", entries)!.date).toBe(
      "2026-12-01",
    );
    expect(
      dataset.people.find((person) => person.id === "larry-he")!.offices[0],
    ).toMatchObject({
      status: "elected",
      start: "2027-01-01",
    });
    const before = {
      ...dataset,
      events: dataset.events.filter((event) => !addedIds.has(event.id)),
    };
    expect(statementCounts(dataset, emptyFilters)).toEqual(
      statementCounts(before, emptyFilters),
    );
    expect(
      statementCounts(dataset, { ...emptyFilters, query: "Larry He" }).NY,
    ).toBe(1);
  });

  it("preserves minute precision without inventing publication seconds", () => {
    const column = eventById("malliotakis-dec7-authored-column");
    expect(column.occurredAt).toBe("2026-12-07T12:46-05:00");
    expect(responseTiming(column, dataset.meta.deathDate)).toMatchObject({
      date: "2026-12-07",
      timeText: "12:46 PM EST",
      precision: "New York time · minute precision",
      calendarDays: 3,
      band: "late",
    });
    expect(column.actions).toEqual(["statement", "accountability"]);
    expect(column.summary).toContain("not another letter");
    expect(
      eventById("malliotakis-dec7-federal-letter").occurredAt,
    ).toBeUndefined();
  });

  it("upgrades only Schumer's own ongoing-casework account and keeps unreviewed video and attendance from becoming unsupported speech", () => {
    const schumer = eventById("schumer-dec4-casework");
    expect(schumer.evidence).toBe("primary");
    expect(schumer.kind).toBe("action");
    expect(schumer.sourceIds).toEqual([
      "ap-dec5",
      "gothamist-rally",
      "update-dec8-schumer-bluesky-thread",
      "dec12-native-chuck-schumer-91c659cbe1",
    ]);
    expect(schumer.occurredAt).toBeUndefined();
    expect(schumer.dateNote).toContain("predates Liang's death");
    expect(schumer.summary).toContain("not completed issuance or travel");
    const announcement = eventById("gonzalez-dec7-murder-indictment");
    expect(announcement.evidence).toBe("reported");
    expect(announcement.sourceIds).toContain("gothamist-charges-dec7");
    expect(announcement.sourceIds).toContain(
      "update-dec8-gonzalez-native-announcement",
    );
    expect(announcement.occurredAt).toBeUndefined();
    expect(announcement.dateNote).toContain(
      "full video/audio was not reviewed",
    );
    const rally = dataset.events.filter(
      (event) =>
        batch.upgradedEventIds.includes(event.id) &&
        event.sourceIds.includes("update-dec8-aabany-rally-report"),
    );
    expect(rally).toHaveLength(6);
    for (const id of [
      "menin-dec5-rally",
      "liu-dec5-rally-attendance",
      "williams-dec5-rally-attendance",
      "larry-he-dec5-rally-organizing",
    ])
      expect(hasPublicRemarks(eventById(id))).toBe(false);
    expect(
      dataset.events.some(
        (event) =>
          event.id === "meng-dec5-rally-speech" &&
          event.sourceIds.includes("update-dec8-meng-capac-repost"),
      ),
    ).toBe(false);
  });

  it("records only nine targeted evidence checks while the current directory includes later batches", () => {
    expect(batch.responsePersonIds).toHaveLength(9);
    expect(batch.reviewIds).toHaveLength(9);
    const reviews = dataset.reviews.filter((review) =>
      batch.reviewIds!.includes(review.id),
    );
    expect(new Set(reviews.map((review) => review.personId))).toEqual(
      new Set(batch.responsePersonIds),
    );
    expect(
      reviews.every(
        (review) =>
          review.checkedAt === batch.cutoff &&
          review.outcome === "response-found" &&
          !review.humanReviewed,
      ),
    ).toBe(true);
    expect(batch.responsePersonIds).not.toContain("tammy-duckworth");
    expect(dataset.meta.researchAsOf).toBe("2026-12-07");
    expect(summarize(dataset)).toMatchObject({
      people: 159,
      documented: 137,
      events: 275,
      researchIncomplete: 21,
    });
    expect(dataset.people).toHaveLength(172);
  });
});

describe("completed finite public update review", () => {
  const final = dataset.meta.researchBatches!.find(
    (item) => item.id === "public-update-2026-12-08-final",
  )!;
  const additions = dataset.events.filter((event) =>
    final.eventIds.includes(event.id),
  );
  const before = {
    ...dataset,
    events: eventsThroughBatch(final.id).filter(
      (event) => !finalEventIds.has(event.id),
    ),
  };
  const scoped = { ...dataset, events: eventsThroughBatch(final.id) };

  it("integrates sixteen unique entries and ten source upgrades while retaining them in the current directory", () => {
    expect(integrityErrors(dataset)).toEqual([]);
    expect(final.stage).toBe("completed-bounded-review");
    expect(final.eventIds).toHaveLength(16);
    expect(final.upgradedEventIds).toHaveLength(10);
    expect(final.profileIds).toEqual([]);
    expect(
      additions.filter((event) => event.evidence === "primary"),
    ).toHaveLength(9);
    expect(
      additions.filter((event) => event.evidence === "reported"),
    ).toHaveLength(7);
    expect(additions.filter((event) => event.date === null)).toHaveLength(1);
    expect(
      final.sourceIds.filter(
        (id) => id.startsWith("update-dec8-") && !batch.sourceIds.includes(id),
      ),
    ).toHaveLength(24);
    expect(final.sourceIds).toContain("pass2-fox-case-interviews-dec7");
    for (const id of [
      ...final.eventIds,
      ...final.upgradedEventIds,
      ...batch.eventIds,
    ])
      expect(dataset.events.filter((event) => event.id === id)).toHaveLength(1);
    expect(final.eventIds.some((id) => batch.eventIds.includes(id))).toBe(
      false,
    );
    expect(new Set(dataset.sources.map((source) => source.url)).size).toBe(
      dataset.sources.length,
    );
    expect(dataset.people).toHaveLength(172);
    expect(summarize(dataset)).toMatchObject({
      people: 159,
      documented: 137,
      events: 275,
      researchIncomplete: 21,
    });
  });

  it.each([
    ["susan-zhuang", "2026-12-03", "2026-11-30", -4, 7],
    ["hakeem-jeffries", "2026-12-05", "2026-12-01", -3, 3],
    ["jumaane-williams", "2026-12-04", "2026-12-03", -1, 5],
  ])(
    "keeps all %s followups and moves only the summary to its newly established older date",
    (personId, oldDate, newDate, days, entryCount) => {
      expect(earliestDocumentedResponse(personId, before.events)!.date).toBe(
        oldDate,
      );
      const entries = eventsFor(personId, scoped.events);
      expect(entries).toHaveLength(entryCount);
      const earliest = responseCardStatus(personId, dataset).earliest!;
      expect(earliest.date).toBe(newDate);
      expect(responseTiming(earliest, dataset.meta.deathDate)).toMatchObject({
        date: newDate,
        calendarDays: days,
        band: "early",
      });
      for (const event of before.events.filter(
        (event) => event.personId === personId,
      ))
        expect(entries.find((item) => item.id === event.id)!.date).toBe(
          event.date,
        );
    },
  );

  it("attributes one reported visa initiative to two offices without inventing their work's start, completed visas or Jeffries's speech", () => {
    const shared = dataset.meta.sharedEvidence!.find(
      (item) => item.id === "zhuang-jeffries-dec1-reported-visa-work",
    )!;
    const entries = additions.filter(
      (event) => event.sharedEvidenceId === shared.id,
    );
    expect(shared.kind).toBe("occurrence");
    expect(entries).toHaveLength(2);
    expect(new Set(entries.map((event) => event.personId))).toEqual(
      new Set(["susan-zhuang", "hakeem-jeffries"]),
    );
    for (const event of entries) {
      expect(event).toMatchObject({
        date: "2026-12-01",
        kind: "action",
        evidence: "reported",
        publicStatement: false,
        actions: ["family-assistance"],
      });
      expect(event.sourceIds).toEqual([shared.sourceId]);
      expect(event.occurredAt).toBeUndefined();
    }
    const visit = eventById("zhuang-nov30-reported-hospital-visit");
    expect(visit.dateNote).toContain("Monday");
    expect(visit.date).toBe("2026-11-30");
    expect(visit.actions).toEqual(["meeting"]);
    expect(hasPublicRemarks(visit)).toBe(false);
  });

  it("retains Meng's pure repost with its own native action time without new authorship or another rally speech", () => {
    const repost = eventById("meng-dec6-capac-repost");
    expect(repost).toMatchObject({
      date: "2026-12-06",
      occurredAt: "2026-12-06T19:39:15.601Z",
      kind: "action",
      publicStatement: false,
      actions: ["reshare"],
      evidence: "primary",
    });
    expect(repost.occurredAt).not.toBe("2026-12-06T18:58:52.348Z");
    expect(repost.occurredAt).not.toBe("2026-12-06T19:39:15.846Z");
    expect(repost.sourceIds).toContain("update-dec8-meng-repost-record");
    expect(eventById("meng-dec5-rally-speech").sourceIds).not.toContain(
      "update-dec8-meng-capac-repost",
    );
    expect(hasPublicRemarks(repost)).toBe(false);
    expect(eventsFor("grace-meng", scoped.events)).toHaveLength(4);
    expect(earliestDocumentedResponse("grace-meng", dataset.events)!.date).toBe(
      "2026-12-01",
    );
    const williams = eventById("williams-dec3-bluesky-assault-statement");
    expect(williams.occurredAt).toBe("2026-12-03T17:23:40.302965112Z");
    expect(responseTiming(williams, dataset.meta.deathDate).timeText).toBe(
      "12:23 PM EST",
    );
    const quote = eventById("williams-dec7-visa-quote-statement");
    expect(quote.actions).toEqual(["statement", "reshare"]);
    expect(quote.actions).not.toContain("family-assistance");
    expect(quote.summary).toContain("building-collapse families");
  });

  it("adds only Levine's supported written remarks to the distinct-speaker count, not a podium speech or duplicate appearance", () => {
    const levine = eventById("levine-dec5-rally-attendance");
    expect(levine).toMatchObject({
      kind: "action",
      date: "2026-12-05",
      publicStatement: true,
      evidence: "reported",
      actions: ["rally", "statement"],
    });
    expect(levine.sourceIds).toEqual(
      expect.arrayContaining([
        "worldjournal-rally-dec6",
        "update-dec8-levine-rally-recap",
      ]),
    );
    expect(levine.occurredAt).toBeUndefined();
    expect(levine.summary).toContain("no podium speech");
    const withoutCaption = {
      ...scoped,
      events: scoped.events.map((event) =>
        event.id === levine.id ? { ...event, publicStatement: false } : event,
      ),
    };
    expect(statementCounts(scoped, emptyFilters).NY).toBe(34);
    expect(statementCounts(withoutCaption, emptyFilters).NY).toBe(33);
    expect(
      statementCounts(
        {
          ...scoped,
          events: [...scoped.events, ...additions],
        },
        emptyFilters,
      ),
    ).toEqual(statementCounts(scoped, emptyFilters));
  });

  it("records one future shared forum and its next-day reminder without marking it held or adopting the Boston proposal", () => {
    const forum = dataset.meta.sharedEvidence!.find(
      (item) => item.id === "zhuang-menin-dec9-proposed-safety-forum",
    )!;
    const hosts = additions.filter(
      (event) => event.sharedEvidenceId === forum.id,
    );
    expect(forum).toMatchObject({ kind: "document", date: "2026-12-07" });
    expect(hosts).toHaveLength(2);
    expect(new Set(hosts.map((event) => event.originalUrl)).size).toBe(1);
    for (const event of hosts)
      expect(event).toMatchObject({
        date: "2026-12-07",
        kind: "commitment",
        publicStatement: false,
        evidence: "primary",
        actions: ["other"],
      });
    expect(forum.note).toContain("December 9 at 7 PM");
    expect(forum.note).toContain("not separate publications");
    const reminder = eventById("zhuang-dec8-forum-reminder");
    expect(reminder.kind).toBe("commitment");
    expect(reminder.date).toBe("2026-12-08");
    expect(reminder.sharedEvidenceId).toBeUndefined();
    for (const id of [
      "murphy-undated-liang-resolution-proposal",
      "flynn-undated-liang-resolution-proposal",
    ])
      expect(eventById(id)).toMatchObject({
        date: null,
        kind: "commitment",
        publicStatement: false,
      });
    expect(eventById("murphy-dec7-resolution-followup")).toMatchObject({
      date: "2026-12-07",
      kind: "commitment",
      publicStatement: true,
    });
    expect(
      eventsFor("michelle-wu", dataset.events).filter(
        (event) => event.sharedEvidenceId === forum.id,
      ),
    ).toEqual([]);
  });

  it("keeps cross-publications and language versions on their original events without changing occurrence dates or Trump attribution", () => {
    expect(eventById("mamdani-dec2-statement")).toMatchObject({
      date: "2026-12-02",
      evidence: "primary",
    });
    for (const id of ["mamdani-dec4-visit", "mamdani-dec4-condolences"]) {
      expect(eventById(id).date).toBe("2026-12-04");
      expect(eventById(id).dateNote).toContain("00:01");
      expect(eventById(id).sourceIds).toContain(
        "update-dec8-mayor-condolences-bluesky",
      );
    }
    expect(eventById("trump-dec6-visas").evidence).toBe("reported");
    expect(eventById("trump-dec6-visas").occurredAt).toBeUndefined();
    expect(eventById("chu-dec7-primary-statement").date).toBe("2026-12-07");
    for (const id of [
      "update-dec8-chu-bluesky-traditional",
      "update-dec8-chu-bluesky-simplified",
    ]) {
      expect(eventById("chu-dec7-primary-statement").sourceIds).toContain(id);
      expect(
        dataset.sources.find((source) => source.id === id)!.publishedOn,
      ).toBe("2026-12-08");
    }
    expect(eventsFor("judy-chu", scoped.events)).toHaveLength(1);
    expect(eventsFor("andy-kim", scoped.events)).toHaveLength(1);
    expect(eventById("kim-dec4-statement").occurredAt).toBeUndefined();
  });

  it("preserves reported-versus-primary limits and unknown dates instead of borrowing article or media times", () => {
    const zhuang = eventById("zhuang-dec4-reported-death-statement");
    expect(zhuang.evidence).toBe("reported");
    expect(zhuang.date).toBe("2026-12-04");
    expect(zhuang.occurredAt).toBeUndefined();
    expect(zhuang.dateNote).toContain("image itself was not exposed");
    const paladino = eventById("paladino-undated-reported-case-interview");
    expect(paladino.date).toBeNull();
    expect(
      responseTiming(paladino, dataset.meta.deathDate).calendarDays,
    ).toBeNull();
    expect(eventById("flynn-dec6-reported-interview").date).toBe("2026-12-06");
    expect(
      dataset.sources.find(
        (source) => source.id === "update-dec8-boston-dec6-interviews",
      )!.publishedOn,
    ).toBe("2026-12-08");
    expect(eventById("trump-dec7-reported-punishment-remarks").date).toBe(
      "2026-12-07",
    );
    expect(
      eventById("wong-reported-enforcement-statement-date-unresolved").date,
    ).toBe("2026-12-04");
    expect(eventById("wong-dec7-newsnation-caption").dateNote).toContain(
      "unreviewed full interview",
    );
    expect(eventById("wong-dec7-newsnation-caption").evidence).toBe("primary");
  });

  it("refreshes exactly the pinned 57 response-review logs while retaining access gaps, earlier provenance and omitted profiles' dates", () => {
    expect(final.responsePersonIds).toHaveLength(57);
    expect(new Set(final.responsePersonIds).size).toBe(57);
    expect(final.reviewIds).toHaveLength(57);
    const historicalReviews = dataset.reviews.filter((review) =>
      final.reviewIds!.includes(review.id),
    );
    for (const id of final.responsePersonIds!) {
      const review = latestSearch(id, historicalReviews)!;
      expect(final.reviewIds).toContain(review.id);
      expect(review.checkedAt).toBe("2026-12-08T17:08:16.197094+00:00");
      expect(review.humanReviewed).toBe(false);
      expect(review.queries.length).toBeGreaterThan(0);
      expect(review.visits!.length).toBeGreaterThan(0);
      expect(review.accessGaps!.length).toBeGreaterThan(0);
      expect(review.outcome).not.toBe("no-response-found");
    }
    for (const person of dataset.people.filter(
      (person) => !final.responsePersonIds!.includes(person.id),
    ))
      expect(final.reviewIds).not.toContain(
        latestSearch(person.id, dataset.reviews)?.id,
      );
    expect(dataset.meta.researchAsOf).toBe("2026-12-07");
    expect(dataset.meta.xAudit!.personIds).toHaveLength(68);
    for (const id of batch.reviewIds!)
      expect(dataset.reviews.filter((review) => review.id === id)).toHaveLength(
        1,
      );
    expect(latestSearch("tammy-duckworth", historicalReviews)!.outcome).toBe(
      "research-incomplete",
    );
    expect(latestSearch("ted-lieu", historicalReviews)!.notes).toContain(
      "separate public overlay",
    );
    expect(eventsFor("ted-lieu", dataset.events)).toEqual([]);
  });
});
