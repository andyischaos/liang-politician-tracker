import { describe, expect, it } from "vitest";
import { dataset } from "../src/lib/dataset";
import { integrityErrors } from "../src/lib/integrity";
import { eventSchema, isoDate, searchReviewSchema } from "../src/lib/schema";
import {
  contributionUrl,
  emptyFilters,
  eventsFor,
  filterPeople,
  responseStatus,
  summarize,
  statementCounts,
  statementColor,
} from "../src/lib/tracker";
import states from "../src/assets/us-states.json";
import { fipsToRegion } from "../src/lib/regions";

describe("sourced starter data", () => {
  it("preserves source, ID, date, office and ancestry invariants", () => {
    expect(integrityErrors(dataset)).toEqual([]);
    expect(
      dataset.people.some((person) => /daniel dae kim/i.test(person.name)),
    ).toBe(false);
    expect(dataset.reviews).toEqual([]);
  });
  it("keeps dates honest and validates actual calendar dates", () => {
    expect(isoDate.safeParse("2026-02-31").success).toBe(false);
    const mayor = eventsFor("zohran-kwame-mamdani", dataset.events);
    expect(mayor[0].date).toBe("2026-12-02");
    expect(mayor.find((event) => event.id === "mamdani-dec4-visit")?.date).toBe(
      "2026-12-04",
    );
    expect(dataset.events.every((event) => !event.occurredAt)).toBe(true);
  });
  it("derives totals from data rather than treating missing records as silence", () => {
    const totals = summarize(dataset);
    expect(totals.documented + totals.unresearched).toBe(dataset.people.length);
    expect(responseStatus("tammy-duckworth", dataset)).toBe("not-researched");
    expect(responseStatus("andy-kim", dataset)).toBe("documented");
  });
  it("only derives absence from a complete, dated search review", () => {
    const review = searchReviewSchema.parse({
      id: "test-search",
      personId: "grace-meng",
      checkedOn: "2026-12-07",
      searchedFrom: "2026-11-25",
      searchedThrough: "2026-12-07",
      scope: "Official statements index only; not a comprehensive web search.",
      queries: ["Jacky Liang"],
      checkedUrls: ["https://meng.house.gov/"],
      outcome: "no-response-found",
      reviewer: "Test-only fixture",
      humanReviewed: false,
    });
    expect(
      responseStatus("grace-meng", { events: [], reviews: [review] }),
    ).toBe("no-response-found");
    const event = eventSchema.parse({
      ...dataset.events[0],
      personId: "grace-meng",
    });
    expect(
      responseStatus("grace-meng", { events: [event], reviews: [review] }),
    ).toBe("documented");
    expect(
      searchReviewSchema.safeParse({ ...review, checkedUrls: [], scope: "" })
        .success,
    ).toBe(false);
  });
});
describe("directory filtering", () => {
  it("combines response, state, descent and office filters", () => {
    const matches = filterPeople(
      dataset.people,
      {
        ...emptyFilters,
        region: "NY",
        identity: "asian",
        response: "documented",
        level: "local",
        officeStatus: "current",
      },
      dataset,
    );
    expect(matches.map((person) => person.id).sort()).toEqual([
      "susan-zhuang",
      "zohran-kwame-mamdani",
    ]);
  });
  it("does not satisfy state and level from different offices", () => {
    const matches = filterPeople(
      dataset.people,
      { ...emptyFilters, query: "Nikki Haley", region: "US", level: "state" },
      dataset,
    );
    expect(matches).toEqual([]);
  });
  it("distinguishes unknown ancestry and historical campaigns from current office", () => {
    const nonAsian = filterPeople(
      dataset.people,
      { ...emptyFilters, identity: "non-asian" },
      dataset,
    );
    expect(nonAsian.some((person) => person.id === "hakeem-jeffries")).toBe(
      false,
    );
    const campaigns = filterPeople(
      dataset.people,
      { ...emptyFilters, officeStatus: "candidate" },
      dataset,
    );
    expect(campaigns.some((person) => person.id === "nikki-haley")).toBe(true);
    expect(
      campaigns.every((person) =>
        person.offices.some((office) => office.status === "past-candidate"),
      ),
    ).toBe(true);
  });
  it("keeps national roles out of birthplace states and permits empty state searches", () => {
    expect(
      filterPeople(
        dataset.people,
        { ...emptyFilters, query: "Donald Trump", region: "NY" },
        dataset,
      ),
    ).toEqual([]);
    expect(
      filterPeople(dataset.people, { ...emptyFilters, region: "AK" }, dataset),
    ).toEqual([]);
    expect(
      filterPeople(
        dataset.people,
        { ...emptyFilters, query: "  Kwame  " },
        dataset,
      )[0]?.id,
    ).toBe("zohran-kwame-mamdani");
  });
});
describe("map and GitHub fallback", () => {
  it("counts distinct politicians with sourced statements, not posts, actions or all profiles", () => {
    const counts = statementCounts(dataset, emptyFilters);
    expect(counts.NY).toBe(12);
    expect(counts.NJ).toBe(1);
    expect(counts.US).toBe(1);
    expect(counts.CA).toBe(1);
    expect(
      statementCounts(dataset, { ...emptyFilters, query: "Mamdani" }).NY,
    ).toBe(1);
    expect(
      statementCounts(dataset, { ...emptyFilters, officeStatus: "former" })
        .NY ?? 0,
    ).toBe(0);
    expect(statementColor(0, 5)).toBe("rgb(210, 210, 210)");
    expect(statementColor(5, 5)).toBe("rgb(255, 219, 58)");
    expect(statementColor(1, 5)).not.toBe(statementColor(5, 5));
  });
  it("vendors a real geometry and ID for every state, Alaska, Hawaii and DC", () => {
    expect(new Set(states.map((state) => fipsToRegion[state.fips])).size).toBe(
      51,
    );
    expect(states.find((state) => state.fips === "02")?.path).toMatch(/^M/);
    expect(states.find((state) => state.fips === "15")?.path).toMatch(/^M/);
    expect(
      states.every(
        (state) => state.path && state.bounds.flat().every(Number.isFinite),
      ),
    ).toBe(true);
  });
  it("prefills the actual GitHub issue-form field without credentials", () => {
    const url = new URL(
      contributionUrl("correction", { id: "a-b", name: "A & B" }),
    );
    expect(url.searchParams.get("template")).toBe("correction.yml");
    expect(url.searchParams.get("politician")).toBe("A & B (a-b)");
    expect(url.searchParams.get("title")).toBe("[correction] A & B");
    expect(url.username).toBe("");
  });
});
