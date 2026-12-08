import { describe, expect, it } from "vitest";
import { dataset } from "../src/lib/dataset";
import { withPublishedData } from "../src/lib/published-dataset";
import {
  publicDataSchema,
  visitorSubmissionSchema,
} from "../shared/private-review";

describe("private proposal and admitted-public data boundaries", () => {
  it("does not accept pending queue or passcode data as a public record shape", () => {
    expect(
      publicDataSchema
        .strict()
        .safeParse({
          records: [],
          suppressedStarterIds: [],
          pending: [{ reason: "nonpublic" }],
        }).success,
    ).toBe(false);
    expect(
      visitorSubmissionSchema.safeParse({
        id: crypto.randomUUID(),
        kind: "report",
        website: "",
        data: {
          targetId: "andy-kim",
          politicianName: "Andy Kim",
          reason: "An example request for a factual review.",
          evidenceUrls: ["javascript:alert(1)"],
        },
      }).success,
    ).toBe(false);
  });
  it("leaves starter evidence unchanged without any admitted API records", () => {
    const result = withPublishedData(dataset, {
      records: [],
      suppressedStarterIds: [],
    });
    expect(result.people).toEqual(dataset.people);
    expect(result.events).toEqual(dataset.events);
  });
  it("suppresses only a specifically withdrawn starter datapoint, not other information", () => {
    const target = dataset.events[0];
    const result = withPublishedData(dataset, {
      records: [],
      suppressedStarterIds: [target.id],
    });
    expect(result.people).toHaveLength(dataset.people.length);
    expect(result.events).toHaveLength(dataset.events.length - 1);
    expect(result.events.some((event) => event.id === target.id)).toBe(false);
  });
});
