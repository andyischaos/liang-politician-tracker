import { describe, expect, it } from "vitest";
import { dataset } from "../src/lib/dataset";
import { integrityErrors } from "../src/lib/integrity";
import {
  responseActionSummary,
  responseCardStatus,
} from "../src/lib/response-summary";
import { searchReviewSchema } from "../src/lib/schema";
import {
  emptyFilters,
  filterPeople,
  hasDocumentedResponse,
  latestSearch,
  responseStatus,
  statementCounts,
} from "../src/lib/tracker";

describe("personal response correction and missing-response filter", () => {
  it("withdraws Wu's office-only announcement from active responses while preserving sourced history and her included profile", () => {
    const historical = {
      ...dataset,
      events: dataset.events.filter(
        (event) => event.id !== "michelle-wu-dec12-boston-liang-vigil",
      ),
      reviews: dataset.reviews.filter(
        (review) =>
          review.id !== "dec12-checkpoint-1-michelle-wu-response-review" &&
          review.checkedOn <= "2026-12-12",
      ),
    };
    const correction = dataset.meta.responseCorrections!.find(
      (correction) => correction.event.personId === "michelle-wu",
    )!;
    expect(
      dataset.events.some((event) => event.id === correction.event.id),
    ).toBe(false);
    expect(correction.event).toMatchObject({
      id: "michelle-wu-dec10-boston-remembrance-plan",
      kind: "commitment",
      evidence: "reported",
      sourceIds: ["dec10-boston-dec12-organizer-announcement"],
      sharedEvidenceId: "boston-dec12-liang-remembrance-announcement",
    });
    expect(correction.reason).toContain(
      "The announcement itself is not disputed",
    );
    for (const id of correction.supersededReviewIds)
      expect(dataset.reviews.find((review) => review.id === id)!.outcome).toBe(
        "response-found",
      );
    expect(latestSearch("michelle-wu", historical.reviews)!.outcome).toBe(
      "research-incomplete",
    );
    expect(responseCardStatus("michelle-wu", historical)).toMatchObject({
      responded: false,
      label: "No response recorded",
      shortNote: "Research incomplete",
      earliest: undefined,
    });
    expect(responseActionSummary("michelle-wu", historical.events)).toEqual([]);
    expect(
      filterPeople(
        dataset.people,
        {
          ...emptyFilters,
          query: "Michelle Wu",
          identity: "asian",
          region: "MA",
          response: "unrecorded",
        },
        historical,
      ).map((person) => person.id),
    ).toEqual(["michelle-wu"]);
    expect(
      filterPeople(
        dataset.people,
        {
          ...emptyFilters,
          query: "Michelle Wu",
          response: "documented",
        },
        historical,
      ),
    ).toEqual([]);
    expect(
      dataset.events.some(
        (event) => event.id === "ed-flynn-dec10-boston-remembrance-plan",
      ),
    ).toBe(true);
    expect(integrityErrors(dataset)).toEqual([]);
  });

  it("takes the included-directory complement of sourced responses across every missing-record state, not date, speech or evidence type", () => {
    const person = (id: string, showAsianTag = true) => ({
      ...dataset.people[0],
      id,
      name: id,
      showAsianTag,
    });
    const people = [
      person("unresearched"),
      person("incomplete"),
      person("searched"),
      person("unknown-date"),
      person("reported-attendee", false),
      person("omitted", false),
    ];
    const review = (
      personId: string,
      outcome: "research-incomplete" | "no-response-found",
    ) =>
      searchReviewSchema.parse({
        id: `${personId}-review`,
        personId,
        checkedOn: "2026-12-11",
        searchedFrom: "2026-11-25",
        searchedThrough: "2026-12-10",
        outcome,
        scope: "Test-only bounded response-source check.",
        queries: ["Jacky Liang"],
        checkedUrls: ["https://example.com/public-source"],
        accessGaps: ["Test-only coverage limit."],
        reviewer: "Test-only fixture",
        humanReviewed: false,
      });
    const data = {
      ...dataset,
      people,
      reviews: [
        review("incomplete", "research-incomplete"),
        review("searched", "no-response-found"),
      ],
      events: [
        {
          ...dataset.events[0],
          id: "undated-evidence",
          personId: "unknown-date",
          date: null,
        },
        {
          ...dataset.events[0],
          id: "attendance-evidence",
          personId: "reported-attendee",
          kind: "action" as const,
          publicStatement: false,
          evidence: "reported" as const,
        },
      ],
    };
    expect(responseStatus("unresearched", data)).toBe("not-researched");
    expect(responseStatus("incomplete", data)).toBe("research-incomplete");
    expect(responseStatus("searched", data)).toBe("no-response-found");
    const included = filterPeople(people, emptyFilters, data);
    const missing = filterPeople(
      people,
      { ...emptyFilters, response: "unrecorded" },
      data,
    );
    const responded = filterPeople(
      people,
      { ...emptyFilters, response: "documented" },
      data,
    );
    expect(missing.map((person) => person.id)).toEqual([
      "incomplete",
      "searched",
      "unresearched",
    ]);
    expect(responded.map((person) => person.id)).toEqual([
      "reported-attendee",
      "unknown-date",
    ]);
    expect(new Set([...missing, ...responded])).toEqual(new Set(included));
    for (const person of included) {
      expect(missing.includes(person)).toBe(
        !responseCardStatus(person.id, data).responded,
      );
      expect(responded.includes(person)).toBe(
        hasDocumentedResponse(person.id, data),
      );
    }
    expect(missing.some((person) => person.id === "omitted")).toBe(false);
    expect(
      statementCounts(data, { ...emptyFilters, response: "unrecorded" }),
    ).toEqual({});
    expect(
      filterPeople(
        people,
        {
          ...emptyFilters,
          identity: "asian",
          response: "unrecorded",
          query: "searched",
          region: people[0].offices[0].region,
        },
        data,
      ).map((person) => person.id),
    ).toEqual(["searched", "unresearched"]);
  });

  it("does not allow withdrawn evidence back into active data or silently excuse unrelated positive reviews", () => {
    const correction = dataset.meta.responseCorrections![0];
    expect(
      integrityErrors({
        ...dataset,
        events: [...dataset.events, correction.event],
      }),
    ).toContain(`${correction.id}: withdrawn response is still active`);
    const superseded = new Set(correction.supersededReviewIds);
    const restoredReview = dataset.reviews.find((review) =>
      superseded.has(review.id),
    )!;
    expect(
      integrityErrors({
        ...dataset,
        people: [
          ...dataset.people,
          {
            ...dataset.people[0],
            id: "missing-response-fixture",
            name: "Test-only missing response",
          },
        ],
        reviews: [
          ...dataset.reviews,
          {
            ...restoredReview,
            id: "unrelated-positive-review",
            personId: "missing-response-fixture",
          },
        ],
      }),
    ).toContain(
      "unrelated-positive-review: a found response needs a published evidence record",
    );
  });
});
