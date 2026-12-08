import { expect, test } from "@playwright/test";

const API = "http://127.0.0.1:8787";
const LOCAL_CODE = "LOCAL-TEST-ONLY-NOT-A-PRODUCTION-ACCESS-CODE";
let ip = 20;
const headers = () => ({
  Origin: "http://127.0.0.1:4173",
  "Content-Type": "application/json",
  "CF-Connecting-IP": `198.51.100.${ip++}`,
});
function submission(personId = `local-test-${crypto.randomUUID()}`) {
  return {
    id: crypto.randomUUID(),
    kind: "datapoint",
    website: "",
    data: {
      politicianId: personId,
      inclusion:
        "Fictional isolated local test fixture; never sent to the public database.",
      profile: {
        name: "Local-only Test Politician",
        office: "Test-only State Representative",
        region: "NY",
        level: "state",
        officeStatus: "unverified",
        asOf: "2026-12-05",
        sourceUrl: "https://example.org/test-profile",
        identityCategory: "unverified",
        heritage: "",
      },
      reaction: {
        title: `Local-only test ${crypto.randomUUID()}`,
        content:
          "Fictional text present only in this isolated local test database.",
        kind: "statement",
        actions: ["statement"],
        dateBasis: "new-york",
        date: "2026-12-05",
        time: "14:30",
        timeZone: "America/New_York",
        sourceUrl: "https://example.org/test-evidence",
        evidenceUrls: [],
        dateNote: "This isolated fixture supplies a New York local time.",
      },
    },
  };
}
test("the full source roster accepts existing-politician proposals, including omitted NY profiles, without publishing unreviewed claims", async () => {
  for (const [politicianId, name, position] of [
    ["gene-wu", "Gene Wu", "Texas State Representative · District 137"],
    ["michelle-wu", "Michelle Wu", "Mayor of Boston"],
    [
      "alec-brook-krasny",
      "Alec Brook-Krasny",
      "New York State Assembly Member · District 46",
    ],
  ]) {
    const id = crypto.randomUUID();
    const result = await post("/v1/submissions", {
      version: 2,
      id,
      kind: "datapoint",
      website: "",
      data: {
        politicianId,
        name,
        position,
        actions: ["statement"],
        profileOnly: false,
        when: "Date unknown; isolated local test only",
        evidenceUrl: "https://example.org/isolated-private-intake",
      },
    });
    expect(result.status).toBe(201);
    expect((await result.json()).state).toBe("pending");
    expect(await (await fetch(`${API}/v1/public`)).text()).not.toContain(id);
  }
});
async function post(
  path: string,
  value: unknown,
  extra: Record<string, string> = {},
) {
  return fetch(`${API}${path}`, {
    method: "POST",
    headers: { ...headers(), ...extra },
    body: JSON.stringify(value),
  });
}
async function login() {
  const response = await post("/v1/login", { passcode: LOCAL_CODE });
  expect(response.status).toBe(200);
  return (await response.json()).token as string;
}
async function pending(token: string, state = "pending") {
  const response = await fetch(`${API}/v1/moderation?state=${state}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(response.status).toBe(200);
  return (await response.json()).items as {
    id: string;
    contentHash: string;
    submission: ReturnType<typeof submission>;
  }[];
}
async function decide(id: string, token: string, action: string) {
  const items = [
    ...(await pending(token)),
    ...(await pending(token, "admitted")),
  ];
  const item = items.find((item) => item.id === id);
  expect(item).toBeDefined();
  return post(
    `/v1/moderation/${id}`,
    {
      action,
      contentHash: item!.contentHash,
      reason: "An isolated local test moderator reviewed the fixture evidence.",
    },
    { Authorization: `Bearer ${token}` },
  );
}
test("pending proposals and reports require server authentication and never leak through the public endpoint", async () => {
  const input = submission();
  const saved = await post("/v1/submissions", input);
  expect(saved.status).toBe(201);
  expect((await saved.json()).state).toBe("pending");
  expect((await fetch(`${API}/v1/moderation`)).status).toBe(401);
  expect(
    (
      await fetch(`${API}/v1/moderation`, {
        headers: { Authorization: "Bearer false-session" },
      })
    ).status,
  ).toBe(401);
  const publicBefore = await (await fetch(`${API}/v1/public`)).text();
  expect(publicBefore).not.toContain(input.data.reaction.title);
  expect(publicBefore).not.toContain(input.id);
  const token = await login();
  expect((await pending(token)).some((item) => item.id === input.id)).toBe(
    true,
  );
  expect((await decide(input.id, token, "approve")).status).toBe(200);
  const publicAfter = await (await fetch(`${API}/v1/public`)).json();
  const admitted = publicAfter.records.find(
    (record: { id: string }) => record.id === input.id,
  );
  expect(admitted.occurredAt).toBe("2026-12-05T19:30:00Z");
  expect(JSON.stringify(admitted)).not.toContain("contentHash");
  expect(JSON.stringify(admitted)).not.toContain(LOCAL_CODE);
  const privateReport = `NONPUBLIC-REPORT-${crypto.randomUUID()}`;
  expect(
    (
      await post("/v1/submissions", {
        id: crypto.randomUUID(),
        kind: "report",
        website: "",
        data: {
          targetId: input.id,
          politicianName: input.data.profile.name,
          reason: `${privateReport}: test the date of this datapoint.`,
          evidenceUrls: ["https://example.org/nonpublic-report-evidence"],
        },
      })
    ).status,
  ).toBe(201);
  const afterReport = await (await fetch(`${API}/v1/public`)).text();
  expect(afterReport).not.toContain(privateReport);
  expect(afterReport).not.toContain("nonpublic-report-evidence");
  expect(afterReport).toContain(input.id);
});
test("only a logged-in moderator can approve exact immutable content; retries do not duplicate or edit it", async () => {
  const input = submission();
  expect((await post("/v1/submissions", input)).status).toBe(201);
  expect((await post("/v1/submissions", input)).status).toBe(201);
  const changed = structuredClone(input);
  changed.data.reaction.content =
    "Different unreviewed content must not change the stored immutable revision.";
  expect((await post("/v1/submissions", changed)).status).toBe(409);
  expect(
    (
      await post(`/v1/moderation/${input.id}`, {
        action: "approve",
        contentHash: "0".repeat(64),
        reason: "Unauthorized test decision.",
      })
    ).status,
  ).toBe(401);
  const token = await login();
  expect(
    (
      await post(
        `/v1/moderation/${input.id}`,
        {
          action: "approve",
          contentHash: "0".repeat(64),
          reason: "Wrong content hash test.",
        },
        { Authorization: `Bearer ${token}` },
      )
    ).status,
  ).toBe(409);
  expect((await decide(input.id, token, "approve")).status).toBe(200);
});
test("corrections are atomic, pending changes preserve the original, and one disputed record does not remove another", async () => {
  const token = await login(),
    original = submission();
  expect((await post("/v1/submissions", original)).status).toBe(201);
  expect((await decide(original.id, token, "approve")).status).toBe(200);
  const independent = submission(original.data.politicianId);
  expect((await post("/v1/submissions", independent)).status).toBe(201);
  expect((await decide(independent.id, token, "approve")).status).toBe(200);
  const first = {
    ...submission(original.data.politicianId),
    data: {
      ...submission(original.data.politicianId).data,
      replacesId: original.id,
    },
  };
  const second = {
    ...submission(original.data.politicianId),
    data: {
      ...submission(original.data.politicianId).data,
      replacesId: original.id,
    },
  };
  expect((await post("/v1/submissions", first)).status).toBe(201);
  expect((await post("/v1/submissions", second)).status).toBe(201);
  expect(await (await fetch(`${API}/v1/public`)).text()).toContain(original.id);
  const items = await pending(token);
  const approvals = await Promise.all(
    [first, second].map((input) =>
      post(
        `/v1/moderation/${input.id}`,
        {
          action: "approve",
          contentHash: items.find((item) => item.id === input.id)!.contentHash,
          reason: "Local atomic correction test reviewed sources.",
        },
        { Authorization: `Bearer ${token}` },
      ),
    ),
  );
  expect(approvals.map((result) => result.status).sort()).toEqual([200, 409]);
  const published = await (await fetch(`${API}/v1/public`)).json();
  expect(
    published.records.some(
      (record: { id: string }) => record.id === original.id,
    ),
  ).toBe(false);
  const winner = published.records.find(
    (record: { id: string }) =>
      record.id === first.id || record.id === second.id,
  );
  expect((await decide(winner.id, token, "return-to-pending")).status).toBe(
    200,
  );
  const after = await (await fetch(`${API}/v1/public`)).text();
  expect(after).not.toContain(winner.id);
  expect(after).toContain(independent.id);
});
test("login, URL, source, origin, rate and link-only restrictions are enforced", async () => {
  expect((await post("/v1/login", { passcode: "incorrect" })).status).toBe(401);
  const input = submission();
  input.data.profile.identityCategory = "asian";
  expect((await post("/v1/submissions", input)).status).toBe(400);
  expect(
    (
      await post("/v1/submissions", submission(), {
        Origin: "https://unrelated.example",
      })
    ).status,
  ).toBe(403);
  const noUrls = submission();
  noUrls.data.reaction.sourceUrl = "javascript:alert(1)";
  expect((await post("/v1/submissions", noUrls)).status).toBe(400);
  const badTime = submission();
  badTime.data.reaction.time = "99:90";
  expect((await post("/v1/submissions", badTime)).status).toBe(400);
  const form = await fetch(`${API}/v1/submissions`, {
    method: "POST",
    headers: {
      Origin: "http://127.0.0.1:4173",
      "CF-Connecting-IP": "198.51.100.220",
    },
    body: new FormData(),
  });
  expect(form.status).toBe(415);
  const sharedNetwork = { "CF-Connecting-IP": `198.51.100.${ip++}` };
  for (let count = 0; count < 10; count++)
    expect(
      (await post("/v1/login", { passcode: "incorrect" }, sharedNetwork))
        .status,
    ).toBe(401);
  expect(
    (await post("/v1/login", { passcode: LOCAL_CODE }, sharedNetwork)).status,
  ).toBe(429);
});

test("five-question proposals need moderator enrichment, and only the enriched snapshot is published", async () => {
  const id = crypto.randomUUID();
  const proposal = {
    version: 2,
    id,
    kind: "datapoint",
    website: "",
    data: {
      name: "Local-only Five-question Official",
      position: "Test-only representative",
      actions: ["statement", "meeting"],
      profileOnly: false,
      when: "2026-12-05; no exact time",
      evidenceUrl: `https://example.org/private-intake-${id}`,
    },
  };
  expect(
    (
      await post("/v1/submissions", {
        ...proposal,
        id: crypto.randomUUID(),
        data: { ...proposal.data, showAsianTag: true },
      })
    ).status,
  ).toBe(400);
  expect((await post("/v1/submissions", proposal)).status).toBe(201);
  expect((await fetch(`${API}/v1/moderation`)).status).toBe(401);
  expect(await (await fetch(`${API}/v1/public`)).text()).not.toContain(id);
  const token = await login();
  const queue = await pending(token);
  const stored = queue.find((item) => item.id === id)!;
  expect(stored).toBeDefined();
  expect(stored.submission.data).not.toHaveProperty("profile");
  expect(
    (
      await post(
        `/v1/moderation/${id}`,
        {
          action: "approve",
          contentHash: stored.contentHash,
          reason: "A test cannot publish unresolved metadata.",
        },
        { Authorization: `Bearer ${token}` },
      )
    ).status,
  ).toBe(400);
  const approval = {
    showAsianTag: true,
    profile: {
      name: proposal.data.name,
      office: proposal.data.position,
      region: "CA",
      level: "state",
      officeStatus: "unverified",
      asOf: "2026-12-05",
      sourceUrl: "https://example.org/verified-profile",
      identityCategory: "unverified",
      heritage: "",
    },
    reaction: {
      title: "Test-only enriched response",
      content:
        "A moderator-reviewed local fixture, not a real politician's response.",
      kind: "statement",
      actions: ["statement", "meeting"],
      date: "2026-12-05",
      timeZone: "",
      dateBasis: "source-date",
      sourceUrl: "https://example.org/verified-response",
      evidenceUrls: [],
      dateNote: "The evidence establishes a day only.",
    },
    inclusion:
      "Local isolated test profile enriched only by an authenticated moderator.",
  };
  expect(
    (
      await post("/v1/submissions", {
        id: crypto.randomUUID(),
        kind: "datapoint",
        website: "",
        data: approval,
      })
    ).status,
  ).toBe(400);
  const invalid = structuredClone(approval);
  invalid.profile.region = "";
  expect(
    (
      await post(
        `/v1/moderation/${id}`,
        {
          action: "approve",
          contentHash: stored.contentHash,
          reason: "Missing state must not default to New York.",
          approval: invalid,
        },
        { Authorization: `Bearer ${token}` },
      )
    ).status,
  ).toBe(400);
  expect(
    (
      await post(
        `/v1/moderation/${id}`,
        {
          action: "approve",
          contentHash: stored.contentHash,
          reason:
            "A local moderator verified the profile and source categories.",
          approval,
        },
        { Authorization: `Bearer ${token}` },
      )
    ).status,
  ).toBe(200);
  const published = await (await fetch(`${API}/v1/public`)).json();
  const record = published.records.find(
    (record: { id: string }) => record.id === id,
  );
  expect(record.profile.region).toBe("CA");
  expect(record.profile.identityCategory).toBe("unverified");
  expect(record.showAsianTag).toBe(true);
  expect(record.occurredAt).toBeNull();
  expect(record.reaction.actions).toEqual(["statement", "meeting"]);
  expect(JSON.stringify(record)).not.toContain(proposal.data.evidenceUrl);
  expect(JSON.stringify(record)).not.toContain(proposal.data.when);
});

