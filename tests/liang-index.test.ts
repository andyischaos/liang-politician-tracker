import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  LiangIndexBadge,
  LiangIndexDetails,
} from "../src/components/LiangIndex";
import { dataset } from "../src/lib/dataset";
import { integrityErrors } from "../src/lib/integrity";
import {
  calculateLiangIndex,
  comparisonTiming,
  liangIndexInputs,
} from "../src/lib/liang-index";
import { withPublishedData } from "../src/lib/published-dataset";
import { responseCardStatus } from "../src/lib/response-summary";
import {
  indexEvidenceSchema,
  indexRulesSchema,
  type Dataset,
} from "../src/lib/schema";
import {
  emptyFilters,
  filterPeople,
  statementCounts,
  summarize,
} from "../src/lib/tracker";

const personId = "michelle-wu";
const sourceId = dataset.sources[0].id;
const fixturePerson = dataset.people.find((person) => person.id === personId)!;
const fixtureSourceIds = new Set([
  sourceId,
  ...fixturePerson.identity.sourceIds,
  ...fixturePerson.offices.flatMap((office) => office.sourceIds),
  ...(fixturePerson.rosterSourceId ? [fixturePerson.rosterSourceId] : []),
]);
const rules = indexRulesSchema.parse({
  id: "liang-index-v2",
  cutoff: "2026-12-13T05:00:00Z",
});
const fixture = (
  date: string | null | undefined,
  request: boolean | null,
  milwaukee = false,
): Dataset => ({
  ...dataset,
  people: [fixturePerson],
  sources: dataset.sources.filter((source) => fixtureSourceIds.has(source.id)),
  events:
    date === undefined
      ? []
      : [
          {
            id: "test-liang-response",
            personId,
            date,
            dateBasis: "new-york",
            dateNote: "Test-only response date.",
            kind: "statement",
            publicStatement: true,
            actions: ["statement"],
            title: "Test-only Liang statement",
            summary: "An isolated source-review fixture.",
            evidence: "reported",
            sourceIds: [sourceId],
            review: {
              checkedOn: "2026-12-13",
              reviewer: "Test-only fixture",
              humanReviewed: false,
            },
          },
        ],
  reviews: [],
  meta: {
    schemaVersion: 1,
    researchAsOf: "2026-12-13",
    incidentDate: "2026-11-25",
    deathDate: "2026-12-04",
    reviewNote: "Test-only source-review fixture.",
    rosterNote: "Test-only roster.",
  },
  indexEvidence: indexEvidenceSchema.parse({
    checkedOn: "2026-12-13",
    rules,
    contentReviews:
      request === null || date === undefined
        ? []
        : [
            {
              eventId: "test-liang-response",
              supportsJusticeOrAccountability: request,
              sourceIds: [sourceId],
              rationale: "Test-only reviewed-content fixture.",
              review: {
                checkedOn: "2026-12-13",
                reviewer: "Test-only fixture",
                humanReviewed: false,
              },
            },
          ],
    comparison: {
      incident: {
        id: "milwaukee-dec11-islamic-dawah-center-shooting",
        title: "Test-only comparison incident",
        date: "2026-12-11",
        location: "Milwaukee, Wisconsin",
        timeZone: "America/Chicago",
        dateNote: "Exact attack-start time not established.",
        sourceIds: [sourceId],
      },
      responses: milwaukee
        ? [
            {
              id: "test-milwaukee-response",
              personId,
              date: "2026-12-12",
              dateBasis: "source-date",
              windowVerified: true,
              dateNote:
                "Test-only explicitly dated response in the verified whole window.",
              kind: "statement",
              title: "Test-only comparison statement",
              summary: "An isolated comparison response, not a Liang event.",
              evidence: "reported",
              sourceIds: [sourceId],
              review: {
                checkedOn: "2026-12-13",
                reviewer: "Test-only fixture",
                humanReviewed: false,
              },
            },
          ]
        : [],
    },
  }),
});

