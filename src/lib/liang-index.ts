import { indexRulesSchema } from "./schema";
import type {
  ComparisonResponse,
  Dataset,
  IndexEvidence,
  IndexRules,
} from "./schema";
import {
  earliestDocumentedResponse,
  responseCalendarDate,
  responseTimingBand,
} from "./response-summary";
import { hasDocumentedResponse, latestSearch } from "./tracker";

export const liangIndexRule = {
  id: "liang-index-v2",
  speedPoints: { early: 4, middle: 3, late: 2 },
  noRecordedResponse: 2,
  justiceBonus: 1,
  comparisonDeduction: 1,
} as const;

function localDate(instant: string, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(instant));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((value) => value.type === type)!.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function comparisonCalendarDate(
  record: Pick<ComparisonResponse, "date" | "occurredAt">,
  timeZone: string,
) {
  return record.occurredAt
    ? localDate(record.occurredAt, timeZone)
    : record.date;
}

export function comparisonTiming(
  response: ComparisonResponse,
  incident: NonNullable<IndexEvidence["comparison"]>["incident"],
) {
  const date = comparisonCalendarDate(response, incident.timeZone);
  const calendarDays =
    date && (response.occurredAt || response.dateBasis === "incident-local")
      ? Math.round(
          (Date.parse(`${date}T12:00:00Z`) -
            Date.parse(`${incident.date}T12:00:00Z`)) /
            86_400_000,
        )
      : null;
  return { date, calendarDays };
}

export function liangIndexInputs(personId: string, data: Dataset) {
  const earliest = earliestDocumentedResponse(personId, data.events);
  const responded = hasDocumentedResponse(personId, data);
  const activeIds = new Set(
    data.events
      .filter(
        (event) => event.personId === personId && event.sourceIds.length > 0,
      )
      .map((event) => event.id),
  );
  const comparison = data.indexEvidence?.comparison;
  return {
    liang: {
      responded,
      earliest,
      speedBand: earliest
        ? responseTimingBand(responseCalendarDate(earliest))
        : responded
          ? "unknown"
          : "none",
      contentReviews: (data.indexEvidence?.contentReviews ?? []).filter(
        (review) => activeIds.has(review.eventId),
      ),
    },
    comparison: comparison
      ? {
          incident: comparison.incident,
          responses: comparison.responses
            .filter(
              (response) =>
                response.personId === personId && response.sourceIds.length > 0,
            )
            .map((response) => ({
              response,
              timing: comparisonTiming(response, comparison.incident),
            })),
        }
      : null,
  };
}

export function calculateLiangIndex(
  personId: string,
  data: Dataset,
  suppliedRules: IndexRules,
) {
  const rules = indexRulesSchema.parse(suppliedRules);
  const inputs = liangIndexInputs(personId, data);
  const { responded, earliest, speedBand, contentReviews } = inputs.liang;
  const justiceReviews = contentReviews.filter(
    (review) => review.supportsJusticeOrAccountability,
  );
  const reviewedIds = new Set(contentReviews.map((review) => review.eventId));
  const requiredIds = [
    ...new Set(
      data.events
        .filter(
          (event) => event.personId === personId && event.sourceIds.length > 0,
        )
        .map((event) => event.id),
    ),
  ];
  const contentKnown =
    justiceReviews.length > 0 ||
    (requiredIds.length > 0 && requiredIds.every((id) => reviewedIds.has(id)));
  const contentPoints = contentKnown
    ? justiceReviews.length
      ? liangIndexRule.justiceBonus
      : 0
    : null;
  const speedPoints =
    speedBand === "early" || speedBand === "middle" || speedBand === "late"
      ? liangIndexRule.speedPoints[speedBand]
      : !responded
        ? liangIndexRule.noRecordedResponse
        : null;
  const comparison = inputs.comparison;
  const comparisonMatches = comparison
    ? comparison.responses.filter(({ response, timing }) => {
        if (
          response.occurredAt &&
          Date.parse(response.occurredAt) > Date.parse(rules.cutoff)
        )
          return false;
        const windowDate = timing.date ?? response.documentedBy ?? null;
        return (
          windowDate !== null &&
          windowDate >= comparison.incident.date &&
          windowDate <= localDate(rules.cutoff, comparison.incident.timeZone) &&
          response.windowVerified
        );
      })
    : [];
  const comparisonApplies =
    speedPoints !== null &&
    (!responded || speedBand === "middle" || speedBand === "late") &&
    comparisonMatches.length > 0;
  const deduction = comparisonApplies ? liangIndexRule.comparisonDeduction : 0;
  const comparisonReview = latestSearch(
    personId,
    data.indexEvidence?.comparisonReviews ?? [],
  );
  const comparisonPending =
    comparisonMatches.length === 0 &&
    (!comparisonReview || comparisonReview.outcome === "research-incomplete");
  const dimensions = {
    speed: {
      band: speedBand,
      points: speedPoints,
      eventId: earliest?.id ?? null,
    },
    content: {
      reviewed: contentKnown,
      supportsJusticeOrAccountability: justiceReviews.length > 0,
      points: responded ? contentPoints : 0,
      eventIds: [...new Set(contentReviews.map((review) => review.eventId))],
      sourceIds: [
        ...new Set(contentReviews.flatMap((review) => review.sourceIds)),
      ],
    },
    comparison: {
      deduction,
      responseIds: [
        ...new Set(comparisonMatches.map(({ response }) => response.id)),
      ],
      established: comparisonMatches.length > 0,
      pending: comparisonPending,
      note: comparisonApplies
        ? !responded
          ? `Milwaukee response verified; no Liang response recorded as of ${rules.cutoff}. This provisional score describes the documented record, not proof that the politician never spoke or a finding about intent.`
          : "A verified personal Milwaukee response was recorded from December 11 through the stated cutoff, while Liang's response is yellow or red. Only blue is exempt. This is a documented-record comparison, not a finding about intent."
        : "No deduction applies. Missing or imprecise comparison evidence is not proof of silence.",
    },
  };
  if (!responded && comparisonMatches.length === 0)
    return {
      status: "no-record" as const,
      score: null,
      provisional: false,
      ruleId: rules.id,
      dimensions: {
        ...dimensions,
        speed: { ...dimensions.speed, points: null },
        content: { ...dimensions.content, points: null },
      },
      reason: `No response recorded for either case as of ${rules.cutoff} in the verified checkpoint evidence. Comparison evidence may be unverified or incomplete; this is not a claim about all public activity.`,
    };
  const bonus = responded ? (contentPoints ?? 0) : 0;
  if (speedPoints === null)
    return {
      status: "insufficient" as const,
      score: null,
      provisional: false,
      ruleId: rules.id,
      dimensions,
      reason:
        "The Liang response date is not established; an undated response is not classified as slow or absent.",
    };
  return {
    status: "scored" as const,
    score: Math.min(5, Math.max(1, speedPoints + bonus - deduction)),
    provisional:
      !responded ||
      !contentKnown ||
      (earliest?.dateBasis === "source-date" && !earliest.occurredAt) ||
      ((speedBand === "middle" || speedBand === "late") && comparisonPending),
    ruleId: rules.id,
    dimensions,
  };
}