test("short error reports have no reaction datetime and remain nonpublic", async () => {
  const marker = `Nonpublic brief correction ${crypto.randomUUID()}`;
  const report = {
    version: 2,
    id: crypto.randomUUID(),
    kind: "report",
    website: "",
    data: {
      name: "Andy Kim",
      position: "U.S. Senator for New Jersey",
      targetId: "kim-dec4-statement",
      reason: marker,
      evidenceUrl: "https://example.org/correction",
    },
  };
  expect((await post("/v1/submissions", report)).status).toBe(201);
  expect(await (await fetch(`${API}/v1/public`)).text()).not.toContain(marker);
  const token = await login();
  expect((await pending(token)).some((item) => item.id === report.id)).toBe(
    true,
  );
  expect((await decide(report.id, token, "resolve")).status).toBe(200);
});

test("competing short-form corrections cannot both replace a sourced starter reaction", async () => {
  const token = await login();
  const proposed = () => ({
    version: 2,
    id: crypto.randomUUID(),
    kind: "datapoint",
    website: "",
    data: {
      politicianId: "andy-kim",
      name: "Andy Kim",
      position: "U.S. Senator for New Jersey",
      actions: ["statement"],
      profileOnly: false,
      when: "2026-12-05",
      evidenceUrl: "https://example.org/corrected-statement",
    },
  });
  const first = proposed(),
    second = proposed();
  expect((await post("/v1/submissions", first)).status).toBe(201);
  expect((await post("/v1/submissions", second)).status).toBe(201);
  const queue = await pending(token);
  const approval = {
    politicianId: "andy-kim",
    replacesId: "kim-dec4-statement",
    profile: {
      name: "Andy Kim",
      office: "U.S. Senator for New Jersey",
      region: "NJ",
      level: "federal",
      officeStatus: "current",
      asOf: "2026-12-05",
      sourceUrl: "https://example.org/test-profile",
      identityCategory: "unverified",
      heritage: "",
    },
    reaction: {
      title: "Test-only correction of one starter response",
      content:
        "Fictional isolated source correction used only by the local integration suite.",
      actions: ["statement"],
      kind: "statement",
      date: "2026-12-05",
      dateBasis: "source-date",
      timeZone: "",
      sourceUrl: "https://example.org/corrected-statement",
      evidenceUrls: [],
      dateNote: "The test fixture supplies a day only.",
    },
    inclusion:
      "Test-only moderator verification of one corrected reaction, not other accepted records.",
  };
  const results = await Promise.all(
    [first, second].map((proposal) =>
      post(
        `/v1/moderation/${proposal.id}`,
        {
          action: "approve",
          contentHash: queue.find((item) => item.id === proposal.id)!
            .contentHash,
          reason: "A local moderator reviewed this one starter correction.",
          approval,
        },
        { Authorization: `Bearer ${token}` },
      ),
    ),
  );
  expect(results.map((response) => response.status).sort()).toEqual([200, 409]);
  const published = await (await fetch(`${API}/v1/public`)).json();
  expect(published.suppressedStarterIds).toContain("kim-dec4-statement");
  expect(published.suppressedStarterIds).not.toContain(
    "mamdani-dec2-statement",
  );
  expect(
    published.records.filter(
      (record: { id: string }) =>
        record.id === first.id || record.id === second.id,
    ),
  ).toHaveLength(1);
});