describe("documented-by comparison precision", () => {
  const boundedRules = indexRulesSchema.parse({
    id: "liang-index-v2",
    cutoff: "2026-12-18T03:11:01.621581+00:00",
  });
  const bounded = (date: string | null | undefined, request: boolean) => {
    const data = fixture(date, request, true);
    data.indexEvidence!.rules = boundedRules;
    data.indexEvidence!.checkedOn = "2026-12-18";
    const response = data.indexEvidence!.comparison!.responses[0];
    response.date = null;
    response.dateBasis = "source-date";
    response.documentedBy = "2026-12-13";
    response.review.checkedOn = "2026-12-18";
    return data;
  };

  it("uses a verified in-window source bound without inventing a response day or elapsed-day count", () => {
    const data = bounded(undefined, false);
    const comparison = data.indexEvidence!.comparison!;
    expect(indexEvidenceSchema.safeParse(data.indexEvidence).success).toBe(
      true,
    );
    expect(
      comparisonTiming(comparison.responses[0], comparison.incident),
    ).toEqual({ date: null, calendarDays: null });
    expect(calculateLiangIndex(personId, data, boundedRules)).toMatchObject({
      score: 1,
      provisional: true,
      dimensions: { comparison: { established: true, deduction: 1 } },
    });
  });

  it("does not turn an unverified, out-of-window or missing bound into a deduction", () => {
    const data = bounded(undefined, false);
    const response = data.indexEvidence!.comparison!.responses[0];
    response.windowVerified = false;
    expect(calculateLiangIndex(personId, data, boundedRules).status).toBe(
      "no-record",
    );
    response.windowVerified = true;
    response.documentedBy = "2026-12-19";
    expect(calculateLiangIndex(personId, data, boundedRules).status).toBe(
      "no-record",
    );
    delete response.documentedBy;
    expect(indexEvidenceSchema.safeParse(data.indexEvidence).success).toBe(
      false,
    );
    expect(calculateLiangIndex(personId, data, boundedRules).status).toBe(
      "no-record",
    );
  });

  it("preserves blue immunity, yellow's once-only deduction and undated Liang timing", () => {
    const data = bounded("2026-12-04", true);
    expect(calculateLiangIndex(personId, data, boundedRules)).toMatchObject({
      score: 5,
      dimensions: { comparison: { deduction: 0 } },
    });
    data.events[0].date = "2026-12-05";
    data.indexEvidence!.comparison!.responses.push({
      ...data.indexEvidence!.comparison!.responses[0],
      id: "test-second-documented-response",
    });
    expect(calculateLiangIndex(personId, data, boundedRules)).toMatchObject({
      score: 3,
      dimensions: { comparison: { deduction: 1 } },
    });
    data.events[0].date = null;
    expect(calculateLiangIndex(personId, data, boundedRules)).toMatchObject({
      status: "insufficient",
      score: null,
      dimensions: { comparison: { deduction: 0 } },
    });
  });

  it("rejects a bound presented as an exact response date, clock or incident-local day", () => {
    const data = bounded(undefined, false);
    const response = data.indexEvidence!.comparison!.responses[0];
    response.date = "2026-12-12";
    expect(indexEvidenceSchema.safeParse(data.indexEvidence).success).toBe(
      false,
    );
    response.date = null;
    response.dateBasis = "incident-local";
    expect(indexEvidenceSchema.safeParse(data.indexEvidence).success).toBe(
      false,
    );
    response.dateBasis = "source-date";
    response.occurredAt = "2026-12-12T18:00:00Z";
    expect(indexEvidenceSchema.safeParse(data.indexEvidence).success).toBe(
      false,
    );
  });
});

