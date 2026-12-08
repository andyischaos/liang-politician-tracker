import { z } from "zod";
import {
  moderationItemSchema,
  publicDataSchema,
  type PublishedData,
  type VisitorSubmission,
} from "../../shared/private-review";

const apiBase = import.meta.env.VITE_REVIEW_API_URL?.replace(/\/$/, "") ?? "";
export const reviewConnected = Boolean(apiBase);
if (apiBase) {
  const parsed = new URL(apiBase);
  const local = ["127.0.0.1", "localhost"];
  if (
    parsed.protocol !== "https:" &&
    !(
      local.includes(parsed.hostname) &&
      local.includes(window.location.hostname)
    )
  ) {
    throw new Error("The review service must use HTTPS.");
  }
}
export class ReviewApiError extends Error {
  constructor(
    message: string,
    public status = 0,
  ) {
    super(message);
  }
}
export async function reviewRequest(
  path: string,
  init?: RequestInit,
): Promise<unknown> {
  if (!reviewConnected)
    throw new ReviewApiError(
      "Private submission forms are not connected yet. Nothing was saved or made public.",
    );
  let response: Response;
  try {
    response = await fetch(`${apiBase}${path}`, {
      ...init,
      credentials: "omit",
      redirect: "error",
    });
  } catch {
    throw new ReviewApiError(
      "The review service could not be reached. No success was confirmed. Please retry with the same form.",
    );
  }
  let result: unknown;
  try {
    result = await response.json();
  } catch {
    throw new ReviewApiError(
      "The service returned an unreadable response. No success was confirmed.",
    );
  }
  if (!response.ok) {
    const error = z.object({ error: z.string() }).safeParse(result);
    throw new ReviewApiError(
      error.success
        ? error.data.error
        : `The review service returned error ${response.status}.`,
      response.status,
    );
  }
  return result;
}
export async function loadPublished(): Promise<PublishedData> {
  return publicDataSchema.parse(await reviewRequest("/v1/public"));
}
export async function submitPrivately(submission: VisitorSubmission) {
  return z
    .object({ id: z.uuid(), state: z.string(), message: z.string() })
    .parse(
      await reviewRequest("/v1/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(submission),
      }),
    );
}
export async function signIn(passcode: string) {
  return z.object({ token: z.string(), expiresAt: z.iso.datetime() }).parse(
    await reviewRequest("/v1/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ passcode }),
    }),
  );
}
export async function loadModeration(
  token: string,
  state: "pending" | "admitted",
  cursor?: string,
) {
  const params = new URLSearchParams({ state });
  if (cursor) params.set("cursor", cursor);
  return z
    .object({
      items: z.array(moderationItemSchema),
      nextCursor: z.string().nullable(),
    })
    .parse(
      await reviewRequest(`/v1/moderation?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      }),
    );
}
