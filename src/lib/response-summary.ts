import { responseActions } from "../../shared/response-actions";
import type { ResponseAction } from "../../shared/response-actions";
import type { Dataset, Person, ResponseEvent } from "./schema";

const newYork = "America/New_York";
const dateInNewYork = new Intl.DateTimeFormat("en-CA", {
  timeZone: newYork,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
export function responseCalendarDate(event: ResponseEvent): string {
  if (!event.occurredAt) return event.date;
  const parts = dateInNewYork.formatToParts(new Date(event.occurredAt));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((value) => value.type === type)!.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}
export type TimingBand = "early" | "middle" | "late" | "none";
export function responseTimingBand(date: string | null): TimingBand {
  if (!date) return "none";
  if (date <= "2026-12-04") return "early";
  return date <= "2026-12-06" ? "middle" : "late";
}
export const timingBandLabels: Record<TimingBand, string> = {
  early: "By Dec 4",
  middle: "Dec 5–6",
  late: "Dec 7 or later",
  none: "No response recorded",
};
export function earliestDocumentedResponse(
  personId: string,
  events: ResponseEvent[],
) {
  return events
    .filter(
      (event) => event.personId === personId && event.sourceIds.length > 0,
    )
    .sort(
      (a, b) =>
        responseCalendarDate(a).localeCompare(responseCalendarDate(b)) ||
        (a.occurredAt && b.occurredAt
          ? Date.parse(a.occurredAt) - Date.parse(b.occurredAt)
          : 0) ||
        a.id.localeCompare(b.id),
    )[0];
}
export function responseActionSummary(
  personId: string,
  events: ResponseEvent[],
) {
  const personEvents = events.filter(
    (event) => event.personId === personId && event.sourceIds.length > 0,
  );
  return responseActions.flatMap((action) => {
    const matches = personEvents.filter((event) =>
      event.actions?.includes(action.id),
    );
    if (!matches.length) return [];
    return [
      {
        id: action.id as ResponseAction,
        label: action.shortLabel,
        commitmentOnly: matches.every((event) => event.kind === "commitment"),
      },
    ];
  });
}
export function compactIdentityLabel(person: Person): string {
  if (
    person.identity.category === "asian" ||
    person.identity.category === "asian-nhpi"
  )
    return "Asian";
  if (person.identity.category === "non-asian") return "not-Asian";
  return person.identity.category === "nhpi"
    ? "NH/PI · Asian status unverified"
    : "Identity unverified";
}
export function responseTiming(
  event: ResponseEvent,
  referenceDate: string | null,
) {
  const date = responseCalendarDate(event);
  const dateText = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
  const timeText = event.occurredAt
    ? new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        minute: "2-digit",
        timeZone: newYork,
        timeZoneName: "short",
      }).format(new Date(event.occurredAt))
    : null;
  const calendarDays = referenceDate
    ? Math.round(
        (Date.parse(`${date}T12:00:00Z`) -
          Date.parse(`${referenceDate}T12:00:00Z`)) /
          86_400_000,
      )
    : null;
  return {
    date,
    dateText,
    timeText,
    calendarDays,
    band: responseTimingBand(date),
    precision: timeText
      ? "New York time"
      : event.dateBasis === "new-york"
        ? "Date only · time not recorded"
        : "Source date · time / timezone unverified",
    elapsedLabel:
      calendarDays === null
        ? "Reference date not set"
        : calendarDays === 0
          ? "Same day as Dec 4"
          : calendarDays < 0
            ? `${Math.abs(calendarDays)} ${calendarDays === -1 ? "day" : "days"} before Dec 4`
            : `${calendarDays} ${calendarDays === 1 ? "day" : "days"} after Dec 4`,
  };
}
export function responseCardStatus(
  personId: string,
  data: Pick<Dataset, "events" | "reviews">,
) {
  const earliest = earliestDocumentedResponse(personId, data.events);
  if (earliest)
    return {
      responded: true as const,
      label: "Responded",
      note: "Earliest documented here",
      earliest,
    };
  const latest = data.reviews
    .filter((review) => review.personId === personId)
    .sort((a, b) => b.checkedOn.localeCompare(a.checkedOn))[0];
  const searched = latest?.outcome === "no-response-found" ? latest : undefined;
  return {
    responded: false as const,
    label: "No response recorded",
    note: searched
      ? `No public response found as of ${searched.checkedOn} in the reviewed scope`
      : "Not yet researched · not proof of silence",
    earliest: undefined,
  };
}