describe("approved Liang's Index rule", () => {
  it.each([
    ["2026-12-04", true, true, 5],
    ["2026-12-05", false, true, 2],
    ["2026-12-06", true, true, 3],
    ["2026-12-05", true, false, 4],
    ["2026-12-07", true, true, 2],
    ["2026-12-07", false, true, 1],
    ["2026-12-12", true, false, 3],
    [undefined, null, false, null],
    [undefined, null, true, 1],
  ] as const)(
    "scores %s with request=%s and Milwaukee=%s as %s",
    (date, request, milwaukee, score) => {
      const result = calculateLiangIndex(
        personId,
        fixture(date, request, milwaukee),
        rules,
      );
      expect(result.status).toBe(score === null ? "no-record" : "scored");
      expect(result.score).toBe(score);
      const badge = renderToStaticMarkup(
        createElement(LiangIndexBadge, { index: result, id: "test-index" }),
      );
      const details = renderToStaticMarkup(
        createElement(LiangIndexDetails, {
          personId,
          data: fixture(date, request, milwaukee),
        }),
      );
      expect(badge).toContain(
        `<strong>${score === null ? "No record" : `${score}/5${result.provisional ? "*" : ""}`}</strong>`,
      );
      expect(details).toContain(
        `<strong>${score === null ? "No record" : `${score}/5`}</strong>`,
      );
      expect(details.includes("<dd>−1 point")).toBe(
        milwaukee && (date === undefined || date > "2026-12-04"),
      );
      if (score === null) return;
      expect(Number.isFinite(result.score)).toBe(true);
      expect(result.score).toBeGreaterThanOrEqual(1);
      expect(result.score).toBeLessThanOrEqual(5);
      if (date === undefined) expect(result.provisional).toBe(true);
    },
  );

  it("awards one request bonus from later reviewed evidence without moving the earliest date or boosting duplicate records", () => {
    const data = fixture("2026-12-04", false);
    const later = {
      ...data.events[0],
      id: "test-later-request",
      date: "2026-12-12",
    };
    data.events.push(later, later);
    data.indexEvidence!.contentReviews.push({
      ...data.indexEvidence!.contentReviews[0],
      eventId: later.id,
      supportsJusticeOrAccountability: true,
    });
    const result = calculateLiangIndex(personId, data, rules);
    expect(result.score).toBe(5);
    expect(result.dimensions.speed.eventId).toBe("test-liang-response");
    expect(result.dimensions.content.points).toBe(1);
    const red = fixture("2026-12-07", true, true);
    red.indexEvidence!.comparison!.responses.push({
      ...red.indexEvidence!.comparison!.responses[0],
      id: "test-second-milwaukee-post",
    });
    expect(
      calculateLiangIndex(personId, red, rules).dimensions.comparison.deduction,
    ).toBe(1);
  });

  it("does not use an approximate police clock or a 24-hour test and never deducts for an unknown/out-of-window response", () => {
    const data = fixture("2026-12-07", true, true);
    const response = data.indexEvidence!.comparison!.responses[0];
    response.occurredAt = "2026-12-12T23:00:00Z";
    expect(calculateLiangIndex(personId, data, rules).score).toBe(2);
    response.occurredAt = undefined;
    expect(calculateLiangIndex(personId, data, rules).score).toBe(2);
    response.windowVerified = false;
    expect(calculateLiangIndex(personId, data, rules).score).toBe(3);
    response.date = null;
    expect(
      calculateLiangIndex(personId, data, rules).dimensions.comparison
        .deduction,
    ).toBe(0);
    response.date = "2026-12-12";
    response.windowVerified = true;
    response.occurredAt = "2026-12-13T05:01:00Z";
    expect(calculateLiangIndex(personId, data, rules).score).toBe(3);
  });

  it("keeps undated-only respondents unavailable and incomplete content provisional rather than guessing absent responses or sincerity", () => {
    const undated = fixture(null, true, true);
    expect(responseCardStatus(personId, undated).responded).toBe(true);
    expect(calculateLiangIndex(personId, undated, rules)).toMatchObject({
      status: "insufficient",
      score: null,
      dimensions: { speed: { band: "unknown" }, comparison: { deduction: 0 } },
    });
    const unreviewed = fixture("2026-12-07", null);
    unreviewed.events[0].actions = ["accountability"];
    expect(calculateLiangIndex(personId, unreviewed, rules)).toMatchObject({
      status: "scored",
      score: 2,
      provisional: true,
      dimensions: { content: { points: null, reviewed: false } },
    });
    expect(liangIndexInputs(personId, dataset).liang.responded).toBe(true);
    expect(
      dataset.events.some(
        (event) => event.id === dataset.meta.responseCorrections![0].event.id,
      ),
    ).toBe(false);
  });
});

