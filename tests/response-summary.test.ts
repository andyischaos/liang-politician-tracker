import { describe, expect, it } from "vitest";
import { dataset } from "../src/lib/dataset";
import { eventSchema } from "../src/lib/schema";
import {
  earliestDocumentedResponse,
  responseActionSummary,
  responseCalendarDate,
  responseCardStatus,
  responseTiming,
  responseTimingBand,
} from "../src/lib/response-summary";

const original = dataset.events[0];
describe("response timing from the December 4 New York calendar-day reference", () => {
  it.each([
    ["2026-12-04", "early", "Same day as Liang’s death"],
    ["2026-12-05", "middle", "1 day after Dec 4"],
    ["2026-12-06", "middle", "2 days after Dec 4"],
    ["2026-12-07", "late", "3 days after Dec 4"],
    ["2026-12-02", "early", "2 days before Dec 4"],
  ])(
    "labels %s honestly and keeps the fixed color window",
    (date, band, elapsed) => {
      const event = eventSchema.parse({
        ...original,
        date,
        dateBasis: "new-york",
      });
      const timing = responseTiming(event, "2026-12-04");
      expect(timing.band).toBe(band);
      expect(timing.elapsedLabel).toBe(elapsed);
      expect(timing.compactLabel).toBe(
        date === "2026-12-04"
          ? "Same day as Liang’s death"
          : elapsed.replace("Dec 4", "Liang’s death"),
      );
      expect(timing.timeText).toBeNull();
      expect(timing.precision).toContain("time not recorded");
    },
  );
  it.each([
    ["2026-12-05T04:59:59Z", "2026-12-04", "early"],
    ["2026-12-05T05:00:00Z", "2026-12-05", "middle"],
    ["2026-12-07T04:59:59Z", "2026-12-06", "middle"],
    ["2026-12-07T05:00:00Z", "2026-12-07", "late"],
  ])(
    "uses the New York date rather than UTC at %s",
    (occurredAt, date, band) => {
      const event = eventSchema.parse({ ...original, occurredAt });
      expect(responseCalendarDate(event)).toBe(date);
      expect(responseTiming(event, "2026-12-04").band).toBe(band);
    },
  );
  it("does not invent a timezone or timestamp for date-only source displays", () => {
    const event = dataset.events.find(
      (event) => event.id === "kim-dec4-statement",
    )!;
    const result = responseTiming(event, "2026-12-04");
    expect(result.date).toBe("2026-12-04");
    expect(result.timeText).toBeNull();
    expect(result.precision).toBe("Source date · time / timezone unverified");
    expect(responseTimingBand(null)).toBe("none");
  });
  it("orders exact times by their instant, not the spelling of their UTC offset", () => {
    const early = eventSchema.parse({
      ...original,
      id: "early-instant",
      occurredAt: "2026-12-05T05:30:00Z",
    });
    const later = eventSchema.parse({
      ...original,
      id: "later-instant",
      occurredAt: "2026-12-05T01:00:00-05:00",
    });
    expect(
      earliestDocumentedResponse(original.personId, [later, early])?.id,
    ).toBe("early-instant");
  });
  it("rejects an exact timestamp attached to an unknown calendar date", () => {
    expect(
      eventSchema.safeParse({
        ...original,
        date: null,
        occurredAt: "2026-12-05T01:29:29Z",
      }).success,
    ).toBe(false);
  });
});
describe("per-politician card summaries", () => {
  it("takes one earliest documented response and deduplicates action categories across multiple posts", () => {
    const events = dataset.events
      .filter((event) => event.personId === "zohran-kwame-mamdani")
      .reverse();
    expect(
      earliestDocumentedResponse("zohran-kwame-mamdani", events)?.date,
    ).toBe("2026-12-02");
    const summary = responseActionSummary("zohran-kwame-mamdani", [
      ...events,
      ...events,
    ]);
    expect(summary.map((action) => action.id)).toEqual([
      "statement",
      "accountability",
      "family-assistance",
      "meeting",
      "official-action",
      "policy",
      "other",
    ]);
    expect(
      responseActionSummary("donald-trump", dataset.events).find(
        (action) => action.id === "official-action",
      )?.commitmentOnly,
    ).toBe(false);
  });
  it("never converts missing research into a claim of never responding", () => {
    const missing = responseCardStatus("marilyn-strickland", dataset);
    expect(missing.label).toBe("No response recorded");
    expect(missing.note).toContain("research incomplete");
    expect(missing.earliest).toBeUndefined();
    expect(responseCardStatus("andy-kim", dataset).label).toBe("Responded");
  });
  it("retains undated followups without replacing the earliest known response with their review date", () => {
    const entries = [
      eventSchema.parse({
        ...original,
        id: "known-earlier-response",
        date: "2026-12-01",
      }),
      eventSchema.parse({
        ...original,
        id: "known-followup-response",
        date: "2026-12-05",
      }),
      eventSchema.parse({
        ...original,
        id: "unknown-followup-response",
        date: null,
        review: { ...original.review, checkedOn: "2026-12-08" },
      }),
    ];
    const data = { events: [...entries].reverse(), reviews: [] };
    const status = responseCardStatus(original.personId, data);
    expect(status.responded).toBe(true);
    expect(status.earliest!.id).toBe("known-earlier-response");
    expect(status.note).toBe("Earliest dated evidence here");
    expect(data.events).toHaveLength(3);
    expect(responseTiming(entries[2], dataset.meta.deathDate)).toMatchObject({
      date: null,
      calendarDays: null,
      compactLabel: "Date unknown",
    });
  });
});
