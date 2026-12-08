import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  AlertCircle,
  Check,
  Flag,
  LoaderCircle,
  LockKeyhole,
  Send,
} from "lucide-react";
import { visitorSubmissionSchema } from "../../shared/private-review";
import { identityLabels, officeLabels } from "../lib/tracker";
import { regions } from "../lib/regions";
import type { Dataset } from "../lib/schema";
import { reviewConnected, submitPrivately } from "../lib/review-api";

const emptyForm = {
  politicianId: "",
  name: "",
  office: "",
  region: "NY",
  level: "local",
  officeStatus: "unverified",
  asOf: "",
  profileSource: "",
  identityCategory: "unverified",
  heritage: "",
  identitySource: "",
  campaignYear: "",
  title: "",
  content: "",
  reactionKind: "statement",
  date: "",
  time: "",
  timeZone: "America/New_York",
  sourceUrl: "",
  dateNote: "",
  evidenceUrls: "",
  replacesId: "",
  inclusion: "",
  website: "",
};
const timezones = [
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Anchorage",
  "Pacific/Honolulu",
  "UTC",
];
const urls = (text: string) =>
  text
    .split(/\r?\n/)
    .map((value) => value.trim())
    .filter(Boolean);

export function Contributions({
  defaultName,
  reportId,
  data,
}: {
  defaultName: string;
  reportId: string;
  data: Dataset;
}) {
  const [kind, setKind] = useState<"datapoint" | "report">("datapoint");
  const [form, setForm] = useState(emptyForm);
  const [profileOnly, setProfileOnly] = useState(false);
  const [includesStatement, setIncludesStatement] = useState(false);
  const [target, setTarget] = useState("");
  const [reason, setReason] = useState("");
  const [reportEvidence, setReportEvidence] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState("");
  const submissionId = useRef(crypto.randomUUID());
  function choosePolitician(id: string) {
    const person = data.people.find((person) => person.id === id);
    submissionId.current = crypto.randomUUID();
    if (!person) {
      setForm(emptyForm);
      return;
    }
    const office = person.offices[0];
    setForm((current) => ({
      ...current,
      politicianId: id,
      name: person.name,
      office: office.title,
      region: office.region,
      level: office.level,
      officeStatus: office.status,
      asOf: office.asOf,
      profileSource:
        data.sources.find((source) => source.id === office.sourceIds[0])?.url ??
        "",
      identityCategory: person.identity.category,
      heritage: person.identity.heritage,
      identitySource:
        data.sources.find(
          (source) => source.id === person.identity.sourceIds[0],
        )?.url ?? "",
      inclusion: person.inclusion,
      campaignYear: office.campaignYear ? String(office.campaignYear) : "",
    }));
  }
  useEffect(() => {
    const person = data.people.find((person) => person.name === defaultName);
    if (person) choosePolitician(person.id);
  }, [defaultName]);
  useEffect(() => {
    if (reportId) {
      setTarget(reportId);
      setKind("report");
      setReceipt("");
    }
  }, [reportId]);
  function update(key: keyof typeof emptyForm, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
    submissionId.current = crypto.randomUUID();
    setReceipt("");
  }
  const field = (key: keyof typeof emptyForm) => ({
    value: form[key],
    onChange: (
      event: ChangeEvent<
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      >,
    ) => update(key, event.target.value),
  });
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setReceipt("");
    if (!consent) {
      setError(
        "Confirm that your submission contains public-source evidence and no personal contact details.",
      );
      return;
    }
    const raw =
      kind === "datapoint"
        ? {
            id: submissionId.current,
            kind,
            website: form.website,
            data: {
              politicianId: form.politicianId || undefined,
              replacesId: form.replacesId || undefined,
              profile: {
                name: form.name,
                office: form.office,
                region: form.region,
                level: form.level,
                officeStatus: form.officeStatus,
                asOf: form.asOf,
                sourceUrl: form.profileSource,
                identityCategory: form.identityCategory,
                heritage: form.heritage,
                identitySourceUrl: form.identitySource || undefined,
                campaignYear: form.campaignYear
                  ? Number(form.campaignYear)
                  : undefined,
              },
              reaction: profileOnly
                ? null
                : {
                    title: form.title,
                    content: form.content,
                    kind: form.reactionKind,
                    publicStatement:
                      form.reactionKind === "statement" || includesStatement,
                    date: form.date,
                    time: form.time || undefined,
                    timeZone: form.timeZone,
                    sourceUrl: form.sourceUrl,
                    evidenceUrls: urls(form.evidenceUrls),
                    dateNote: form.dateNote,
                  },
              inclusion: form.inclusion,
            },
          }
        : {
            id: submissionId.current,
            kind,
            website: form.website,
            data: {
              targetId: target,
              politicianName:
                data.people.find(
                  (person) =>
                    `profile-${person.id}` === target ||
                    data.events.some(
                      (event) =>
                        event.personId === person.id &&
                        (event.communityId ?? event.id) === target,
                    ),
                )?.name ?? defaultName,
              reason,
              evidenceUrls: urls(reportEvidence),
            },
          };
    const parsed = visitorSubmissionSchema.safeParse(raw);
    if (!parsed.success) {
      setError(
        parsed.error.issues
          .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
          .join(" "),
      );
      return;
    }
    setBusy(true);
    try {
      const saved = await submitPrivately(parsed.data);
      setReceipt(`${saved.message} Reference ${saved.id.slice(0, 8)}.`);
      setForm(emptyForm);
      setReason("");
      setReportEvidence("");
      setTarget("");
      setConsent(false);
      setProfileOnly(false);
      setIncludesStatement(false);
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
          No GitHub account needed. Submit a form here; only a moderator can see
          it before approval. Evidence links only—no image uploads or contact
          details.
        </p>
      </div>
      {!reviewConnected && (
        <p className="service-warning" role="status">
          <AlertCircle size={20} />
          Private forms are being connected. Nothing is saved or sent to public
          GitHub Issues while this service is unavailable.
        </p>
      )}
      <div className="contribution-options" aria-label="Submission type">
        <button
          className={kind === "datapoint" ? "active" : ""}
          aria-pressed={kind === "datapoint"}
          onClick={() => {
            setKind("datapoint");
            setError("");
          }}
        >
          <Send size={20} />
          <span>
            Submit a data point
            <small>For a missing or existing politician</small>
          </span>
        </button>
        <button
          className={kind === "report" ? "active" : ""}
          aria-pressed={kind === "report"}
          onClick={() => {
            setKind("report");
            setError("");
          }}
        >
          <Flag size={20} />
          <span>
            Report a specific error
            <small>Ask a moderator to review one claim</small>
          </span>
        </button>
      </div>
      <form className="direct-form" onSubmit={submit}>
        <div className="honeypot" aria-hidden="true">
          <label>
            Website
            <input tabIndex={-1} autoComplete="off" {...field("website")} />
          </label>
        </div>
        {kind === "datapoint" ? (
          <>
            <label>
              Politician
              <select
                value={form.politicianId}
                onChange={(event) => choosePolitician(event.target.value)}
              >
                <option value="">Add a missing politician</option>
                {data.people.map((person) => (
                  <option value={person.id} key={person.id}>
                    {person.name}
                  </option>
                ))}
              </select>
            </label>
            <fieldset>
              <legend>Profile</legend>
              <div className="form-grid">
                <label>
                  Public name
                  <input
                    required
                    minLength={2}
                    maxLength={100}
                    {...field("name")}
                  />
                </label>
                <label>
                  State or jurisdiction
                  <select {...field("region")}>
                    <option value="US">National office</option>
                    {Object.entries(regions)
                      .filter(([id]) => id !== "US")
                      .sort((a, b) => a[1].localeCompare(b[1]))
                      .map(([id, name]) => (
                        <option key={id} value={id}>
                          {name}
                        </option>
                      ))}
                  </select>
                </label>
                <label className="span-two">
                  Office or campaign title
                  <input
                    required
                    minLength={2}
                    maxLength={250}
                    {...field("office")}
                  />
                </label>
                <label>
                  Office level
                  <select {...field("level")}>
                    <option value="local">Local</option>
                    <option value="state">State</option>
                    <option value="federal">Federal / national</option>
                  </select>
                </label>
                <label>
                  Office status
                  <select {...field("officeStatus")}>
                    {Object.entries(officeLabels).map(([id, label]) => (
                      <option key={id} value={id}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                {["candidate", "past-candidate"].includes(
                  form.officeStatus,
                ) && (
                  <label>
                    Campaign election year
                    <input
                      required
                      type="number"
                      min={1900}
                      max={2100}
                      {...field("campaignYear")}
                    />
                  </label>
                )}
                <label>
                  Profile information accurate as of
                  <input required type="date" {...field("asOf")} />
                </label>
                <label>
                  Office / profile source URL
                  <input
                    required
                    type="url"
                    pattern="https://.*"
                    maxLength={1000}
                    {...field("profileSource")}
                  />
                </label>
                <label>
                  Documented descent
                  <select {...field("identityCategory")}>
                    {Object.entries(identityLabels).map(([id, name]) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                  </select>
                  <small>Unknown stays unknown, not non-Asian.</small>
                </label>
                <label>
                  Heritage description
                  <input maxLength={500} {...field("heritage")} />
                </label>
                <label className="span-two">
                  Ancestry source URL{" "}
                  {form.identityCategory === "unverified"
                    ? "(optional)"
                    : "(required)"}
                  <input
                    type="url"
                    required={form.identityCategory !== "unverified"}
                    pattern="https://.*"
                    maxLength={1000}
                    {...field("identitySource")}
                  />
                </label>
                <label className="span-two">
                  Why include this public official?
                  <textarea
                    required
                    minLength={10}
                    maxLength={1000}
                    rows={2}
                    {...field("inclusion")}
                  />
                </label>
              </div>
            </fieldset>
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={profileOnly}
                onChange={(event) => {
                  setProfileOnly(event.target.checked);
                  if (event.target.checked)
                    setForm((current) => ({ ...current, replacesId: "" }));
                  submissionId.current = crypto.randomUUID();
                }}
              />
              I am adding profile information only; I am not claiming a response
              exists.
            </label>
            {!profileOnly && (
              <fieldset>
                <legend>Reaction and evidence</legend>
                <div className="form-grid">
                  <label className="span-two">
                    Short factual title
                    <input
                      required
                      minLength={5}
                      maxLength={180}
                      {...field("title")}
                    />
                  </label>
                  <label className="span-two">
                    What did they say or do?
                    <textarea
                      required
                      minLength={20}
                      maxLength={5000}
                      rows={4}
                      {...field("content")}
                    />
                  </label>
                  <label>
                    Reaction type
                    <select {...field("reactionKind")}>
                      <option value="statement">Public statement</option>
                      <option value="action">Documented action</option>
                      <option value="commitment">
                        Announced commitment, not completed
                      </option>
                    </select>
                  </label>
                  {form.reactionKind !== "statement" && (
                    <label className="checkbox-field span-two">
                      <input
                        type="checkbox"
                        checked={includesStatement}
                        onChange={(event) => {
                          setIncludesStatement(event.target.checked);
                          submissionId.current = crypto.randomUUID();
                        }}
                      />
                      The cited evidence also documents an explicit public
                      statement, not just attendance or an action.
                    </label>
                  )}
                  <label>
                    Reaction date
                    <input
                      required
                      type="date"
                      min="2026-11-25"
                      {...field("date")}
                    />
                  </label>
                  <label>
                    Exact time, if known
                    <input type="time" {...field("time")} />
                    <small>
                      Leave blank if the source only establishes a day.
                    </small>
                  </label>
                  <label>
                    Source timezone
                    <select {...field("timeZone")}>
                      {timezones.map((zone) => (
                        <option key={zone} value={zone}>
                          {zone.replaceAll("_", " ")}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="span-two">
                    How are the date and time supported?
                    <textarea
                      required
                      minLength={5}
                      maxLength={1500}
                      rows={2}
                      {...field("dateNote")}
                    />
                  </label>
                  <label className="span-two">
                    Main public evidence URL
                    <input
                      required
                      type="url"
                      pattern="https://.*"
                      maxLength={1000}
                      {...field("sourceUrl")}
                    />
                  </label>
                  <label className="span-two">
                    Additional evidence URLs (optional; up to 5, one per line)
                    <textarea
                      maxLength={5000}
                      rows={2}
                      {...field("evidenceUrls")}
                    />
                  </label>
                  {form.politicianId && (
                    <label className="span-two">
                      Does this correct an existing reaction?
                      <select {...field("replacesId")}>
                        <option value="">
                          No—add a new datapoint and keep existing information
                        </option>
                        {data.events
                          .filter(
                            (event) => event.personId === form.politicianId,
                          )
                          .map((event) => (
                            <option
                              key={event.id}
                              value={event.communityId ?? event.id}
                            >
                              {event.title}
                            </option>
                          ))}
                      </select>
                      <small>
                        A correction replaces only that datapoint, and only
                        after approval.
                      </small>
                    </label>
                  )}
                </div>
              </fieldset>
            )}
          </>
        ) : (
          <>
            <label>
              Which published information is incorrect?
              <select
                required
                value={target}
                onChange={(event) => {
                  setTarget(event.target.value);
                  submissionId.current = crypto.randomUUID();
                }}
              >
                <option value="">Choose one profile or reaction</option>
                {data.people.map((person) => (
                  <optgroup key={person.id} label={person.name}>
                    <option value={`profile-${person.id}`}>
                      {person.name} — profile
                    </option>
                    {data.events
                      .filter((event) => event.personId === person.id)
                      .map((event) => (
                        <option
                          key={event.id}
                          value={event.communityId ?? event.id}
                        >
                          {person.name} — {event.title}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            </label>
            <label>
              Explain the specific error
              <textarea
                required
                minLength={20}
                maxLength={2000}
                rows={4}
                value={reason}
                onChange={(event) => {
                  setReason(event.target.value);
                  submissionId.current = crypto.randomUUID();
                }}
              />
            </label>
            <label>
              Supporting evidence URLs (optional; up to 5)
              <textarea
                maxLength={5000}
                rows={2}
                value={reportEvidence}
                onChange={(event) => {
                  setReportEvidence(event.target.value);
                  submissionId.current = crypto.randomUUID();
                }}
              />
            </label>
            <p className="small-note">
              This report goes only to moderation. It does not automatically
              remove information or publish an accusation.
            </p>
          </>
        )}
        <label className="checkbox-field">
          <input
            required
            type="checkbox"
            checked={consent}
            onChange={(event) => setConsent(event.target.checked)}
          />
          <span>
            I used public-source evidence and included no personal contact
            details, minors' identities or graphic content. I understand the
            proposal stays nonpublic until moderator approval.
          </span>
        </label>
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
          {busy ? <LoaderCircle size={17} /> : <LockKeyhole size={17} />}Send
          for private review
        </button>
      </form>
    </section>
  );
}