describe("separate comparison evidence and presentation", () => {
  it("preserves evidence through public merging without changing Liang entries, status, filters or map speakers", () => {
    const data = fixture(undefined, null, true);
    const merged = withPublishedData(data, {
      records: [],
      suppressedStarterIds: [],
    });
    expect(merged.indexEvidence).toEqual(data.indexEvidence);
    expect(merged.events).toEqual([]);
    expect(summarize(merged).documented).toBe(0);
    expect(
      filterPeople(
        merged.people,
        { ...emptyFilters, response: "unrecorded" },
        merged,
      ),
    ).toHaveLength(1);
    expect(statementCounts(merged, emptyFilters)).toEqual({});
    expect(integrityErrors(merged)).toEqual([]);
  });

  it("includes only the explicit source-backed cohort, without inferring a marker or a Liang response", () => {
    const data = fixture(undefined, null, true);
    data.people = data.people.map((person) => ({
      ...person,
      showAsianTag: undefined,
    }));
    expect(filterPeople(data.people, emptyFilters, data)).toEqual([]);
    data.indexEvidence!.cohort = [
      {
        personId,
        sourceIds: data.people[0].offices[0].sourceIds,
        note: "Test-only explicit paired comparison cohort.",
      },
    ];
    expect(filterPeople(data.people, emptyFilters, data)).toHaveLength(1);
    expect(
      filterPeople(data.people, { ...emptyFilters, identity: "asian" }, data),
    ).toEqual([]);
    expect(
      filterPeople(
        data.people,
        { ...emptyFilters, response: "documented" },
        data,
      ),
    ).toEqual([]);
    expect(statementCounts(data, emptyFilters)).toEqual({});
    expect(calculateLiangIndex(personId, data, rules).score).toBe(1);
    expect(integrityErrors(data)).toEqual([]);
  });

  it("uses Chicago's local date while retaining date-only uncertainty and rejects source/withdrawal attribution errors", () => {
    const data = fixture("2026-12-07", true, true);
    const response = data.indexEvidence!.comparison!.responses[0];
    response.occurredAt = "2026-12-12T05:50:00Z";
    expect(
      comparisonTiming(response, data.indexEvidence!.comparison!.incident),
    ).toMatchObject({
      date: "2026-12-11",
      calendarDays: 0,
    });
    expect(
      indexEvidenceSchema.safeParse({
        ...data.indexEvidence,
        comparison: {
          ...data.indexEvidence!.comparison,
          incident: {
            ...data.indexEvidence!.comparison!.incident,
            occurredAt: "2026-12-11T19:18:00Z",
          },
        },
      }).success,
    ).toBe(false);
    response.date = "2026-12-11";
    response.occurredAt = undefined;
    expect(
      comparisonTiming(response, data.indexEvidence!.comparison!.incident)
        .calendarDays,
    ).toBeNull();
    response.date = null;
    expect(indexEvidenceSchema.safeParse(data.indexEvidence).success).toBe(
      false,
    );
    data.indexEvidence!.contentReviews[0].eventId =
      dataset.meta.responseCorrections![0].event.id;
    expect(integrityErrors(data)).toContain(
      `${dataset.meta.responseCorrections![0].event.id}: Index content needs an active Liang entry`,
    );
  });

  it("renders a compact provisional badge and an auditable fixed-rule breakdown only with explicit rule metadata", () => {
    const data = fixture(undefined, null, true);
    const result = calculateLiangIndex(personId, data, rules);
    const badge = renderToStaticMarkup(
      createElement(LiangIndexBadge, { index: result, id: "test-index" }),
    );
    expect(badge).toContain("1/5*");
    expect(badge).toContain("provisional");
    const details = renderToStaticMarkup(
      createElement(LiangIndexDetails, { personId, data }),
    );
    expect(details).toContain("giving provisional 1/5");
    expect(details).toContain("including later follow-ups");
    expect(details).toContain("not a 24-hour test");
    expect(details).toContain("objective");
    expect(details).toContain(dataset.sources[0].url);
    expect(details).toContain(
      "Milwaukee response verified; no Liang response recorded as of",
    );
    expect(details).toContain(rules.cutoff);
    expect(result.score).toBe(1);
    expect(result.provisional).toBe(true);
    const neither = fixture(undefined, null, false);
    const noRecord = calculateLiangIndex(personId, neither, rules);
    expect(noRecord).toMatchObject({ status: "no-record", score: null });
    if (noRecord.status !== "scored")
      expect(noRecord.reason).toContain(
        "No response recorded for either case as of",
      );
    expect(
      renderToStaticMarkup(
        createElement(LiangIndexBadge, {
          index: noRecord,
          id: "test-no-record",
        }),
      ),
    ).toContain("No record");
    data.indexEvidence!.rules = undefined;
    expect(
      renderToStaticMarkup(
        createElement(LiangIndexDetails, { personId, data }),
      ),
    ).toBe("");
  });
});
