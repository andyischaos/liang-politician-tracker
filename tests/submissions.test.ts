import { describe, expect, it } from "vitest";
import {
  applyReview,
  contentHash,
  exactTime,
  parseIssue,
  rebuildPending,
  type Issue,
} from "../scripts/review-model";
import { communitySchema, type CommunitySnapshot } from "../shared/submissions";
import { dataset } from "../src/lib/dataset";
import { mergedDataset } from "../src/lib/community-dataset";

function snapshot(): CommunitySnapshot {
  return communitySchema.parse({
    schemaVersion: 1,
    syncedAt: null,
    records: [],
    pending: [],
    history: [],
    replacedStarterEventIds: [],
  });
}
function issue(
  number = 1,
  content = "A fictional test-only public statement used only by the automated test suite.",
): Issue {
  const fields: Record<string, string> = {
    Politician: "Test-only Official (test-only-official)",
    "Office or campaign title": "Test-only State Representative",
    "State or jurisdiction": "NY",
    "Office level": "State",
    "Office status": "In office",
    "Profile information accurate as of": "2026-12-05",
    "Profile and office source URL": "https://example.org/profile",
    "Documented ancestry": "Not yet verified",
    "Ancestry description and source": "_No response_",
    "Reaction type": "Public statement",
    "Short factual title": "Test-only statement",
    "Reaction content or factual summary": content,
    "Reaction date": "2026-12-05",
    "Exact time, if known": "14:30",
    "Timezone shown by the source": "New York / Eastern",
    "How the date and time are supported":
      "This fictional fixture has an explicit local time.",
    "Public source and evidence URLs": "https://example.org/source",
    "Public submission": "- [X] This is a public test-only submission.",
  };
  return {
    number,
    html_url: `https://github.com/example/test/issues/${number}`,
    title: "[Datapoint] Test-only",
    body: Object.entries(fields)
      .map(([key, value]) => `### ${key}\n\n${value}\n`)
      .join("\n"),
    labels: ["submission", "pending-review"],
    state: "open",
    created_at: "2026-12-06T10:00:00Z",
    updated_at: "2026-12-06T10:00:00Z",
  };
}
function reviewed(
  source: Issue,
  action: "approve" | "reject" | "return-to-pending" | "resolve" = "approve",
  at = "2026-12-07T10:00:00Z",
) {
  return {
    action,
    actor: "test-maintainer",
    at,
    reason: "Test-only maintainer reviewed this fixture.",
    trusted: true,
    expectedHash: contentHash(source.body),
  };
}
function parsed(source: Issue) {
  const item = parseIssue(source);
  if (!item) throw new Error("Test issue was not recognized");
  return item;
}
describe("guided GitHub form validation", () => {
  it("parses sourced profile/reaction fields and converts exact time without invented midnight", () => {
    const item = parsed(issue());
    expect(item.errors).toEqual([]);
    expect(item.proposal?.profile.region).toBe("NY");
    expect(exactTime(item.proposal!)).toBe("2026-12-05T19:30:00Z");
    const dayOnly = parsed({
      ...issue(),
      body: issue().body.replace("14:30", "_No response_"),
    });
    expect(exactTime(dayOnly.proposal!)).toBeNull();
  });
  it("rejects malformed, duplicate or unsafe fields without interpreting body text as code", () => {
    const unsafe = issue(2);
    unsafe.body = unsafe.body.replace(
      "https://example.org/source",
      "javascript:alert(1)",
    );
    expect(parsed(unsafe).errors.length).toBeGreaterThan(0);
    expect(
      parsed({
        ...issue(),
        body: issue().body + "\n### Politician\n\nAnother name",
      }).errors[0],
    ).toContain("Duplicate");
    expect(
      parsed({
        ...issue(),
        body: issue().body + "\n### Unparsed content\n\nDo not drop this.",
      }).errors[0],
    ).toContain("silently ignored");
    const quoted = parsed(
      issue(
        3,
        'A test-only string: $(touch /tmp/not-executed); <script>alert("no")</script>',
      ),
    );
    expect(quoted.proposal?.reaction?.content).toContain("$(touch");
  });
});
describe("content-bound maintainer decisions", () => {
  it("refuses untrusted decisions and content changed after the review event", () => {
    const source = issue();
    const state = snapshot();
    expect(() =>
      applyReview(state, parsed(source), {
        ...reviewed(source),
        trusted: false,
      }),
    ).toThrow("trusted");
    expect(() =>
      applyReview(state, parsed(source), {
        ...reviewed(source),
        expectedHash: "stale",
      }),
    ).toThrow("changed");
    expect(state.records).toEqual([]);
  });
  it("keeps an approved snapshot immutable when its issue is edited", () => {
    const source = issue();
    const state = snapshot();
    applyReview(state, parsed(source), reviewed(source));
    const published = structuredClone(state.records[0]);
    const edited = issue(
      1,
      "A new, unreviewed test-only statement must not replace the approved content.",
    );
    rebuildPending(state, [edited]);
    expect(state.records[0]).toEqual(published);
    expect(state.pending[0].editedAfterReview).toBe(true);
    expect(state.pending[0].contentHash).not.toBe(published.contentHash);
    applyReview(
      state,
      parsed(edited),
      reviewed(edited, "approve", "2026-12-07T11:00:00Z"),
    );
    expect(
      state.records.filter((record) => record.state === "admitted"),
    ).toHaveLength(1);
    expect(
      state.records.filter((record) => record.state === "superseded"),
    ).toHaveLength(1);
  });
  it("rejects a changed proposal without taking down the previously admitted snapshot", () => {
    const state = snapshot();
    applyReview(state, parsed(issue()), reviewed(issue()));
    const edited = issue(
      1,
      "Another test-only edit that has not been approved by a maintainer.",
    );
    applyReview(
      state,
      parsed(edited),
      reviewed(edited, "reject", "2026-12-07T11:00:00Z"),
    );
    rebuildPending(state, [edited]);
    expect(state.records[0].state).toBe("admitted");
    expect(state.pending).toEqual([]);
  });
  it("returns only one disputed datapoint to pending and can subsequently reject it", () => {
    const state = snapshot();
    applyReview(state, parsed(issue(1)), reviewed(issue(1)));
    applyReview(state, parsed(issue(2)), reviewed(issue(2)));
    applyReview(
      state,
      parsed(issue(1)),
      reviewed(issue(1), "return-to-pending", "2026-12-07T11:00:00Z"),
    );
    expect(state.records.map((record) => record.state)).toEqual([
      "pending",
      "admitted",
    ]);
    rebuildPending(state, [issue(1), issue(2)]);
    expect(state.pending).toHaveLength(1);
    applyReview(
      state,
      parsed(issue(1)),
      reviewed(issue(1), "reject", "2026-12-07T12:00:00Z"),
    );
    rebuildPending(state, [issue(1), issue(2)]);
    expect(state.pending).toHaveLength(0);
    expect(state.records[1].state).toBe("admitted");
  });
  it("does not publish unapproved proposals and preserves starting evidence", () => {
    const state = snapshot();
    rebuildPending(state, [issue()]);
    expect(mergedDataset(dataset, state).events).toEqual(dataset.events);
    applyReview(state, parsed(issue()), reviewed(issue()));
    const result = mergedDataset(dataset, state);
    expect(result.people.length).toBe(dataset.people.length + 1);
    expect(result.events.length).toBe(dataset.events.length + 1);
  });
});
