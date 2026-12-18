import { useEffect, useRef } from "react";
import {
  ArrowUpRight,
  CalendarDays,
  CheckCheck,
  CircleHelp,
  FileText,
  Flag,
  MapPin,
  X,
} from "lucide-react";
import type { Dataset, Person } from "../lib/schema";
import {
  eventsFor,
  formatDate,
  hasPublicRemarks,
  hasAsianTag,
  identityLabels,
  latestSearch,
  officeLabels,
  responseStatus,
  statusLabels,
} from "../lib/tracker";
import { regions } from "../lib/regions";
import { actionLabel } from "../../shared/response-actions";
import { responseTiming } from "../lib/response-summary";
import { LiangIndexDetails } from "./LiangIndex";

type Props = {
  person: Person;
  data: Dataset;
  onClose: () => void;
  onContribute: (name: string) => void;
  onReport?: (id: string) => void;
  returnFocus?: HTMLElement | null;
};

export function ProfileDialog({
  person,
  data,
  onClose,
  onContribute,
  onReport,
  returnFocus,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const events = eventsFor(person.id, data.events);
  const corrections = (data.meta.responseCorrections ?? []).filter(
    (correction) => correction.event.personId === person.id,
  );
  const status = responseStatus(person.id, data);
  const search = latestSearch(person.id, data.reviews);
  const sourceIds = new Set([
    ...person.identity.sourceIds,
    ...person.offices.flatMap((office) => office.sourceIds),
    ...events.flatMap((event) => event.sourceIds),
    ...corrections.flatMap((correction) => correction.event.sourceIds),
  ]);
  function close() {
    dialog.current?.close();
    onClose();
    (returnFocus ?? document.getElementById("politician-search"))?.focus({
      preventScroll: true,
    });
  }
  useEffect(() => {
    const element = dialog.current;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    element?.showModal();
    return () => {
      element?.close();
      document.body.style.overflow = previous;
    };
  }, [person.id]);

  return (
    <dialog
      ref={dialog}
      className="profile-dialog"
      aria-labelledby="profile-name"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <div className="dialog-heading">
        <span className="eyebrow">The public record</span>
        <button
          className="icon-button"
          autoFocus
          aria-label="Close politician profile"
          onClick={close}
        >
          <X size={21} />
        </button>
      </div>
      <div className="profile-top">
        <div className="avatar large" aria-hidden="true">
          {person.name
            .split(" ")
            .map((part) => part[0])
            .slice(0, 2)
            .join("")}
        </div>
        <div>
          <h2 id="profile-name">
            {person.name}
            {hasAsianTag(person) && (
              <>
                &nbsp;<em className="asian-marker">Asian</em>
              </>
            )}
          </h2>
          <p>{person.offices[0].title}</p>
          <span className={`status-pill ${status}`}>
            {statusLabels[status]}
          </span>
        </div>
      </div>
      <div className="profile-facts">
        <div>
          <span className="field-label">
            {person.communityRecord
              ? "Source-linked submitted background"
              : "Documented background"}
          </span>
          <strong>{identityLabels[person.identity.category]}</strong>
          <p>{person.identity.heritage}</p>
          <small>{person.identity.note}</small>
        </div>
        <div>
          <span className="field-label">Why this person is included</span>
          <p>{person.inclusion}</p>
          {person.website && (
            <a
              className="text-link"
              href={person.website}
              target="_blank"
              rel="noopener noreferrer"
            >
              Official website <ArrowUpRight size={14} />
            </a>
          )}
        </div>
      </div>
      <details className="office-details">
        <summary>
          <MapPin size={16} /> Offices, state associations & dates{" "}
          <span>{person.offices.length}</span>
        </summary>
        {person.offices.map((office, index) => (
          <div className="office-record" key={`${office.title}-${index}`}>
            <strong>{office.title}</strong>
            <p>
              {regions[office.region]} · {office.level} ·{" "}
              {officeLabels[office.status]}
            </p>
            <small>
              Office information as of {formatDate(office.asOf)}. {office.note}
            </small>
            <div className="source-chips">
              {office.sourceIds.map((id) => {
                const source = data.sources.find((item) => item.id === id);
                return (
                  source && (
                    <a
                      key={id}
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {source.publisher} <ArrowUpRight size={12} />
                    </a>
                  )
                );
              })}
            </div>
          </div>
        ))}
      </details>
      <LiangIndexDetails personId={person.id} data={data} />
      <div className="record-heading">
        <h3>Statements & actions</h3>
        <span>
          {events.length} sourced {events.length === 1 ? "entry" : "entries"}
        </span>
      </div>
      {events.length > 0 && (
        <p className="small-note">
          Dated entries are chronological; undated entries follow. “Earliest
          documented” is not a claim about a person's first response. A
          commitment is not a completed action.
        </p>
      )}
      <div className="timeline">
        {events.map((event) => {
          const timing = responseTiming(event, data.meta.deathDate);
          const sharedNotes = [
            event.sharedStatementId
              ? data.meta.sharedStatements?.find(
                  (statement) => statement.id === event.sharedStatementId,
                )?.note
              : undefined,
            event.sharedEvidenceId
              ? data.meta.sharedEvidence?.find(
                  (record) => record.id === event.sharedEvidenceId,
                )?.note
              : undefined,
          ].filter((note) => note !== undefined);
          return (
            <article className="timeline-entry" key={event.id}>
              <span
                className={`timeline-marker ${event.kind}`}
                aria-hidden="true"
              />
              <div className="event-meta">
                {timing.date ? (
                  <time
                    className={`event-date timing-${timing.band}`}
                    dateTime={event.occurredAt ?? timing.date}
                  >
                    {timing.dateText}
                    {timing.timeText ? ` · ${timing.timeText}` : ""}
                  </time>
                ) : (
                  <strong className="event-date timing-unknown">
                    Date unknown
                  </strong>
                )}
                <span>
                  {event.kind === "commitment"
                    ? "Announced commitment"
                    : event.kind}
                </span>
              </div>
              <h4>{event.title}</h4>
              <p className="event-timing-note">
                {timing.elapsedLabel} · {timing.precision}
              </p>
              <div className="card-action-summary">
                {event.actions?.map((action) => (
                  <span key={action}>{actionLabel(action)}</span>
                ))}
              </div>
              <p>{event.summary}</p>
              {sharedNotes.map((note) => (
                <p className="small-note" key={note}>
                  {note}
                </p>
              ))}
              {hasPublicRemarks(event) && (
                <small className="statement-note">
                  Includes a sourced public statement; this politician counts
                  once on the map.
                </small>
              )}
              <div className="source-chips">
                {event.sourceIds.map((id) => {
                  const source = data.sources.find((item) => item.id === id);
                  return (
                    source && (
                      <a
                        key={id}
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {source.publisher} <ArrowUpRight size={12} />
                      </a>
                    )
                  );
                })}
                {event.originalUrl && (
                  <a
                    href={event.originalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {event.evidence === "primary"
                      ? "Original source (text read; see date notes)"
                      : "Original post (not directly checked)"}{" "}
                    <ArrowUpRight size={12} />
                  </a>
                )}
                {event.additionalEvidenceUrls?.map((url, index) => (
                  <a
                    href={url}
                    key={url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Additional evidence {index + 1} <ArrowUpRight size={12} />
                  </a>
                ))}
              </div>
              <details className="event-provenance">
                <summary>
                  <FileText size={13} /> Evidence & date notes
                </summary>
                <p>
                  <strong>
                    {event.evidence === "community"
                      ? "Manually admitted visitor submission; not independent fact-checking"
                      : event.evidence === "primary"
                        ? "Primary source read"
                        : "Attributed news reporting"}
                    .
                  </strong>{" "}
                  {event.dateNote}
                </p>
                <p>
                  {event.review.reviewer} · checked{" "}
                  {formatDate(event.review.checkedOn)} ·{" "}
                  {event.review.humanReviewed
                    ? "Human review recorded"
                    : event.evidence === "community"
                      ? "Independent human review not recorded"
                      : "Human review pending"}
                  .
                </p>
              </details>
              {onReport && (
                <button
                  className="text-link report-point"
                  onClick={() => onReport(event.communityId ?? event.id)}
                >
                  <Flag size={12} /> Report an error in this datapoint
                </button>
              )}
            </article>
          );
        })}
      </div>
      {corrections.map((correction) => (
        <details
          className="event-provenance response-correction"
          key={correction.id}
        >
          <summary>
            <FileText size={13} /> Correction history
          </summary>
          <p>
            {formatDate(correction.correctedOn)} · {correction.reason}
          </p>
          <div className="source-chips">
            {correction.event.sourceIds.map((id) => {
              const source = data.sources.find((source) => source.id === id);
              return (
                source && (
                  <a
                    key={id}
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {source.publisher} <ArrowUpRight size={12} />
                  </a>
                )
              );
            })}
          </div>
        </details>
      ))}
      {status === "not-researched" && (
        <div className="empty-research">
          <CircleHelp size={26} />
          <h4>No response research completed here yet</h4>
          <p>
            This does <strong>not</strong> mean this politician has been silent.
            The project has no documented search or response record for them.
            Help add a source-backed datapoint.
          </p>
        </div>
      )}
      {status === "no-response-found" && search && (
        <div className="empty-research">
          <CalendarDays size={24} />
          <h4>No public response found as of {formatDate(search.checkedOn)}</h4>
          <p>
            This is not proof no response exists. Search scope: {search.scope}
          </p>
          <p>
            Searched {formatDate(search.searchedFrom)}–
            {formatDate(search.searchedThrough)}. Queries:{" "}
            {search.queries.join("; ")}
          </p>
          <ul>
            {search.checkedUrls.map((url) => (
              <li key={url}>
                <a href={url} target="_blank" rel="noopener noreferrer">
                  {new URL(url).hostname}
                </a>
              </li>
            ))}
          </ul>
          <small>
            {search.reviewer} ·{" "}
            {search.humanReviewed
              ? "Human review recorded"
              : "Human review pending"}
          </small>
        </div>
      )}
      {status === "research-incomplete" && (
        <div className="empty-research">
          <CircleHelp size={26} />
          <h4>Response research is incomplete</h4>
          <p>
            Some sources were checked, but access or coverage gaps remain. This
            is not a finding of silence. The actual search scope and limitations
            are recorded below.
          </p>
        </div>
      )}
      {search && (
        <details className="profile-research">
          <summary>
            <FileText size={15} />
            Research scope & access limits
          </summary>
          <p className="small-note">
            {search.outcome === "research-incomplete"
              ? "This search is explicitly incomplete. No negative response finding or claim of silence is made."
              : "These are bounded source checks, not proof of the earliest response anywhere."}
          </p>
          <p>{search.scope}</p>
          {search.xAudit && (
            <p className="small-note">
              {search.xAudit.accounts.length} source-backed X account{" "}
              {search.xAudit.accounts.length === 1 ? "link" : "links"} checked.{" "}
              {search.xAudit.outcome === "accessible-posts"
                ? "Specific relevant posts were readable; this is not full timeline coverage."
                : search.xAudit.outcome === "no-authenticated-account-located"
                  ? "No authenticated individual account was located in the reviewed sources; no replacement handle was guessed."
                  : "No complete incident-period timeline was exposed."}{" "}
              No finding of silence is made.
            </p>
          )}
          <p className="small-note">
            Checked {formatDate(search.checkedOn)} for{" "}
            {formatDate(search.searchedFrom)}–
            {formatDate(search.searchedThrough)}. {search.reviewer} ·{" "}
            {search.humanReviewed
              ? "Human review recorded"
              : "Human review pending"}
            .
          </p>
          {search.queries.length > 0 && (
            <ul>
              {search.queries.map((query) => (
                <li key={query}>{query}</li>
              ))}
            </ul>
          )}
          {search.discovery && <p className="small-note">{search.discovery}</p>}
          {search.notes && <p className="small-note">{search.notes}</p>}
          <ul>
            {(
              search.visits ??
              search.checkedUrls.map((url) => ({
                url,
                access: "Source URL recorded in this review",
              }))
            ).map((visit) => (
              <li key={visit.url}>
                <a href={visit.url} target="_blank" rel="noopener noreferrer">
                  {new URL(visit.url).hostname}
                </a>{" "}
                — {visit.access}
              </li>
            ))}
          </ul>
          {search.accessGaps?.map((gap) => (
            <p className="small-note" key={gap}>
              {gap}
            </p>
          ))}
        </details>
      )}
      <details className="profile-sources">
        <summary>
          <CheckCheck size={16} /> Source ledger & review provenance
        </summary>
        <p className="small-note">{data.meta.reviewNote}</p>
        {[...sourceIds].map((id) => {
          const source = data.sources.find((item) => item.id === id);
          return (
            source && (
              <article key={id}>
                <a href={source.url} target="_blank" rel="noopener noreferrer">
                  {source.title} <ArrowUpRight size={13} />
                </a>
                <small>
                  {source.publisher} ·{" "}
                  {source.publishedOn
                    ? `Published ${formatDate(source.publishedOn)} · `
                    : ""}
                  Read {formatDate(source.accessedOn)}
                </small>
                <p>{source.note}</p>
              </article>
            )
          );
        })}
      </details>
      <div className="dialog-footer">
        <span>
          <Flag size={14} /> Found something missing or incorrect?
        </span>
        <button
          className="button primary small"
          onClick={() => onContribute(person.name)}
        >
          Submit a datapoint <ArrowUpRight size={15} />
        </button>
      </div>
    </dialog>
  );
}
