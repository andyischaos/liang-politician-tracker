import { describe, expect, it } from "vitest";
import { dataset } from "../src/lib/dataset";
import { integrityErrors } from "../src/lib/integrity";
import {
  eventSchema,
  isoDate,
  personSchema,
  searchReviewSchema,
  type Office,
  type Person,
} from "../src/lib/schema";
import {
  contributionUrl,
  emptyFilters,
  eventsFor,
  filterPeople,
  responseStatus,
  summarize,
  statementCounts,
  statementColor,
  isInPublicDirectory,
} from "../src/lib/tracker";
import states from "../src/assets/us-states.json";
import { fipsToRegion } from "../src/lib/regions";

describe("sourced starter data", () => {
  it("preserves source, ID, date, office and ancestry invariants", () => {
    expect(integrityErrors(dataset)).toEqual([]);
    expect(
      dataset.people.some((person) => /daniel dae kim/i.test(person.name)),
    ).toBe(false);
    expect(
      dataset.reviews.every((review) => review.outcome !== "no-response-found"),
    ).toBe(true);
  });
  it("keeps dates honest and validates actual calendar dates", () => {
    expect(isoDate.safeParse("2026-02-31").success).toBe(false);
    const mayor = eventsFor("zohran-kwame-mamdani", dataset.events);
    expect(mayor[0].date).toBe("2026-12-02");
    expect(mayor.find((event) => event.id === "mamdani-dec4-visit")?.date).toBe(
      "2026-12-04",
    );
    expect(
      dataset.events
        .filter((event) => event.occurredAt)
        .map((event) => event.personId),
    ).toEqual(["letitia-james", "letitia-james", "letitia-james"]);
  });
  it("derives totals from data rather than treating missing records as silence", () => {
    const totals = summarize(dataset);
    expect(
      totals.documented + totals.unresearched + totals.researchIncomplete,
    ).toBe(filterPeople(dataset.people, emptyFilters, dataset).length);
    expect(responseStatus("tammy-duckworth", dataset)).toBe(
      "research-incomplete",
    );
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
  it("keeps New York officeholders first, sorts names with a deterministic ID tie-break and never duplicates multi-office profiles", () => {
    const original = dataset.people[0];
    const person = (id: string, name: string, regions: string[]) => ({
      ...original,
      id,
      name,
      offices: regions.map((region) => ({ ...original.offices[0], region })),
    });
    const people = [
      person("other-a", "Aaron", ["US"]),
      person("ny-z", "Zoe", ["NY"]),
      person("ny-b", "Casey", ["NJ", "NY"]),
      person("other-z", "Zoe", ["CA"]),
      person("ny-a", "Casey", ["NY"]),
    ];
    expect(
      filterPeople(people, emptyFilters, { events: [], reviews: [] }).map(
        (person) => person.id,
      ),
    ).toEqual(["ny-a", "ny-b", "ny-z", "other-a", "other-z"]);
    expect(
      filterPeople(
        people,
        { ...emptyFilters, query: "Casey" },
        { events: [], reviews: [] },
      ).map((person) => person.id),
    ).toEqual(["ny-a", "ny-b"]);
  });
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
      "julie-won",
      "linda-lee",
      "shahana-hanif",
      "shekar-krishnan",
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
describe("New York public-directory scope", () => {
  const member = (
    id: string,
    category: Person["identity"]["category"],
    region = "NY",
    office: Partial<Office> = {},
  ) =>
    personSchema.parse({
      ...dataset.people[0],
      id,
      name: `Scope fixture ${id}`,
      identity: {
        ...dataset.people.find((person) => person.id === "donald-trump")!
          .identity,
        category,
      },
      offices: [
        {
          ...dataset.people[0].offices[0],
          title: "Test-only local office",
          region,
          seniorRole: undefined,
          ...office,
        },
      ],
    });
  it.each(["non-asian", "unverified"] as const)(
    "keeps responding lower-level %s NY officials, but omits their unresponding counterparts without deleting history",
    (category) => {
      const lower = member("scope-lower", category);
      const empty = { ...dataset, people: [lower], events: [], reviews: [] };
      expect(isInPublicDirectory(lower, empty)).toBe(false);
      expect(filterPeople(empty.people, emptyFilters, empty)).toEqual([]);
      expect(summarize(empty).people).toBe(0);
      expect(empty.people).toEqual([lower]);
      const action = {
        ...dataset.events[0],
        personId: lower.id,
        kind: "action" as const,
        publicStatement: false,
      };
      const responding = { ...empty, events: [action] };
      expect(
        filterPeople(
          responding.people,
          { ...emptyFilters, response: "documented" },
          responding,
        ),
      ).toEqual([lower]);
      expect(summarize(responding)).toMatchObject({
        people: 1,
        documented: 1,
        events: 1,
      });
      expect(statementCounts(responding, emptyFilters).NY ?? 0).toBe(0);
      expect(
        isInPublicDirectory(lower, { events: [{ ...action, sourceIds: [] }] }),
      ).toBe(false);
    },
  );
  it.each(["non-asian", "unverified"] as const)(
    "uses explicit current senior-role metadata for %s identities, not ordinary Senate/committee titles or incoming/former positions",
    (category) => {
      const senior = member("scope-senior", category, "NY", {
        seniorRole: "legislative-leader",
      });
      expect(isInPublicDirectory(senior, { events: [] })).toBe(true);
      for (const status of ["former", "elected"] as const) {
        expect(
          isInPublicDirectory(
            { ...senior, offices: [{ ...senior.offices[0], status }] },
            { events: [] },
          ),
        ).toBe(false);
      }
      const chair = member("scope-committee", category, "NY", {
        title: "Test State Senator; Committee Chair",
        level: "state",
      });
      expect(isInPublicDirectory(chair, { events: [] })).toBe(false);
    },
  );
  it("keeps Asian NY and non-NY coverage unchanged while omitting unverified lower-level NY profiles until supported", () => {
    const people = [
      member("scope-hidden", "non-asian"),
      member("scope-asian", "asian"),
      member("scope-mixed", "asian-nhpi"),
      member("scope-unknown", "unverified"),
      member("scope-texas", "non-asian", "TX"),
      member("scope-unknown-texas", "unverified", "TX"),
    ];
    const data = { ...dataset, people, events: [], reviews: [] };
    const result = filterPeople(people, emptyFilters, data);
    expect(result.map((person) => person.id).sort()).toEqual([
      "scope-asian",
      "scope-mixed",
      "scope-texas",
      "scope-unknown-texas",
    ]);
    expect(summarize(data)).toMatchObject({
      people: 4,
      unresearched: 4,
      regions: 2,
    });
    expect(
      filterPeople(people, { ...emptyFilters, query: "scope-hidden" }, data),
    ).toEqual([]);
    expect(
      filterPeople(people, { ...emptyFilters, identity: "asian" }, data).map(
        (person) => person.id,
      ),
    ).toEqual(["scope-asian", "scope-mixed"]);
    const unknown = people.find((person) => person.id === "scope-unknown")!;
    expect(unknown.identity.category).toBe("unverified");
    const restored = {
      ...unknown,
      identity: { ...unknown.identity, category: "asian" as const },
    };
    expect(isInPublicDirectory(restored, data)).toBe(true);
  });
});
describe("map and GitHub fallback", () => {
  it("counts distinct politicians with sourced statements, not posts, actions or all profiles", () => {
    const counts = statementCounts(dataset, emptyFilters);
    expect(counts.NY).toBe(30);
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
  it("does not turn a pure re-share into the politician's own public remarks", () => {
    const event = eventSchema.parse({
      ...dataset.events[0],
      personId: "andy-kim",
      actions: ["reshare"],
      kind: "action",
      publicStatement: false,
    });
    expect(
      statementCounts({ ...dataset, events: [event] }, emptyFilters).NJ ?? 0,
    ).toBe(0);
    expect(
      statementCounts(
        { ...dataset, events: [{ ...event, publicStatement: true }] },
        emptyFilters,
      ).NJ,
    ).toBe(1);
    expect(responseStatus("andy-kim", { events: [event], reviews: [] })).toBe(
      "documented",
    );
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
