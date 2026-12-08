import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Check,
  ChevronDown,
  Flag,
  LockKeyhole,
  Send,
  X,
} from "lucide-react";
import { visitorSubmissionSchema } from "../../shared/private-review";
import {
  responseActions,
  type ResponseAction,
} from "../../shared/response-actions";
import type { Dataset } from "../lib/schema";
import { reviewConnected, submitPrivately } from "../lib/review-api";

export function Contributions({
  defaultName,
  reportId,
  requestId,
  data,
}: {
  defaultName: string;
  reportId: string;
  requestId: number;
  data: Dataset;
}) {
  const [kind, setKind] = useState<"datapoint" | "report">("datapoint");
  const [open, setOpen] = useState(false);
  const dataPointButton = useRef<HTMLButtonElement>(null);
  const reportButton = useRef<HTMLButtonElement>(null);
  const [name, setName] = useState("");
  const [position, setPosition] = useState("");
  const [personId, setPersonId] = useState("");
  const [actions, setActions] = useState<ResponseAction[]>([]);
  const [profileOnly, setProfileOnly] = useState(false);
  const [when, setWhen] = useState("");
  const [evidence, setEvidence] = useState("");
  const [reason, setReason] = useState("");
  const [website, setWebsite] = useState("");
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState("");
  const submissionId = useRef(crypto.randomUUID());
  function changed() {
    submissionId.current = crypto.randomUUID();
    setReceipt("");
  }
  function chooseName(value: string) {
    const person = data.people.find(
      (person) => person.name.toLowerCase() === value.trim().toLowerCase(),
    );
    setName(value);
    setPersonId(person?.id ?? "");
    if (person) setPosition(person.offices[0].title);
    else if (personId) setPosition("");
    changed();
  }
  useEffect(() => {
    if (!requestId) return;
    if (defaultName) chooseName(defaultName);
    setTarget(reportId);
    setKind(reportId ? "report" : "datapoint");
    setOpen(true);
    setError("");
    changed();
  }, [requestId, defaultName, reportId]);
  function chooseForm(next: "datapoint" | "report") {
    setOpen((current) => kind !== next || !current);
    setKind(next);
    setError("");
    changed();
  }
  function closeForm() {
    setOpen(false);
    (kind === "datapoint" ? dataPointButton : reportButton).current?.focus();
  }
  function selectAction(action: ResponseAction, selected: boolean) {
    setProfileOnly(false);
    setActions((current) =>
      selected
        ? [...current, action]
        : current.filter((value) => value !== action),
    );
    changed();
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setReceipt("");
    const parsed = visitorSubmissionSchema.safeParse({
      version: 2,
      id: submissionId.current,
      kind,
      website,
      data:
        kind === "datapoint"
          ? {
              politicianId: personId || undefined,
              name,
              position,
              actions,
              profileOnly,
              when: profileOnly ? null : when,
              evidenceUrl: evidence,
            }
          : {
              politicianId: personId || undefined,
              name,
              position,
              targetId:
                target || (personId ? `profile-${personId}` : undefined),
              reason,
              evidenceUrl: evidence,
            },
    });
    if (!parsed.success) {
      setError(parsed.error.issues.map((issue) => issue.message).join(" "));
      return;
    }
    setBusy(true);
    try {
      const saved = await submitPrivately(parsed.data);
      setReceipt(`${saved.message} Reference ${saved.id.slice(0, 8)}.`);
      setName("");
      setPosition("");
      setPersonId("");
      setActions([]);
      setProfileOnly(false);
      setWhen("");
      setEvidence("");
      setReason("");
      setTarget("");
      submissionId.current = crypto.randomUUID();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "The form could not be saved. No success was confirmed.",
      );
    } finally {
      setBusy(false);
    }
  }
  const reportedEvent = data.events.find(
    (event) => (event.communityId ?? event.id) === target,
  );
  return (
    <section
      id="contribute"
      className="contributions-section"
      aria-labelledby="contribute-title"
    >
      <div className="section-title">
        <span className="eyebrow">Help build the record</span>
        <h2 id="contribute-title">Have a data point?</h2>
        <p>
          Choose a form to open it. No account needed. A moderator checks the
          evidence and adds any missing profile details before publication.
        </p>
      </div>
      {!reviewConnected && (
        <p className="service-warning" role="status">
          <AlertCircle size={20} />
          The private form service is unavailable. Nothing is saved or sent to
          public GitHub Issues.
        </p>
      )}
      <div className="contribution-options" aria-label="Submission type">
        <button
          ref={dataPointButton}
          className={open && kind === "datapoint" ? "active" : ""}
          aria-label="Submit a data point"
          aria-expanded={open && kind === "datapoint"}
          aria-controls="visitor-form-panel"
          onClick={() => chooseForm("datapoint")}
        >
          <Send size={20} />
          <span>
            Submit a data point<small>Existing or missing politician</small>
          </span>
          <ChevronDown size={18} aria-hidden="true" />
        </button>
        <button
          ref={reportButton}
          className={open && kind === "report" ? "active" : ""}
          aria-label="Report a specific error"
          aria-expanded={open && kind === "report"}
          aria-controls="visitor-form-panel"
          onClick={() => chooseForm("report")}
        >
          <Flag size={20} />
          <span>
            Report a specific error
            <small>Four questions · no reaction date needed</small>
          </span>
          <ChevronDown size={18} aria-hidden="true" />
        </button>
      </div>
      <div id="visitor-form-panel" hidden={!open}>
        <form
          className="quick-form"
          onSubmit={submit}
          aria-label={
            kind === "datapoint"
              ? "Five-question data point form"
              : "Four-question error report form"
          }
        >
          <div className="form-disclosure-bar">
            <strong>
              {kind === "datapoint"
                ? "Five-question data point form"
                : "Four-question error report"}
            </strong>
            <button type="button" className="text-link" onClick={closeForm}>
              Close form <X size={15} />
            </button>
          </div>
          <div className="honeypot" aria-hidden="true">
            <label>
              Website
              <input
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(event) => setWebsite(event.target.value)}
              />
            </label>
          </div>
          {target && kind === "report" && (
            <p className="form-context">
              Reviewing:{" "}
              {reportedEvent?.title ?? "the selected politician profile"}.{" "}
              <button
                type="button"
                className="text-link"
                onClick={() => {
                  setTarget("");
                  changed();
                }}
              >
                Clear selection
              </button>
            </p>
          )}
          <div className="quick-form-grid">
            <div className="visitor-question">
              <label htmlFor="visitor-name">
                <span aria-hidden="true">1</span>Politician’s name
              </label>
              <input
                id="visitor-name"
                list="known-politicians"
                required
                minLength={2}
                maxLength={100}
                value={name}
                onChange={(event) => chooseName(event.target.value)}
                placeholder="Choose an existing name or type a new one"
                autoComplete="off"
              />
              <datalist id="known-politicians">
                {data.people.map((person) => (
                  <option value={person.name} key={person.id} />
                ))}
              </datalist>
            </div>
            <div className="visitor-question">
              <label htmlFor="visitor-position">
                <span aria-hidden="true">2</span>Position or office
              </label>
              <input
                id="visitor-position"
                required
                minLength={2}
                maxLength={250}
                value={position}
                onChange={(event) => {
                  setPosition(event.target.value);
                  changed();
                }}
                placeholder="For example: U.S. Senator for New Jersey"
              />
            </div>
            {kind === "datapoint" ? (
              <>
                <fieldset className="visitor-question question-full action-question">
                  <legend>
                    <span aria-hidden="true">3</span>What did they do?{" "}
                    <small>Choose all that apply.</small>
                  </legend>
                  <p className="action-choice-note">
                    Describe the observable format, not sincerity or motive. If
                    unsure, choose “Public statement / condolences.” For a
                    re-share, link to the politician's own re-share or
                    quote-post.
                  </p>
                  <div className="action-choice-grid">
                    {responseActions.map((action) => (
                      <label
                        key={action.id}
                        className={actions.includes(action.id) ? "checked" : ""}
                      >
                        <input
                          type="checkbox"
                          checked={actions.includes(action.id)}
                          onChange={(event) =>
                            selectAction(action.id, event.target.checked)
                          }
                        />
                        {action.label}
                      </label>
                    ))}
                  </div>
                  <label className="profile-only-choice">
                    <input
                      type="checkbox"
                      checked={profileOnly}
                      onChange={(event) => {
                        setProfileOnly(event.target.checked);
                        if (event.target.checked) setActions([]);
                        changed();
                      }}
                    />
                    Only add this politician—I have no response to report.
                  </label>
                </fieldset>
                <div className="visitor-question">
                  <label htmlFor="visitor-when">
                    <span aria-hidden="true">4</span>When?
                  </label>
                  <input
                    id="visitor-when"
                    required={!profileOnly}
                    disabled={profileOnly}
                    maxLength={200}
                    value={when}
                    onChange={(event) => {
                      setWhen(event.target.value);
                      changed();
                    }}
                    placeholder="2026-12-05; add time / timezone only if known"
                    aria-describedby="visitor-when-note"
                  />
                  <small id="visitor-when-note">
                    {profileOnly
                      ? "Not needed for a profile-only proposal."
                      : "Date unknown? Say so. Do not invent a time."}
                  </small>
                </div>
              </>
            ) : (
              <div className="visitor-question question-full">
                <label htmlFor="visitor-error">
                  <span aria-hidden="true">3</span>What is wrong?
                </label>
                <textarea
                  id="visitor-error"
                  required
                  minLength={10}
                  maxLength={2000}
                  rows={3}
                  value={reason}
                  onChange={(event) => {
                    setReason(event.target.value);
                    changed();
                  }}
                  placeholder="Point out the specific error and what the evidence supports."
                />
              </div>
            )}
            <div className="visitor-question">
              <label htmlFor="visitor-evidence">
                <span aria-hidden="true">
                  {kind === "datapoint" ? "5" : "4"}
                </span>
                Evidence link
              </label>
              <input
                id="visitor-evidence"
                type="url"
                required
                pattern="https://.*"
                maxLength={1000}
                value={evidence}
                onChange={(event) => {
                  setEvidence(event.target.value);
                  changed();
                }}
                placeholder="https://official-statement-or-news-report…"
              />
            </div>
          </div>
          <p className="quick-form-note">
            <LockKeyhole size={15} />
            Only moderators can see this submission before approval. Use
            public-source evidence; no personal contact details, minors’
            identities or graphic content. Reports never cause automatic
            removals.
          </p>
          {error && (
            <p className="form-error" role="alert">
              <AlertCircle size={18} />
              {error}
            </p>
          )}
          {receipt && (
            <p className="form-success" role="status">
              <Check size={18} />
              {receipt}
            </p>
          )}
          <button
            className="button yellow"
            type="submit"
            disabled={!reviewConnected || busy}
          >
            <Send size={17} />
            {busy ? "Sending…" : "Send for private review"}
          </button>
        </form>
      </div>
    </section>
  );
}
