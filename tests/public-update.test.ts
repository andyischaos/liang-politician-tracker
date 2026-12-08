import { describe, expect, it } from "vitest";
import { dataset } from "../src/lib/dataset";
import { integrityErrors } from "../src/lib/integrity";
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
    const entries = eventsFor("grace-meng", dataset.events);
    expect(entries.map((event) => event.date)).toEqual([
      "2026-12-01",
      "2026-12-04",
      "2026-12-05",
    ]);
    expect(
      earliestDocumentedResponse(
        "grace-meng",
        dataset.events.filter((event) => !addedIds.has(event.id)),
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
    expect(entries).toHaveLength(4);
    expect(entries.map((event) => event.date)).toEqual([
      "2026-12-01",
      "2026-12-01",
      "2026-12-05",
      "2026-12-05",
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
    const rally = dataset.events.filter((event) =>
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
      dataset.sources.some(
        (source) => source.id === "update-dec8-meng-capac-repost",
      ),
    ).toBe(false);
    expect(
      dataset.events.some((event) =>
        event.sourceIds.includes("update-dec8-meng-capac-repost"),
      ),
    ).toBe(false);
  });

  it("records only nine targeted evidence checks, not a completed 57-person refresh or newly completed no-record searches", () => {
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
    expect(latestSearch("tammy-duckworth", dataset.reviews)!.id).toBe(
      "response-pass2-final-tammy-duckworth-2026-12-08",
    );
    expect(dataset.meta.researchAsOf).toBe("2026-12-07");
    expect(summarize(dataset)).toMatchObject({
      people: 57,
      documented: 47,
      events: 74,
      researchIncomplete: 10,
    });
    expect(dataset.people).toHaveLength(75);
  });
});
