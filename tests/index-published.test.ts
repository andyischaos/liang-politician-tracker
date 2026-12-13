import { describe, expect, it } from "vitest";
import { publicDataSchema } from "../shared/private-review";
import { dataset } from "../src/lib/dataset";
import { integrityErrors } from "../src/lib/integrity";
import { calculateLiangIndex } from "../src/lib/liang-index";
import { withPublishedData } from "../src/lib/published-dataset";

const recordId = "11111111-1111-4111-8111-111111111111";
const sourceUrl = "https://example.org/test-only-admitted-response";
const person = dataset.people.find((person) => person.id === "ted-lieu")!;
const data = {
  ...dataset,
  reviews: dataset.reviews.map((review) =>
    review.personId === person.id
      ? { ...review, checkedUrls: [...review.checkedUrls, sourceUrl] }
      : review,
  ),
  indexEvidence: {
    ...dataset.indexEvidence!,
    publishedResponseRefs: [
      {
        id: recordId,
        personId: person.id,
        sourceUrl,
        admittedOn: "2026-12-08",
      },
    ],
    contentReviews: [
      ...dataset.indexEvidence!.contentReviews.filter(
        (review) => !review.eventId.startsWith("community-"),
      ),
      {
        eventId: `community-${recordId}`,
        supportsJusticeOrAccountability: true,
        sourceIds: [`response-${recordId}`],
        rationale: "Test-only reviewed explicit request.",
        review: {
          checkedOn: "2026-12-13",
          reviewer: "Test-only source-review fixture",
          humanReviewed: false,
        },
      },
    ],
  },
};
const published = publicDataSchema.parse({
  records: [
    {
      id: recordId,
      politicianId: person.id,
      profile: {
        name: person.name,
        office: person.offices[0].title,
        region: "CA",
        level: "federal",
        officeStatus: "current",
        asOf: "2026-12-07",
        sourceUrl: "https://clerk.house.gov/xml/lists/MemberData.xml",
        identityCategory: "unverified",
        heritage: "",
      },
      reaction: {
        title: "Test-only admitted justice request",
        content:
          "A synthetic fixture with a reviewed explicit request for accountability.",
        kind: "statement",
        publicStatement: true,
        actions: ["statement", "accountability"],
        date: "2026-12-06",
        dateBasis: "source-date",
        timeZone: "",
        sourceUrl,
        evidenceUrls: [],
        dateNote: "Test-only date; no exact timestamp asserted.",
      },
      inclusion: "Test-only already-admitted source fixture.",
      occurredAt: null,
      createdAt: "2026-12-08T03:00:00Z",
      reviewedAt: "2026-12-08T04:00:00Z",
      reviewNote: "Synthetic fixture; not a real moderation action.",
    },
  ],
  suppressedStarterIds: [],
});

describe("Index references to admitted responses", () => {
  it("keeps only a source reference in static data and scores it only when the actual admitted event exists", () => {
    expect(data.events.some((event) => event.personId === person.id)).toBe(
      false,
    );
    expect(integrityErrors(data)).toEqual([]);
    expect(
      calculateLiangIndex(person.id, data, data.indexEvidence.rules!).status,
    ).toBe("no-record");
    const live = withPublishedData(data, published);
    expect(
      live.events.filter((event) => event.personId === person.id),
    ).toHaveLength(1);
    expect(
      calculateLiangIndex(person.id, live, data.indexEvidence.rules!),
    ).toMatchObject({
      score: 4,
      dimensions: { content: { points: 1 } },
    });
    expect(
      integrityErrors(live).filter((error) => error.includes("Index")),
    ).toEqual([]);
    expect(
      withPublishedData(data, { records: [], suppressedStarterIds: [] }).events,
    ).toEqual(data.events);
  });

  it("rejects a source reference that does not match the active immutable admission", () => {
    const wrong = {
      ...data,
      indexEvidence: {
        ...data.indexEvidence,
        publishedResponseRefs: [
          {
            ...data.indexEvidence.publishedResponseRefs[0],
            sourceUrl: "https://example.org/wrong-source",
          },
        ],
      },
    };
    expect(integrityErrors(withPublishedData(wrong, published))).toContain(
      `community-${recordId}: published Index reference does not match the active admission`,
    );
  });
});
