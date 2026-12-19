import { describe, expect, it } from "vitest";
import { dataset } from "../src/lib/dataset";
import { integrityErrors } from "../src/lib/integrity";
import { eventsThroughBatch } from "./research-fixtures";
import {
  earliestDocumentedResponse,
  responseTiming,
} from "../src/lib/response-summary";
import {
  emptyFilters,
  eventsFor,
  filterPeople,
  latestSearch,
  statementCounts,
} from "../src/lib/tracker";

const batch = dataset.meta.researchBatches!.find(
  (item) => item.id === "public-rescan-2026-12-10-checkpoint-3",
)!;
const event = (id: string) => dataset.events.find((item) => item.id === id)!;

describe("third partial native rescan checkpoint", () => {
  it("adds thirteen records and restores two existing untagged profiles without duplicating previous checkpoints", () => {
    expect(integrityErrors(dataset)).toEqual([]);
    expect(batch.eventIds).toHaveLength(13);
    expect(batch.profileIds).toEqual([]);
    expect(batch.upgradedEventIds).toHaveLength(4);
    expect(batch.responsePersonIds).toHaveLength(12);
    expect(batch.researchedOn).toBe("2026-12-11");
    const earlier = dataset.meta
      .researchBatches!.filter((item) =>
        [
          "public-rescan-2026-12-10-checkpoint-1",
          "public-rescan-2026-12-10-checkpoint-2",
        ].includes(item.id),
      )
      .flatMap((item) => item.eventIds);
    expect(earlier).toHaveLength(22);
    expect(batch.eventIds.some((id) => earlier.includes(id))).toBe(false);
    for (const id of ["simcha-eichenstein", "simcha-felder"]) {
      const person = dataset.people.find((person) => person.id === id)!;
      expect(dataset.people.filter((person) => person.id === id)).toHaveLength(
        1,
      );
      expect(person.showAsianTag).toBeUndefined();
      expect(person.offices[0].asOf).toBe("2026-12-07");
      expect(
        filterPeople(
          dataset.people,
          { ...emptyFilters, query: person.name },
          dataset,
        ),
      ).toEqual([person]);
    }
    expect(
      dataset.people.find((person) => person.id === "simcha-felder")!.offices[0]
        .title,
    ).toBe("New York City Council Member · District 44");
  });

  it("converts explicit native UTC clocks to local days without copying a quoted clock or shifting the restored cards", () => {
    expect(
      responseTiming(
        event("eichenstein-dec5-liang-solidarity"),
        dataset.meta.deathDate,
      ),
    ).toMatchObject({
      date: "2026-12-05",
      timeText: "8:33 PM EST",
      calendarDays: 1,
      band: "middle",
    });
    expect(
      responseTiming(
        event("felder-dec7-federal-action-request"),
        dataset.meta.deathDate,
      ),
    ).toMatchObject({
      date: "2026-12-07",
      timeText: "1:24 PM EST",
      calendarDays: 3,
      band: "late",
    });
    expect(
      responseTiming(
        event("vernikov-dec7-case-policy-commentary"),
        dataset.meta.deathDate,
      ).date,
    ).toBe("2026-12-07");
    expect(
      responseTiming(
        event("zhuang-dec10-family-support-community-thanks"),
        dataset.meta.deathDate,
      ).date,
    ).toBe("2026-12-10");
    expect(event("felder-dec7-federal-action-request").summary).toContain(
      "not confirmation of an opened case",
    );
    for (const id of batch.responsePersonIds!) {
      const review = latestSearch(
        id,
        dataset.reviews.filter((review) =>
          batch.reviewIds!.includes(review.id),
        ),
      )!;
      expect(batch.reviewIds).toContain(review.id);
      expect(review.checkedAt).toBe(batch.cutoff);
      expect(review.humanReviewed).toBe(false);
    }
  });

  it("enriches three exact-copy statement bundles, retaining Instagram uncertainty and the earliest established native copy", () => {
    const min = event("dave-min-dec8-liang-statement");
    expect(eventsFor("dave-min", dataset.events)).toHaveLength(2);
    expect(min.occurredAt).toBeUndefined();
    expect(min.dateBasis).toBe("source-date");
    expect(min.sourceIds).toContain("dec10-min-native-crosspost");
    expect(min.dateNote).toContain("7:21:51 PM New York");
    expect(min.dateNote).toContain("remain unknown");
    const matsui = event("doris-matsui-dec9-liang-thread");
    expect(matsui.occurredAt).toBe("2026-12-10T01:10:13.000Z");
    expect(matsui.dateNote).toContain("01:11:59.604Z");
    expect(matsui.dateNote).toContain("106.604");
    expect(eventsFor("doris-matsui", dataset.events)).toHaveLength(3);
    expect(
      earliestDocumentedResponse("doris-matsui", dataset.events)!.date,
    ).toBe("2026-12-08");
    expect(
      event("doris-matsui-dec8-house-moment-of-silence").occurredAt,
    ).toBeUndefined();
    const thanedar = event("shri-thanedar-dec10-liang-condolences");
    expect(thanedar.occurredAt).toBe("2026-12-10T21:11:16.820Z");
    expect(thanedar.dateNote).toContain("34.180 seconds later");
    expect(eventsFor("shri-thanedar", dataset.events)).toHaveLength(1);
  });

  it("records the floor speech and future invitation without inventing exact speaking times, new meetings or implemented policies", () => {
    const floor = event("malliotakis-dec9-house-floor-remarks");
    expect(floor).toMatchObject({
      date: "2026-12-09",
      kind: "action",
      evidence: "primary",
    });
    expect(floor.occurredAt).toBeUndefined();
    expect(floor.sharedEvidenceId).toBeUndefined();
    const invitation = event("gene-wu-dec10-houston-vigil-invitation");
    expect(invitation.kind).toBe("commitment");
    expect(invitation.date).toBe("2026-12-10");
    expect(invitation.summary).toContain("planned for Saturday, December 12");
    expect(invitation.sharedEvidenceId).toBeUndefined();
    expect(eventsFor("gene-wu", eventsThroughBatch(batch.id))).toHaveLength(4);
    expect(
      statementCounts(dataset, { ...emptyFilters, query: "Gene Wu" }).TX,
    ).toBe(1);
    expect(earliestDocumentedResponse("gene-wu", dataset.events)!.date).toBe(
      "2026-12-07",
    );
    for (const id of batch.eventIds)
      expect(dataset.events.filter((item) => item.id === id)).toHaveLength(1);
  });
});
