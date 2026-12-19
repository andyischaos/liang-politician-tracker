import { describe, expect, it } from "vitest";
import { dataset } from "../src/lib/dataset";
import { integrityErrors } from "../src/lib/integrity";
import {
  eventSchema,
  isoDate,
  personSchema,
  searchReviewSchema,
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
  hasAsianTag,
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
      new Set(
        dataset.events
          .filter((event) => event.occurredAt)
          .map((event) => event.personId),
      ),
    ).toEqual(
      new Set([
        "letitia-james",
        "grace-meng",
        "nicole-malliotakis",
        "jumaane-williams",
        "ayanna-pressley",
        "andy-kim",
        "zohran-kwame-mamdani",
        "eric-gonzalez",
        "brad-lander",
        "fiona-ma",
        "katherine-clark",
        "rob-bonta",
        "doris-matsui",
        "shri-thanedar",
        "simcha-eichenstein",
        "simcha-felder",
        "gene-wu",
        "sandra-ung",
        "inna-vernikov",
        "vickie-paladino",
        "susan-zhuang",
        "larry-he",
        "joyce-xiaoqiong-xie",
        "al-green",
        "bob-ferguson",
        "carl-wilson",
        "julie-menin",
        "lester-chang",
        "maura-healey",
        "michael-novakhov",
        "dan-koh",
        "kathy-hochul",
        "kirsten-gillibrand",
        "tammy-duckworth",
        "pat-fallon",
        "claudia-tenney",
        "pat-ryan",
        "tom-suozzi",
        "laura-gillen",
        "mike-lawler",
        "william-timmons",
        "becca-balint",
        "catherine-cortez-masto",
        "jonathan-jackson",
        "jill-tokuda",
        "april-mcclain-delaney",
        "mikie-sherrill",
        "ned-lamont",
        "nancy-mace",
        "analilia-mejia",
        "greg-stanton",
        "jacky-rosen",
        "jamie-raskin",
        "judy-chu",
        "katie-wilson",
        "lance-gooden",
        "lateefah-simon",
        "nick-lalota",
        "russell-fry",
        "andrew-yang",
        "gregory-meeks",
        "jerry-nadler",
        "mark-pocan",
        "sydney-kamlager-dove",
      ]),
    );
  });
  it("derives totals from data rather than treating missing records as silence", () => {
    const totals = summarize(dataset);
    expect(dataset.people).toHaveLength(236);
    expect(totals).toMatchObject({
      people: 225,
      documented: 203,
      unresearched: 0,
      researchIncomplete: 22,
      events: 401,
    });
    expect(
      totals.documented + totals.unresearched + totals.researchIncomplete,
    ).toBe(filterPeople(dataset.people, emptyFilters, dataset).length);
    expect(responseStatus("marilyn-strickland", dataset)).toBe(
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
      showAsianTag: true,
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
  it("combines response, state, display and office filters", () => {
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
      "phil-wong",
      "sandra-ung",
      "susan-zhuang",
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
    const campaign = {
      ...dataset.people.find((person) => person.id === "nikki-haley")!,
      showAsianTag: true,
    };
    const campaigns = filterPeople(
      [campaign],
      { ...emptyFilters, officeStatus: "candidate" },
      dataset,
    );
    expect(campaigns).toEqual([campaign]);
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
describe("individual display flags and public membership", () => {
  const member = (id: string, showAsianTag?: boolean): Person =>
    personSchema.parse({
      ...dataset.people[0],
      id,
      name: `Profile ${id}`,
      showAsianTag,
    });
  it.each([true, false, undefined])(
    "uses only the explicit %s flag for the marker and matching filter",
    (flag) => {
      const person = member("display-fixture", flag);
      const data = {
        events: [{ ...dataset.events[0], personId: person.id }],
        reviews: [],
      };
      expect(hasAsianTag(person)).toBe(flag === true);
      expect(
        filterPeople([person], { ...emptyFilters, identity: "asian" }, data),
      ).toEqual(flag === true ? [person] : []);
      expect(person.identity).toEqual(dataset.people[0].identity);
      expect(
        personSchema.safeParse({ ...person, showAsianTag: "true" }).success,
      ).toBe(false);
    },
  );
  it("keeps flagged profiles without responses and sourced responders without flags, with no office or factual-category bypass", () => {
    const flagged = member("flagged", true);
    const responder = member("responder");
    const neither = member("neither", false);
    const events = [
      {
        ...dataset.events[0],
        personId: responder.id,
        date: null,
        kind: "action" as const,
        publicStatement: false,
      },
    ];
    const people = [flagged, responder, neither];
    const data = { ...dataset, people, events, reviews: [] };
    expect(filterPeople(people, emptyFilters, data)).toEqual([
      flagged,
      responder,
    ]);
    expect(
      filterPeople(people, { ...emptyFilters, identity: "asian" }, data),
    ).toEqual([flagged]);
    expect(
      filterPeople(people, { ...emptyFilters, response: "documented" }, data),
    ).toEqual([responder]);
    expect(
      filterPeople(people, { ...emptyFilters, query: neither.name }, data),
    ).toEqual([]);
    expect(summarize(data)).toMatchObject({
      people: 2,
      documented: 1,
      unresearched: 1,
      events: 1,
    });
    expect(statementCounts(data, emptyFilters).NY ?? 0).toBe(0);
    for (const region of ["NY", "TX", "US"]) {
      const senior = {
        ...neither,
        offices: [
          {
            ...neither.offices[0],
            region,
            title: "Fixture senior office",
            seniorRole: "congress" as const,
          },
        ],
      };
      expect(senior.identity.category).toBe("asian");
      expect(isInPublicDirectory(senior, data)).toBe(false);
    }
    expect(data.people).toHaveLength(3);
    expect(data.events).toEqual(events);
  });
  it("restores omitted profiles when a flag or sourced response is added, but not from unsourced entries", () => {
    const person = member("restore-fixture");
    expect(isInPublicDirectory(person, { events: [] })).toBe(false);
    const response = { ...dataset.events[0], personId: person.id, date: null };
    expect(
      isInPublicDirectory(person, { events: [{ ...response, sourceIds: [] }] }),
    ).toBe(false);
    expect(
      responseStatus(person.id, {
        events: [{ ...response, sourceIds: [] }],
        reviews: [],
      }),
    ).toBe("not-researched");
    expect(isInPublicDirectory(person, { events: [response] })).toBe(true);
    expect(
      isInPublicDirectory({ ...person, showAsianTag: true }, { events: [] }),
    ).toBe(true);
    expect(person.showAsianTag).toBeUndefined();
  });
  it("uses the populated stored flags consistently for every display-filter result", () => {
    const marked = dataset.people.filter(hasAsianTag);
    expect(marked.length).toBeGreaterThan(0);
    const filtered = filterPeople(
      dataset.people,
      { ...emptyFilters, identity: "asian" },
      dataset,
    );
    expect(new Set(filtered.map((person) => person.id))).toEqual(
      new Set(marked.map((person) => person.id)),
    );
  });
});
describe("map and GitHub fallback", () => {
  it("counts distinct politicians with sourced statements, not posts, actions or all profiles", () => {
    const counts = statementCounts(dataset, emptyFilters);
    expect(counts.NY).toBe(78);
    expect(counts.NJ).toBe(4);
    expect(counts.US).toBe(5);
    expect(counts.CA).toBe(33);
    expect(counts.HI).toBe(2);
    expect(
      statementCounts(dataset, { ...emptyFilters, query: "Mamdani" }).NY,
    ).toBe(1);
    expect(
      statementCounts(dataset, { ...emptyFilters, officeStatus: "former" })
        .NY ?? 0,
    ).toBe(3);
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
