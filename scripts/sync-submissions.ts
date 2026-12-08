import { appendFile, readFile, writeFile } from "node:fs/promises";
import { communitySchema, type ReviewAction } from "../shared/submissions";
import {
  applyReview,
  contentHash,
  parseIssue,
  rebuildPending,
  type Issue,
} from "./review-model";
import starterEvents from "../data/events.json";

const repository = process.env.GITHUB_REPOSITORY;
const token = process.env.GH_TOKEN;
const eventPath = process.env.GITHUB_EVENT_PATH;
if (
  !repository ||
  !/^[\w.-]+\/[\w.-]+$/.test(repository) ||
  !token ||
  !eventPath
)
  throw new Error(
    "Run this only in the repository's authenticated GitHub Actions workflow.",
  );
const root = `https://api.github.com/repos/${repository}`;
async function github(path: string, init?: RequestInit) {
  const response = await fetch(`${root}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
    },
    redirect: "error",
  });
  if (!response.ok)
    throw new Error(
      `GitHub returned ${response.status} for ${path}. No review result was published.`,
    );
  return response.status === 204 ? null : response.json();
}
type ApiIssue = Omit<Issue, "labels"> & {
  labels: { name: string }[];
  pull_request?: unknown;
  body: string | null;
};
function normalize(issue: ApiIssue): Issue {
  return {
    number: issue.number,
    html_url: issue.html_url,
    title: issue.title,
    body: issue.body ?? "",
    state: issue.state,
    created_at: issue.created_at,
    updated_at: issue.updated_at,
    labels: issue.labels.map((label) => label.name),
  };
}
const original = await readFile("data/community.json", "utf8");
const snapshot = communitySchema.parse(JSON.parse(original));
const event = JSON.parse(await readFile(eventPath, "utf8"));
if (process.env.GITHUB_EVENT_NAME === "issue_comment") {
  if (event.issue?.pull_request || event.action !== "created") process.exit(0);
  const match = String(event.comment?.body ?? "")
    .trim()
    .match(
      /^\/(approve|reject|return-to-pending|resolve)(?:\s+([\s\S]{1,1000}))?$/,
    );
  if (!match) process.exit(0);
  const actor = String(event.comment?.user?.login ?? "");
  if (
    event.comment?.user?.type !== "User" ||
    !/^[\w-]+$/.test(actor) ||
    !["OWNER", "MEMBER", "COLLABORATOR"].includes(
      event.comment?.author_association,
    )
  )
    throw new Error(
      "Review commands must come from an existing human repository maintainer.",
    );
  const permission = await github(
    `/collaborators/${encodeURIComponent(actor)}/permission`,
  );
  const trusted = ["admin", "maintain", "write"].includes(
    permission.permission,
  );
  if (!trusted)
    throw new Error(
      "This review command is not from a trusted repository maintainer.",
    );
  const current = normalize(
    await github(`/issues/${Number(event.issue.number)}`),
  );
  const item = parseIssue(current);
  if (!item)
    throw new Error("Use a guided submission form before requesting review.");
  applyReview(
    snapshot,
    item,
    {
      action: match[1] as ReviewAction,
      actor,
      at: event.comment.created_at,
      reason:
        match[2]?.trim() ||
        "Maintainer reviewed the public sources, profile details and date precision.",
      trusted,
      expectedHash: contentHash(event.issue.body ?? ""),
    },
    starterEvents,
  );
}
const issues: Issue[] = [];
for (let page = 1; ; page++) {
  const batch: ApiIssue[] = await github(
    `/issues?state=all&per_page=100&page=${page}&sort=created&direction=asc`,
  );
  issues.push(...batch.filter((issue) => !issue.pull_request).map(normalize));
  if (batch.length < 100) break;
}
rebuildPending(snapshot, issues);
for (const issue of issues) {
  if (!parseIssue(issue)) continue;
  const pending = snapshot.pending.some(
    (item) => item.issueNumber === issue.number,
  );
  const labeled = issue.labels.includes("pending-review");
  if (pending && !labeled)
    await github(`/issues/${issue.number}/labels`, {
      method: "POST",
      body: JSON.stringify({ labels: ["pending-review"] }),
    });
  if (!pending && labeled)
    await github(`/issues/${issue.number}/labels/pending-review`, {
      method: "DELETE",
    });
}
const previous = JSON.stringify({ ...snapshot, syncedAt: null });
const before = communitySchema.parse(JSON.parse(original));
if (
  before.syncedAt !== null &&
  previous === JSON.stringify({ ...before, syncedAt: null })
) {
  if (process.env.GITHUB_OUTPUT)
    await appendFile(process.env.GITHUB_OUTPUT, "changed=false\n");
  console.log("The versioned review queue is already current.");
} else {
  snapshot.syncedAt = new Date().toISOString();
  communitySchema.parse(snapshot);
  await writeFile(
    "data/community.json",
    `${JSON.stringify(snapshot, null, 2)}\n`,
  );
  if (process.env.GITHUB_OUTPUT)
    await appendFile(process.env.GITHUB_OUTPUT, "changed=true\n");
  console.log(
    `Saved ${snapshot.pending.length} public pending items and ${snapshot.records.filter((record) => record.state === "admitted").length} admitted datapoints.`,
  );
}
