import { calculateLiangIndex } from "../lib/liang-index";
import { responseTiming, timingBandLabels } from "../lib/response-summary";
import { formatDate } from "../lib/tracker";
import type { Dataset } from "../lib/schema";

type IndexResult = ReturnType<typeof calculateLiangIndex>;

export function LiangIndexBadge({
  index,
  id,
}: {
  index: IndexResult | null;
  id: string;
}) {
  if (!index) return null;
  const text =
    index.status === "scored"
      ? `${index.score}/5${index.provisional ? "*" : ""}`
      : index.status === "no-record"
        ? "No record"
        : "—";
  return (
    <span
      id={id}
      className="liang-index-badge"
      aria-label={`Liang's Index: ${index.status === "scored" ? `${index.score} of 5${index.provisional ? ", provisional" : ""}` : index.status === "no-record" ? "No record" : "Not enough evidence"}`}
      title={
        index.status !== "scored"
          ? index.reason
          : `Editorial documented-record assessment${index.provisional ? "; provisional because response/content/comparison evidence is incomplete" : ""}. Open the profile for evidence and the scoring rule.`
      }
    >
      Liang's Index <strong>{text}</strong>
    </span>
  );
}

export function LiangIndexDetails({
  personId,
  data,
}: {
  personId: string;
  data: Dataset;
}) {
  const evidence = data.indexEvidence;
  if (!evidence?.rules) return null;
  const rules = evidence.rules;
  const index = calculateLiangIndex(personId, data, rules);
  const event = data.events.find(
    (event) => event.id === index.dimensions.speed.eventId,
  );
  const timing = event ? responseTiming(event, data.meta.deathDate) : null;
  const comparison = data.indexEvidence?.comparison;
  const comparisonSources = [
    ...(comparison?.incident.sourceIds ?? []),
    ...(comparison?.responses
      .filter((response) =>
        index.dimensions.comparison.responseIds.includes(response.id),
      )
      .flatMap((response) => response.sourceIds) ?? []),
  ];
  const evidenceLinks = (ids: string[]) => (
    <div className="source-chips">
      {[...new Set(ids)].map((id) => {
        const source = data.sources.find((source) => source.id === id);
        return (
          source && (
            <a
              key={id}
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {source.publisher} ↗
            </a>
          )
        );
      })}
    </div>
  );
  return (
    <section
      className="liang-index-details"
      aria-labelledby="liang-index-title"
    >
      <div className="record-heading">
        <h3 id="liang-index-title">Liang's Index</h3>
        <strong>
          {index.status === "scored"
            ? `${index.score}/5`
            : index.status === "no-record"
              ? "No record"
              : "Not enough evidence"}
        </strong>
      </div>
      <p className="small-note">
        An editorial assessment of this documented record, not an objective
        measure of sincerity, intent or moral worth. It does not compare the
        worth of victims or communities.
        {index.status !== "scored" ? ` ${index.reason}` : ""}
        {index.provisional
          ? " *Provisional: response, content or comparison evidence is incomplete. No recorded response is not proof of silence."
          : ""}
      </p>
      {evidence.note && <p className="small-note">{evidence.note}</p>}
      <dl className="index-dimensions">
        <div>
          <dt>Liang response speed</dt>
          <dd>
            {index.dimensions.speed.points === null
              ? index.status === "no-record"
                ? "No Liang response recorded in this checkpoint"
                : "Timing not established"
              : `${index.dimensions.speed.points} base points`}
            {" · "}
            {timingBandLabels[index.dimensions.speed.band]}
            {timing
              ? ` · ${timing.dateText}${timing.timeText ? ` ${timing.timeText}` : ""}`
              : ""}
            {timing ? ` · ${timing.precision}` : ""}
            {evidenceLinks(event?.sourceIds ?? [])}
          </dd>
        </div>
        <div>
          <dt>Justice / accountability</dt>
          <dd>
            {index.dimensions.speed.band === "none"
              ? "No Liang response available to classify"
              : index.dimensions.content.points === null
                ? "Required content not classified"
                : `+${index.dimensions.content.points} ${index.dimensions.content.points === 1 ? "point" : "points"} · ${index.dimensions.content.supportsJusticeOrAccountability ? "Explicit request documented" : "No explicit request established in the reviewed response"}`}
            {" · "}Any documented response, including later follow-ups
            {evidenceLinks(index.dimensions.content.sourceIds)}
            {index.dimensions.content.eventIds.length > 0 && (
              <details className="event-provenance">
                <summary>Source-reviewed content support</summary>
                {evidence.contentReviews
                  .filter(
                    (review) =>
                      index.dimensions.content.eventIds.includes(
                        review.eventId,
                      ) &&
                      (!index.dimensions.content
                        .supportsJusticeOrAccountability ||
                        review.supportsJusticeOrAccountability),
                  )
                  .map((review) => (
                    <p key={review.eventId}>
                      {review.rationale} Checked{" "}
                      {formatDate(review.review.checkedOn)}.
                      {review.review.humanReviewed
                        ? " Human review recorded."
                        : " Human review pending."}
                    </p>
                  ))}
              </details>
            )}
          </dd>
        </div>
        <div>
          <dt>Milwaukee comparison</dt>
          <dd>
            {index.dimensions.comparison.deduction
              ? `−${index.dimensions.comparison.deduction} ${index.dimensions.comparison.deduction === 1 ? "point" : "points"}`
              : "No deduction"}
            {" · "}
            {index.dimensions.comparison.note}
            {comparison?.responses
              .filter((response) =>
                index.dimensions.comparison.responseIds.includes(response.id),
              )
              .map((response) => (
                <p className="small-note" key={response.id}>
                  {response.date
                    ? formatDate(response.date)
                    : response.documentedBy
                      ? `Documented by ${formatDate(response.documentedBy)}`
                      : "Date unknown"}{" "}
                  ·{" "}
                  {response.occurredAt
                    ? new Intl.DateTimeFormat("en-US", {
                        timeZone: "America/Chicago",
                        hour: "numeric",
                        minute: "2-digit",
                        timeZoneName: "short",
                      }).format(new Date(response.occurredAt))
                    : response.date
                      ? "Date only; exact response time unknown"
                      : "Exact response day and time unknown"}
                  . {response.summary}
                </p>
              ))}
            {evidenceLinks(comparisonSources)}
          </dd>
        </div>
      </dl>
      <p className="small-note">
        Rule {rules.id}: blue (by Dec 4) = 4, yellow (Dec 5–6) = 3, red (Dec 7+)
        = 2. Add 1 for a verified explicit justice, accountability or
        investigation request in any Liang response. Subtract 1 once for a
        verified personal Milwaukee response from Dec 11 through the cutoff only
        when Liang is yellow, red or unrecorded. Only blue is exempt; unknown
        timing is not automatically late. Scores are bounded to 1–5; this is not
        a 24-hour test. Undated-only Liang responses have no numeric Index.
        Milwaukee-only evidence uses an internal base of 2 less 1, giving
        provisional 1/5. If neither case has a qualifying record, show “No
        record” without a number.
      </p>
      <p className="small-note">
        Evidence cutoff:{" "}
        {new Intl.DateTimeFormat("en-US", {
          timeZone: "America/New_York",
          month: "short",
          day: "numeric",
          year: "numeric",
          hour: "numeric",
          minute: "2-digit",
          timeZoneName: "short",
        }).format(new Date(rules.cutoff))}
        . Snapshot compiled {formatDate(evidence.checkedOn)}; individual source
        review dates remain in the record. Missing or imprecise evidence is not
        a confirmed absence of response. The approximate Milwaukee police
        response time is not an attack-start clock.
      </p>
    </section>
  );
}
