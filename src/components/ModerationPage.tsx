import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  LockKeyhole,
  RefreshCw,
} from "lucide-react";
import type {
  ApprovalData,
  ModerationItem,
  PublishedData,
} from "../../shared/private-review";
import { responseActions } from "../../shared/response-actions";
import {
  loadModeration,
  loadPublished,
  reviewConnected,
  reviewRequest,
  ReviewApiError,
  signIn,
} from "../lib/review-api";
import { dataset as starterData } from "../lib/dataset";
import { withPublishedData } from "../lib/published-dataset";
import { draftToApproval, initialApprovalDraft } from "../lib/moderation-draft";
import type { Dataset } from "../lib/schema";
import { ModeratorFields } from "./ModeratorFields";

function ModerationEntry({
  item,
  data,
  token,
  onSaved,
  onFailure,
}: {
  item: ModerationItem;
  data: Dataset;
  token: string;
  onSaved: () => Promise<void>;
  onFailure: (error: unknown) => void;
}) {
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState(() =>
    item.kind === "datapoint" ? initialApprovalDraft(item, data) : null,
  );
  const submission = item.submission;
  const simple = "version" in submission ? submission : null;
  const legacy = !("version" in submission) ? submission : null;
  const name =
    simple?.data.name ??
    (legacy?.kind === "datapoint"
      ? legacy.data.profile.name
      : legacy?.data.politicianName);
  const position =
    simple?.data.position ??
    (legacy?.kind === "datapoint" ? legacy.data.profile.office : "");
  const evidence = simple
    ? [simple.data.evidenceUrl]
    : legacy?.kind === "datapoint"
      ? [
          legacy.data.profile.sourceUrl,
          ...(legacy.data.reaction
            ? [
                legacy.data.reaction.sourceUrl,
                ...legacy.data.reaction.evidenceUrls,
              ]
            : []),
        ]
      : (legacy?.data.evidenceUrls ?? []);
  async function decide(action: string) {
    setError("");
    if (!confirmed || reason.trim().length < 10) {
      setError(
        "Confirm the evidence review and give a reason of at least ten characters.",
      );
      return;
    }
    let approval: ApprovalData | undefined;
    try {
      if (action === "approve" && draft) approval = draftToApproval(draft);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Complete the verified profile and reaction before approval.",
      );
      return;
    }
    setBusy(true);
    try {
      await reviewRequest(`/v1/moderation/${item.id}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action,
          contentHash: item.contentHash,
          reason: reason.trim(),
          ...(approval ? { approval } : {}),
        }),
      });
      await onSaved();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "The moderation decision failed.",
      );
      onFailure(error);
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="moderation-item">
      <span className="eyebrow">
        {item.kind} · {item.state}
      </span>
      <h2>{name}</h2>
      <p>{position}</p>
      <p className="small-note">
        Received {new Date(item.createdAt).toLocaleString()} · reference{" "}
        {item.id}
      </p>
      {simple?.kind === "datapoint" && (
        <div className="submitted-proposal">
          <p>
            <strong>Submitted actions:</strong>{" "}
            {simple.data.profileOnly
              ? "Profile only—no response claim"
              : responseActions
                  .filter((action) => simple.data.actions.includes(action.id))
                  .map((action) => action.label)
                  .join("; ")}
          </p>
          {!simple.data.profileOnly && (
            <p>
              <strong>Submitted when:</strong> {simple.data.when}
            </p>
          )}
        </div>
      )}
      {legacy?.kind === "datapoint" && legacy.data.reaction && (
        <p className="submitted-text">
          {legacy.data.reaction.title}: {legacy.data.reaction.content}
        </p>
      )}
      {submission.kind === "report" && (
        <>
          <p className="review-warning">
            Report target:{" "}
            {submission.data.targetId ??
              "General profile review—no exact target supplied"}
          </p>
          <p className="submitted-text">{submission.data.reason}</p>
        </>
      )}
      <div className="source-chips">
        {[...new Set(evidence)].map((url, index) => (
          <a href={url} key={url} target="_blank" rel="noopener noreferrer">
            Submitted evidence {index + 1} <ArrowUpRight size={13} />
          </a>
        ))}
      </div>
      {item.state === "pending" && draft && (
        <ModeratorFields
          draft={draft}
          data={data}
          onChange={(value) => {
            setDraft(value);
            setConfirmed(false);
          }}
        />
      )}
      <label>
        Review reason {item.kind === "datapoint" && "(public if admitted)"}
        <textarea
          minLength={10}
          maxLength={1000}
          rows={2}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </label>
      <label className="checkbox-field">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(event) => setConfirmed(event.target.checked)}
        />
        I reviewed the sources, profile metadata, action categories, date
        precision and the effect of this decision.
      </label>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="moderation-actions">
        {item.state === "admitted" ? (
          <button
            className="button outline"
            disabled={busy}
            onClick={() => void decide("return-to-pending")}
          >
            Return only this datapoint to review
          </button>
        ) : item.kind === "datapoint" ? (
          <>
            <button
              className="button yellow"
              disabled={busy}
              onClick={() => void decide("approve")}
            >
              Approve and publish
            </button>
            <button
              className="button outline"
              disabled={busy}
              onClick={() => void decide("reject")}
            >
              Reject
            </button>
          </>
        ) : (
          <>
            <button
              className="button yellow"
              disabled={busy}
              onClick={() => void decide("resolve")}
            >
              Resolve report, keep published record
            </button>
            {submission.kind === "report" && submission.data.targetId && (
              <button
                className="button outline"
                disabled={busy}
                onClick={() => void decide("withdraw-target")}
              >
                Withdraw only the reported datapoint
              </button>
            )}
            <button
              className="button outline"
              disabled={busy}
              onClick={() => void decide("reject")}
            >
              Reject report
            </button>
          </>
        )}
      </div>
    </article>
  );
}

export function ModerationPage() {
  const [passcode, setPasscode] = useState("");
  const [token, setToken] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [items, setItems] = useState<ModerationItem[]>([]);
  const [published, setPublished] = useState<PublishedData>({
    records: [],
    suppressedStarterIds: [],
  });
  const [cursor, setCursor] = useState<string | null>(null);
  const [state, setState] = useState<"pending" | "admitted">("pending");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const data = withPublishedData(starterData, published);
  function logout() {
    setToken("");
    setPasscode("");
    setExpiresAt("");
    setItems([]);
  }
  function fail(error: unknown) {
    if (error instanceof ReviewApiError && error.status === 401) logout();
    setError(
      error instanceof Error
        ? error.message
        : "The private review request failed.",
    );
  }
  async function refresh(access = token, collection = state, more = false) {
    setBusy(true);
    setError("");
    try {
      const [result, published] = await Promise.all([
        loadModeration(
          access,
          collection,
          more ? (cursor ?? undefined) : undefined,
        ),
        loadPublished(),
      ]);
      setItems((current) =>
        more ? [...current, ...result.items] : result.items,
      );
      setCursor(result.nextCursor);
      setPublished(published);
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  }
  async function login(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const session = await signIn(passcode);
      setPasscode("");
      setToken(session.token);
      setExpiresAt(session.expiresAt);
      await refresh(session.token);
    } catch (error) {
      fail(error);
      setPasscode("");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="moderation-page">
      <a className="text-link" href={import.meta.env.BASE_URL}>
        <ArrowLeft size={17} />
        Back to Liang's politician tracker
      </a>
      <h1>Moderation</h1>
      <p>
        Visitors answer only who, what, when and evidence. Verify and enrich
        missing profile metadata here before approving; proposals and reports
        stay nonpublic.
      </p>
      {!reviewConnected && (
        <p className="service-warning">
          The private review service is not connected. There is no public
          fallback queue.
        </p>
      )}
      {error && (
        <p className="form-error" role="alert">
          <AlertCircle size={18} />
          {error}
        </p>
      )}
      {!token ? (
        <form onSubmit={login} className="moderation-login">
          <label>
            Moderation code
            <input
              type="password"
              autoComplete="current-password"
              required
              value={passcode}
              onChange={(event) => setPasscode(event.target.value)}
            />
          </label>
          <button
            type="submit"
            className="button yellow"
            disabled={busy || !reviewConnected}
          >
            <LockKeyhole size={17} />
            Sign in
          </button>
          <p className="small-note">
            The code and session token stay out of browser storage and URLs.
            Sessions last one hour; reloading signs you out.
          </p>
        </form>
      ) : (
        <>
          <div className="moderation-toolbar">
            <label>
              Review
              <select
                value={state}
                onChange={(event) => {
                  const collection =
                    event.target.value === "admitted" ? "admitted" : "pending";
                  setState(collection);
                  void refresh(token, collection);
                }}
              >
                <option value="pending">Pending submissions and reports</option>
                <option value="admitted">Admitted datapoints</option>
              </select>
            </label>
            <button
              className="button outline"
              disabled={busy}
              onClick={() => void refresh()}
            >
              <RefreshCw size={16} />
              Refresh
            </button>
            <button className="text-link" onClick={logout}>
              Sign out
            </button>
          </div>
          <p className="small-note">
            Session expires at {new Date(expiresAt).toLocaleTimeString()}.
            Approval publishes only the verified, enriched datapoint—not the
            original private submission.
          </p>
          {!items.length && !busy && (
            <p className="review-empty">No items in this review view.</p>
          )}
          <div className="moderation-items">
            {items.map((item) => (
              <ModerationEntry
                item={item}
                data={data}
                token={token}
                key={`${item.id}-${item.state}-${item.reviewedAt}`}
                onSaved={() => refresh()}
                onFailure={(error) => {
                  if (error instanceof ReviewApiError && error.status === 401)
                    fail(error);
                }}
              />
            ))}
          </div>
          {cursor && (
            <button
              className="button outline"
              disabled={busy}
              onClick={() => void refresh(token, state, true)}
            >
              Load more private items
            </button>
          )}
        </>
      )}
    </main>
  );
}
