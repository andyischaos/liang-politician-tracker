import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  LockKeyhole,
  RefreshCw,
} from "lucide-react";
import type { ModerationItem } from "../../shared/private-review";
import {
  loadModeration,
  reviewConnected,
  reviewRequest,
  ReviewApiError,
  signIn,
} from "../lib/review-api";
import { formatDate, identityLabels, officeLabels } from "../lib/tracker";
import { regions } from "../lib/regions";

export function ModerationPage() {
  const [passcode, setPasscode] = useState("");
  const [token, setToken] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [items, setItems] = useState<ModerationItem[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [state, setState] = useState<"pending" | "admitted">("pending");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [confirmed, setConfirmed] = useState<Record<string, boolean>>({});
  async function refresh(access = token, collection = state, more = false) {
    setBusy(true);
    setError("");
    try {
      const result = await loadModeration(
        access,
        collection,
        more ? (cursor ?? undefined) : undefined,
      );
      setItems((current) =>
        more ? [...current, ...result.items] : result.items,
      );
      setCursor(result.nextCursor);
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  }
  function logout() {
    setToken("");
    setPasscode("");
    setExpiresAt("");
    setItems([]);
    setNotes({});
    setConfirmed({});
  }
  function fail(error: unknown) {
    if (error instanceof ReviewApiError && error.status === 401) logout();
    setError(
      error instanceof Error
        ? error.message
        : "The private review request failed.",
    );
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
  async function decide(item: ModerationItem, action: string) {
    if (!confirmed[item.id] || (notes[item.id]?.trim().length ?? 0) < 10) {
      setError(
        "Review the cited evidence, check the confirmation and give a reason of at least ten characters.",
      );
      return;
    }
    setBusy(true);
    setError("");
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
          reason: notes[item.id].trim(),
        }),
      });
      await refresh();
    } catch (error) {
      fail(error);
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
        Submissions, reports and evidence stay nonpublic until you approve a
        datapoint. A shared code is checked by the server, not by this page.
      </p>
      {!reviewConnected && (
        <p className="service-warning">
          The private review service is not connected yet. There is no public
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
            The code and session token are never saved in browser storage or a
            URL. Sessions last one hour; reloading the page signs you out.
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
            Approval publishes only the reviewed immutable datapoint; reports
            are never published.
          </p>
          {!items.length && !busy && (
            <p className="review-empty">No items in this review view.</p>
          )}
          <div className="moderation-items">
            {items.map((item) => {
              const submission = item.submission;
              const profile =
                submission.kind === "datapoint"
                  ? submission.data.profile
                  : null;
              const reaction =
                submission.kind === "datapoint"
                  ? submission.data.reaction
                  : null;
              return (
                <article className="moderation-item" key={item.id}>
                  <span className="eyebrow">
                    {item.kind} · {item.state}
                  </span>
                  <h2>
                    {profile?.name ??
                      (submission.kind === "report"
                        ? submission.data.politicianName
                        : "")}
                  </h2>
                  <p className="small-note">
                    Received {new Date(item.createdAt).toLocaleString()} ·
                    reference {item.id}
                  </p>
                  {profile && (
                    <>
                      <p>
                        <strong>{profile.office}</strong> ·{" "}
                        {regions[profile.region]} ·{" "}
                        {officeLabels[profile.officeStatus]} · as of{" "}
                        {formatDate(profile.asOf)}
                      </p>
                      <p>
                        {identityLabels[profile.identityCategory]}
                        {profile.heritage && `: ${profile.heritage}`}
                      </p>
                      <div className="source-chips">
                        <a
                          href={profile.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Profile evidence <ArrowUpRight size={13} />
                        </a>
                        {profile.identitySourceUrl && (
                          <a
                            href={profile.identitySourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Ancestry evidence <ArrowUpRight size={13} />
                          </a>
                        )}
                      </div>
                    </>
                  )}
                  {reaction && (
                    <>
                      <h3>{reaction.title}</h3>
                      <p className="submitted-text">{reaction.content}</p>
                      <p>
                        {reaction.kind} · {formatDate(reaction.date)}
                        {reaction.time
                          ? ` ${reaction.time} ${reaction.timeZone}`
                          : " · exact time not established"}
                      </p>
                      <p className="small-note">
                        Map statement count:{" "}
                        {reaction.kind === "statement" ||
                        reaction.publicStatement
                          ? "includes this politician once, if the cited statement is supported"
                          : "does not count this action or attendance alone as speaking up"}
                        .
                      </p>
                      <p>{reaction.dateNote}</p>
                      <div className="source-chips">
                        {[reaction.sourceUrl, ...reaction.evidenceUrls].map(
                          (url, index) => (
                            <a
                              href={url}
                              key={url}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Evidence {index + 1} <ArrowUpRight size={13} />
                            </a>
                          ),
                        )}
                      </div>
                    </>
                  )}
                  {submission.kind === "datapoint" && (
                    <>
                      <p>{submission.data.inclusion}</p>
                      {submission.data.replacesId && (
                        <p className="review-warning">
                          Proposed correction to: {submission.data.replacesId}.
                          Existing admitted information is unchanged until
                          approval.
                        </p>
                      )}
                    </>
                  )}
                  {submission.kind === "report" && (
                    <>
                      <p className="review-warning">
                        Report target: {submission.data.targetId}
                      </p>
                      <p className="submitted-text">{submission.data.reason}</p>
                      <div className="source-chips">
                        {submission.data.evidenceUrls.map((url, index) => (
                          <a
                            key={url}
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Evidence {index + 1} <ArrowUpRight size={13} />
                          </a>
                        ))}
                      </div>
                    </>
                  )}
                  <label>
                    Review reason{" "}
                    {item.kind === "datapoint" && "(public if admitted)"}
                    <textarea
                      minLength={10}
                      maxLength={1000}
                      rows={2}
                      value={notes[item.id] ?? ""}
                      onChange={(event) =>
                        setNotes((current) => ({
                          ...current,
                          [item.id]: event.target.value,
                        }))
                      }
                    />
                  </label>
                  <label className="checkbox-field">
                    <input
                      type="checkbox"
                      checked={confirmed[item.id] ?? false}
                      onChange={(event) =>
                        setConfirmed((current) => ({
                          ...current,
                          [item.id]: event.target.checked,
                        }))
                      }
                    />
                    I reviewed the sources, politician identity, jurisdiction,
                    date precision and the effect of this decision.
                  </label>
                  <div className="moderation-actions">
                    {item.state === "admitted" ? (
                      <button
                        className="button outline"
                        disabled={busy}
                        onClick={() => void decide(item, "return-to-pending")}
                      >
                        Return only this datapoint to review
                      </button>
                    ) : item.kind === "datapoint" ? (
                      <>
                        <button
                          className="button yellow"
                          disabled={busy}
                          onClick={() => void decide(item, "approve")}
                        >
                          Approve and publish
                        </button>
                        <button
                          className="button outline"
                          disabled={busy}
                          onClick={() => void decide(item, "reject")}
                        >
                          Reject
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          className="button yellow"
                          disabled={busy}
                          onClick={() => void decide(item, "resolve")}
                        >
                          Resolve report, keep published record
                        </button>
                        <button
                          className="button outline"
                          disabled={busy}
                          onClick={() => void decide(item, "withdraw-target")}
                        >
                          Withdraw only the reported datapoint
                        </button>
                        <button
                          className="button outline"
                          disabled={busy}
                          onClick={() => void decide(item, "reject")}
                        >
                          Reject report
                        </button>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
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
