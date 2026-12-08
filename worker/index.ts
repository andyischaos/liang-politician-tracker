import { z } from "zod";
import { Temporal } from "@js-temporal/polyfill";
import {
  decisionSchema,
  visitorSubmissionSchema,
  type ModerationItem,
  type VisitorSubmission,
} from "../shared/private-review";
import { regions } from "../src/lib/regions";
import starterEvents from "../data/events.json";
import starterPeople from "../data/people.json";
import morePeople from "../data/people-extra.json";

export interface Env {
  DB: D1Database;
  MODERATOR_PASSCODE?: string;
  ALLOWED_ORIGINS: string;
  ENVIRONMENT: string;
}
type Row = {
  id: string;
  kind: "datapoint" | "report";
  state: ModerationItem["state"];
  politician_id: string | null;
  replaces_id: string | null;
  replaced_by: string | null;
  payload_json: string;
  content_hash: string;
  created_at: string;
  reviewed_at: string | null;
  review_note: string;
  operation_id: string | null;
};
class RequestError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
const encoder = new TextEncoder();
const json = (value: unknown, status = 200) =>
  Response.json(value, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
const hex = (bytes: ArrayBuffer) =>
  Array.from(new Uint8Array(bytes), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
const sha256 = async (value: string) =>
  crypto.subtle.digest("SHA-256", encoder.encode(value));
function configured(env: Env) {
  if (
    !env.MODERATOR_PASSCODE ||
    env.MODERATOR_PASSCODE.length < 32 ||
    (env.ENVIRONMENT !== "development" &&
      env.MODERATOR_PASSCODE.startsWith("LOCAL-TEST-"))
  ) {
    throw new RequestError(
      503,
      "The review service has not been configured. Nothing was saved.",
    );
  }
}
function sameBytes(first: ArrayBuffer, second: ArrayBuffer) {
  const a = new Uint8Array(first),
    b = new Uint8Array(second);
  let different = a.length ^ b.length;
  for (let index = 0; index < Math.max(a.length, b.length); index++)
    different |= (a[index] ?? 0) ^ (b[index] ?? 0);
  return different === 0;
}
async function sign(value: string, env: Env) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(env.MODERATOR_PASSCODE!),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return hex(await crypto.subtle.sign("HMAC", key, encoder.encode(value)));
}
async function authenticate(request: Request, env: Env) {
  const header = request.headers.get("Authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const parts = token.split(".");
  if (
    parts.length !== 3 ||
    parts[0] !== "v1" ||
    !/^\d{10}$/.test(parts[1]) ||
    !/^[a-f0-9]{64}$/.test(parts[2])
  ) {
    throw new RequestError(401, "Please sign in to moderation.");
  }
  const expires = Number(parts[1]);
  const now = Math.floor(Date.now() / 1000);
  if (
    expires <= now ||
    expires > now + 3600 ||
    !sameBytes(
      await sha256(parts[2]),
      await sha256(await sign(`moderation:v1:${expires}`, env)),
    )
  ) {
    throw new RequestError(
      401,
      "Your moderation session expired. Please sign in again.",
    );
  }
}
function clientIp(request: Request, env: Env) {
  if (env.ENVIRONMENT !== "development" && !request.cf)
    throw new RequestError(403, "Use the trusted service endpoint.");
  const ip = request.headers.get("CF-Connecting-IP");
  if (!ip || ip.length > 45 || !/^[0-9a-fA-F:.]+$/.test(ip))
    throw new RequestError(
      403,
      "The request's network address could not be verified.",
    );
  return ip.toLowerCase();
}
async function rateLimit(
  request: Request,
  env: Env,
  scope: string,
  maximum: number,
) {
  const window = Math.floor(Date.now() / 3_600_000);
  const token = await sign(
    `rate-limit:${window}:${clientIp(request, env)}`,
    env,
  );
  const result = await env.DB.prepare(
    `INSERT INTO rate_limits(network_token,scope,window,count) VALUES (?,?,?,1)
    ON CONFLICT(network_token,scope,window) DO UPDATE SET count=count+1 RETURNING count`,
  )
    .bind(token, scope, window)
    .first<{ count: number }>();
  if (!result || result.count > maximum)
    throw new RequestError(
      429,
      "This network has reached its hourly limit. Please try again later.",
    );
  await env.DB.prepare("DELETE FROM rate_limits WHERE window < ?")
    .bind(window - 24)
    .run();
}
async function body(request: Request): Promise<unknown> {
  if (
    !(request.headers.get("Content-Type") ?? "").startsWith(
      "application/json",
    ) ||
    !request.body
  ) {
    throw new RequestError(
      415,
      "Use the submission form. Only text and public evidence links are accepted.",
    );
  }
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 24_000) {
      await reader.cancel();
      throw new RequestError(
        413,
        "This form is too large. Please shorten the text.",
      );
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new RequestError(400, "The form could not be read.");
  }
}
async function row(env: Env, id: string) {
  return env.DB.prepare("SELECT * FROM submissions WHERE id=?")
    .bind(id)
    .first<Row>();
}
function occurrence(submission: VisitorSubmission) {
  if (submission.kind !== "datapoint" || !submission.data.reaction?.time)
    return null;
  const reaction = submission.data.reaction;
  try {
    return Temporal.PlainDateTime.from(`${reaction.date}T${reaction.time}`)
      .toZonedDateTime(reaction.timeZone, { disambiguation: "reject" })
      .toInstant()
      .toString();
  } catch {
    throw new RequestError(
      400,
      "The exact time or timezone is invalid or ambiguous. Leave time blank if it is not established by the source.",
    );
  }
}
function moderatorItem(value: Row): ModerationItem {
  return {
    id: value.id,
    kind: value.kind,
    state: value.state,
    contentHash: value.content_hash,
    submission: visitorSubmissionSchema.parse(JSON.parse(value.payload_json)),
    createdAt: value.created_at,
    reviewedAt: value.reviewed_at,
    reviewNote: value.review_note,
  };
}
async function submit(request: Request, env: Env) {
  const parsed = visitorSubmissionSchema.safeParse(await body(request));
  if (!parsed.success)
    throw new RequestError(
      400,
      parsed.error.issues.map((issue) => issue.message).join(" "),
    );
  const submission = parsed.data;
  await rateLimit(request, env, "submit", 8);
  if (submission.kind === "datapoint") {
    if (!(submission.data.profile.region in regions))
      throw new RequestError(400, "Choose a recognized state or jurisdiction.");
    const today = new Date().toISOString().slice(0, 10);
    if (
      submission.data.profile.asOf > today ||
      (submission.data.reaction &&
        (submission.data.reaction.date < "2026-11-25" ||
          submission.data.reaction.date > today))
    ) {
      throw new RequestError(
        400,
        "Use dates that are not in the future. Reaction dates must be on or after November 25, 2026.",
      );
    }
    const instant = occurrence(submission);
    if (instant && Date.parse(instant) > Date.now() + 300_000)
      throw new RequestError(400, "The reaction time cannot be in the future.");
    if (submission.data.replacesId) {
      const starter = starterEvents.find(
        (event) => event.id === submission.data.replacesId,
      );
      const original = starter
        ? null
        : await row(env, submission.data.replacesId);
      if (
        (!starter && original?.state !== "admitted") ||
        (starter && starter.personId !== submission.data.politicianId) ||
        (original && original.politician_id !== submission.data.politicianId) ||
        !submission.data.reaction
      ) {
        throw new RequestError(
          409,
          "Choose a current admitted datapoint for the same politician when proposing a correction.",
        );
      }
    }
    if (!submission.data.politicianId) {
      const slug = submission.data.profile.name
        .normalize("NFKD")
        .replace(/\p{Diacritic}/gu, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      submission.data.politicianId = `${slug || "politician"}-${submission.data.profile.region.toLowerCase()}`;
    }
  } else {
    const starter =
      starterEvents.some((event) => event.id === submission.data.targetId) ||
      [...starterPeople, ...morePeople].some(
        (person) => `profile-${person.id}` === submission.data.targetId,
      );
    const communityProfile = submission.data.targetId.startsWith("profile-")
      ? await env.DB.prepare(
          "SELECT id FROM submissions WHERE politician_id=? AND state='admitted' AND kind='datapoint' LIMIT 1",
        )
          .bind(submission.data.targetId.slice("profile-".length))
          .first()
      : null;
    if (
      !starter &&
      !communityProfile &&
      (await row(env, submission.data.targetId))?.state !== "admitted"
    ) {
      throw new RequestError(
        400,
        "Choose a currently published datapoint or profile to report.",
      );
    }
  }
  const serialized = JSON.stringify(submission);
  const hash = hex(await sha256(serialized));
  await env.DB.prepare(
    `INSERT OR IGNORE INTO submissions
    (id,kind,politician_id,replaces_id,payload_json,content_hash,created_at) VALUES (?,?,?,?,?,?,?)`,
  )
    .bind(
      submission.id,
      submission.kind,
      submission.kind === "datapoint" ? submission.data.politicianId! : null,
      submission.kind === "datapoint"
        ? (submission.data.replacesId ?? null)
        : null,
      serialized,
      hash,
      new Date().toISOString(),
    )
    .run();
  const saved = await row(env, submission.id);
  if (!saved || saved.content_hash !== hash)
    throw new RequestError(
      409,
      "This submission ID belongs to different content. Start a new form.",
    );
  return json(
    {
      id: saved.id,
      state: saved.state === "pending" ? "pending" : "received",
      message:
        saved.state === "pending"
          ? "Saved for private moderator review. Nothing was published by this form."
          : "This submission was already received. Its moderation state may have changed.",
    },
    201,
  );
}
async function publicData(env: Env) {
  const result = await env.DB.prepare(
    "SELECT * FROM submissions WHERE state='admitted' AND kind='datapoint' ORDER BY reviewed_at,id LIMIT 1001",
  ).all<Row>();
  if (result.results.length > 1000)
    throw new RequestError(
      503,
      "The public record needs pagination before more entries can be displayed. No partial dataset was returned.",
    );
  const suppressed = await env.DB.prepare(
    "SELECT event_id FROM suppressed_starter_events",
  ).all<{ event_id: string }>();
  return json({
    records: result.results.map((value) => {
      const submission = visitorSubmissionSchema.parse(
        JSON.parse(value.payload_json),
      );
      if (submission.kind !== "datapoint")
        throw new Error("Published data invariant failed");
      return {
        ...submission.data,
        politicianId: value.politician_id,
        id: value.id,
        occurredAt: occurrence(submission),
        createdAt: value.created_at,
        reviewedAt: value.reviewed_at,
        reviewNote: value.review_note,
      };
    }),
    suppressedStarterIds: suppressed.results.map((value) => value.event_id),
  });
}
async function moderation(request: Request, env: Env, url: URL) {
  await authenticate(request, env);
  const state = url.searchParams.get("state") ?? "pending";
  if (!["pending", "admitted"].includes(state))
    throw new RequestError(400, "Choose pending or admitted records.");
  const cursor = url.searchParams.get("cursor");
  let beforeDate = "9999",
    beforeId = "zzzz";
  if (cursor) {
    const parts = cursor.split("|");
    if (
      parts.length !== 2 ||
      !/^[0-9TZ:.-]+$/.test(parts[0]) ||
      !z.uuid().safeParse(parts[1]).success
    )
      throw new RequestError(400, "Invalid page cursor.");
    [beforeDate, beforeId] = parts;
  }
  const result = await env.DB.prepare(
    `SELECT * FROM submissions WHERE state=? AND
    (created_at < ? OR (created_at=? AND id < ?)) ORDER BY created_at DESC,id DESC LIMIT 41`,
  )
    .bind(state, beforeDate, beforeDate, beforeId)
    .all<Row>();
  const items = result.results.slice(0, 40);
  const last = items.at(-1);
  return json({
    items: items.map(moderatorItem),
    nextCursor:
      result.results.length > 40 && last
        ? `${last.created_at}|${last.id}`
        : null,
  });
}
async function decide(request: Request, env: Env, id: string) {
  await authenticate(request, env);
  const parsed = decisionSchema.safeParse(await body(request));
  if (!parsed.success)
    throw new RequestError(
      400,
      "Choose a review action and provide a reason of at least ten characters.",
    );
  const decision = parsed.data;
  const current = await row(env, id);
  if (!current || current.content_hash !== decision.contentHash)
    throw new RequestError(
      409,
      "The reviewed content changed. Refresh before deciding.",
    );
  const submission = visitorSubmissionSchema.parse(
    JSON.parse(current.payload_json),
  );
  const operation = crypto.randomUUID(),
    now = new Date().toISOString();
  if (decision.action === "withdraw-target") {
    if (submission.kind !== "report" || current.state !== "pending")
      throw new RequestError(
        409,
        "Only a pending error report can withdraw its target.",
      );
    const target = submission.data.targetId;
    const starter = starterEvents.some((event) => event.id === target);
    const original = starter ? null : await row(env, target);
    if (!starter && original?.state !== "admitted")
      throw new RequestError(
        409,
        "This target is not an admitted datapoint. Correct a profile by approving a new sourced profile instead.",
      );
    const result = await env.DB.batch([
      env.DB.prepare(
        "UPDATE submissions SET state='resolved',reviewed_at=?,review_note=?,operation_id=? WHERE id=? AND state='pending' AND content_hash=?",
      ).bind(now, decision.reason, operation, id, decision.contentHash),
      starter
        ? env.DB.prepare(
            `INSERT OR IGNORE INTO suppressed_starter_events(event_id,decision_id)
        SELECT ?,? FROM submissions WHERE id=? AND operation_id=?`,
          ).bind(target, operation, id, operation)
        : env.DB.prepare(
            `UPDATE submissions SET state='pending',reviewed_at=?,review_note=?
        WHERE id=? AND state='admitted' AND EXISTS (SELECT 1 FROM submissions WHERE id=? AND operation_id=?)`,
          ).bind(now, decision.reason, target, id, operation),
      env.DB.prepare(
        `INSERT INTO moderation_log(id,submission_id,action,content_hash,reason,at)
        SELECT ?,id,?,?,?,? FROM submissions WHERE id=? AND operation_id=?`,
      ).bind(
        operation,
        decision.action,
        decision.contentHash,
        decision.reason,
        now,
        id,
        operation,
      ),
    ]);
    if (!result[0].meta.changes)
      throw new RequestError(
        409,
        "Another moderator already reviewed this report.",
      );
    return json({ ok: true });
  }
  const expected =
    decision.action === "return-to-pending" ? "admitted" : "pending";
  if (current.state !== expected)
    throw new RequestError(
      409,
      "Another review changed this item. Refresh before deciding.",
    );
  if (
    (decision.action === "approve" ||
      decision.action === "return-to-pending") &&
    submission.kind !== "datapoint"
  ) {
    throw new RequestError(400, "Reports cannot be published as datapoints.");
  }
  if (decision.action === "resolve" && submission.kind !== "report")
    throw new RequestError(400, "Resolve applies to error reports.");
  const next =
    decision.action === "approve"
      ? "admitted"
      : decision.action === "reject"
        ? "rejected"
        : decision.action === "resolve"
          ? "resolved"
          : "pending";
  const seed =
    current.replaces_id &&
    starterEvents.some((event) => event.id === current.replaces_id);
  const statements = [
    env.DB.prepare(
      `UPDATE submissions SET state=?,reviewed_at=?,review_note=?,operation_id=?
      WHERE id=? AND state=? AND content_hash=?
      AND (? != 'approve' OR replaces_id IS NULL OR ?=1 OR EXISTS (
        SELECT 1 FROM submissions original WHERE original.id=submissions.replaces_id
        AND (original.state='admitted' OR (original.state='superseded' AND original.replaced_by=submissions.id))))`,
    ).bind(
      next,
      now,
      decision.reason,
      operation,
      id,
      expected,
      decision.contentHash,
      decision.action,
      seed ? 1 : 0,
    ),
    env.DB.prepare(
      `INSERT INTO moderation_log(id,submission_id,action,content_hash,reason,at)
      SELECT ?,id,?,?,?,? FROM submissions WHERE id=? AND operation_id=?`,
    ).bind(
      operation,
      decision.action,
      decision.contentHash,
      decision.reason,
      now,
      id,
      operation,
    ),
  ];
  if (decision.action === "approve" && current.replaces_id) {
    if (seed)
      statements.push(
        env.DB.prepare(
          `INSERT OR IGNORE INTO suppressed_starter_events(event_id,decision_id)
      SELECT replaces_id,? FROM submissions WHERE id=? AND operation_id=?`,
        ).bind(operation, id, operation),
      );
    else
      statements.push(
        env.DB.prepare(
          `UPDATE submissions SET state='superseded',replaced_by=?
      WHERE id=? AND state='admitted' AND EXISTS (SELECT 1 FROM submissions WHERE id=? AND operation_id=?)`,
        ).bind(id, current.replaces_id, id, operation),
      );
  }
  const result = await env.DB.batch(statements);
  if (!result[0].meta.changes)
    throw new RequestError(
      409,
      "The original datapoint changed during review. A new correction is required.",
    );
  return json({ ok: true });
}
async function route(request: Request, env: Env, url: URL) {
  configured(env);
  if (request.method === "GET" && url.pathname === "/v1/health") {
    await env.DB.prepare("SELECT id FROM submissions LIMIT 1").first();
    return json({
      ok: true,
      review: "private-manual",
      submissions: "direct-forms",
    });
  }
  if (request.method === "GET" && url.pathname === "/v1/public")
    return publicData(env);
  if (request.method === "GET" && url.pathname === "/v1/moderation")
    return moderation(request, env, url);
  if (request.method !== "POST")
    throw new RequestError(404, "Endpoint not found.");
  const origin = request.headers.get("Origin");
  if (
    !origin ||
    !env.ALLOWED_ORIGINS.split(",")
      .map((value) => value.trim())
      .includes(origin)
  )
    throw new RequestError(403, "This site is not permitted to submit.");
  if (url.pathname === "/v1/login") {
    await rateLimit(request, env, "login", 10);
    const parsed = z
      .object({ passcode: z.string().min(1).max(256) })
      .strict()
      .safeParse(await body(request));
    if (
      !parsed.success ||
      !sameBytes(
        await sha256(parsed.data.passcode),
        await sha256(env.MODERATOR_PASSCODE!),
      )
    ) {
      throw new RequestError(401, "The moderation code is not correct.");
    }
    const expires = Math.floor(Date.now() / 1000) + 3600;
    return json({
      token: `v1.${expires}.${await sign(`moderation:v1:${expires}`, env)}`,
      expiresAt: new Date(expires * 1000).toISOString(),
    });
  }
  if (url.pathname === "/v1/submissions") return submit(request, env);
  const match = url.pathname.match(/^\/v1\/moderation\/([a-f0-9-]{36})$/);
  if (match) return decide(request, env, match[1]);
  throw new RequestError(404, "Endpoint not found.");
}
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get("Origin");
    const allowed = env.ALLOWED_ORIGINS.split(",").map((value) => value.trim());
    const cors = origin && allowed.includes(origin) ? origin : null;
    if (request.method === "OPTIONS") {
      if (!cors) return json({ error: "Origin not permitted." }, 403);
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": cors,
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization",
          "Access-Control-Max-Age": "600",
          Vary: "Origin",
        },
      });
    }
    let response: Response;
    try {
      response = await route(request, env, new URL(request.url));
    } catch (error) {
      if (error instanceof RequestError)
        response = json({ error: error.message }, error.status);
      else {
        console.error("Private-review service request failed.");
        response = json(
          {
            error:
              "The service could not complete this request. A moderator can check its status before you retry; no success has been confirmed.",
          },
          503,
        );
      }
    }
    if (cors) response.headers.set("Access-Control-Allow-Origin", cors);
    response.headers.set("Vary", "Origin");
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  },
} satisfies ExportedHandler<Env>;
