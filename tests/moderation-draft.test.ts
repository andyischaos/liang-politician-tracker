import { describe, expect, it } from "vitest";
import { dataset } from "../src/lib/dataset";
import {
  initialApprovalDraft,
  draftToApproval,
} from "../src/lib/moderation-draft";
import {
  moderationItemSchema,
  visitorSubmissionSchema,
} from "../shared/private-review";
import { responseActionListSchema } from "../shared/response-actions";

function item(politicianId?: string) {
  return moderationItemSchema.parse({
    id: crypto.randomUUID(),
    kind: "datapoint",
    state: "pending",
    contentHash: "a".repeat(64),
    createdAt: "2026-12-07T12:00:00Z",
    reviewedAt: null,
    reviewNote: "",
    approval: null,
    submission: {
      version: 2,
      id: crypto.randomUUID(),
      kind: "datapoint",
      website: "",
      data: {
        politicianId,
        name: "Test-only politician",
        position: "Test-only representative",
        actions: ["statement"],
        profileOnly: false,
        when: "2026-12-05",
        evidenceUrl: "https://example.org/evidence",
      },
    },
  });
}
describe("five-question visitor intake and moderator-only enrichment", () => {
  it("accepts a source-backed minimal proposal without office-level, ancestry or state questions", () => {
    expect(visitorSubmissionSchema.safeParse(item().submission).success).toBe(
      true,
    );
    const draft = initialApprovalDraft(item(), dataset);
    expect(draft.region).toBe("");
    expect(draft.level).toBe("");
    expect(draft.asOf).toBe("");
    expect(draft.identityCategory).toBe("unverified");
    expect(draft.showAsianTag).toBe(false);
    expect(draft.date).toBe("2026-12-05");
    expect(draft.time).toBe("");
    expect(draft.timeZone).toBe("");
    expect(() => draftToApproval(draft)).toThrow();
  });
  it("reuses cited existing-profile facts but does not refresh their dates or invent a response time", () => {
    const draft = initialApprovalDraft(item("andy-kim"), dataset);
    expect(draft.region).toBe("NJ");
    expect(draft.asOf).toBe(
      dataset.people.find((person) => person.id === "andy-kim")!.offices[0]
        .asOf,
    );
    expect(draft.time).toBe("");
    expect(draft.dateBasis).toBe("source-date");
    expect(draft.showAsianTag).toBe(true);
    expect(
      draftToApproval({ ...draft, showAsianTag: false }).showAsianTag,
    ).toBe(false);
  });
  it("retains omitted existing NY profiles for moderator enrichment", () => {
    const draft = initialApprovalDraft(item("alec-brook-krasny"), dataset);
    expect(draft.region).toBe("NY");
    expect(draft.level).toBe("state");
    expect(draft.asOf).toBe("2026-12-07");
    expect(draft.sourceUrl).toContain("nyassembly.gov");
    expect(draft.identityCategory).toBe("unverified");
  });
  it("keeps an unknown submitted date unpublishable until a moderator verifies it", () => {
    const request = item("andy-kim");
    if (
      "version" in request.submission &&
      request.submission.kind === "datapoint"
    )
      request.submission.data.when = "Date unknown";
    const draft = initialApprovalDraft(request, dataset);
    expect(draft.date).toBe("");
    expect(() => draftToApproval(draft)).toThrow();
  });
  it("accepts new observable formats without losing older neutral categories or treating re-shares as original speech", () => {
    expect(
      responseActionListSchema.parse([
        "statement",
        "meeting",
        "official-action",
      ]),
    ).toEqual(["statement", "meeting", "official-action"]);
    expect(
      responseActionListSchema.parse([
        "social-personal",
        "social-general",
        "reshare",
        "policy",
        "other",
      ]),
    ).toHaveLength(5);
    for (const action of [
      "social-personal",
      "social-general",
      "reshare",
    ] as const) {
      const request = item("andy-kim");
      if (
        "version" in request.submission &&
        request.submission.kind === "datapoint"
      )
        request.submission.data.actions = [action];
      expect(
        visitorSubmissionSchema.safeParse(request.submission).success,
      ).toBe(true);
      const draft = initialApprovalDraft(request, dataset);
      expect(draft.publicStatement).toBe(action !== "reshare");
      if (action === "reshare") {
        expect(draft.kind).toBe("");
        draft.kind = "action";
      } else expect(draft.kind).toBe("statement");
      expect(draftToApproval(draft).reaction!.actions).toEqual([action]);
    }
    expect(
      dataset.events.some((event) =>
        event.actions?.some(
          (action) =>
            action === "social-personal" || action === "social-general",
        ),
      ),
    ).toBe(false);
  });
});
