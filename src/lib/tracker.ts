import type { Dataset, Person, ResponseEvent, SearchReview } from "./schema";

export type ResponseStatus =
  "documented" | "no-response-found" | "not-researched" | "research-incomplete";
export type Filters = {
  query: string;
  region: string;
  level: string;
  officeStatus: string;
  identity: string;
  response: string;
};
export const emptyFilters: Filters = {
  query: "",
  region: "",
  level: "",
  officeStatus: "",
  identity: "",
  response: "",
};
export function hasAsianTag(person: Pick<Person, "showAsianTag">) {
  return person.showAsianTag === true;
}
export const identityLabels: Record<Person["identity"]["category"], string> = {
  asian: "Asian descent",
  nhpi: "Native Hawaiian / Pacific Islander",
  "asian-nhpi": "Asian & NH/PI descent",
  "non-asian": "Non-Asian descent",
  unverified: "Descent not yet verified",
};
export const officeLabels = {
  current: "In office",
  former: "Former office",
  candidate: "Campaigning",
  "past-candidate": "Past campaign",
  elected: "Elected, not yet seated",
  unverified: "Office needs update",
} as const;
export const statusLabels: Record<ResponseStatus, string> = {
  documented: "Documented response",
  "no-response-found": "No public response found",
  "not-researched": "Not yet researched",
  "research-incomplete": "Research incomplete",
};
export function eventsFor(personId: string, events: ResponseEvent[]) {
  return events
    .filter((event) => event.personId === personId)
    .sort(
      (a, b) =>
        (a.date ?? "9999").localeCompare(b.date ?? "9999") ||
        a.id.localeCompare(b.id),
    );
}
export function latestSearch(personId: string, reviews: SearchReview[]) {
  return reviews
    .filter((review) => review.personId === personId)
    .sort(
      (a, b) =>
        b.checkedOn.localeCompare(a.checkedOn) ||
        Date.parse(b.checkedAt ?? `${b.checkedOn}T00:00:00Z`) -
          Date.parse(a.checkedAt ?? `${a.checkedOn}T00:00:00Z`) ||
        b.id.localeCompare(a.id),
    )[0];
}
export function responseStatus(
  personId: string,
  data: Pick<Dataset, "events" | "reviews">,
): ResponseStatus {
  if (hasDocumentedResponse(personId, data)) return "documented";
  if (latestSearch(personId, data.reviews)?.outcome === "no-response-found")
    return "no-response-found";
  if (latestSearch(personId, data.reviews)?.outcome === "research-incomplete")
    return "research-incomplete";
  return "not-researched";
}
export function hasDocumentedResponse(
  personId: string,
  data: Pick<Dataset, "events">,
) {
  return data.events.some(
    (event) => event.personId === personId && event.sourceIds.length > 0,
  );
}
const normalize = (value: string) =>
  value
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
export function isInPublicDirectory(
  person: Person,
  data: Pick<Dataset, "events" | "indexEvidence">,
) {
  return (
    hasAsianTag(person) ||
    hasDocumentedResponse(person.id, data) ||
    (data.indexEvidence?.cohort ?? []).some(
      (member) => member.personId === person.id,
    )
  );
}
export function filterPeople(
  people: Person[],
  filters: Filters,
  data: Pick<Dataset, "events" | "reviews" | "indexEvidence">,
) {
  const query = normalize(filters.query.trim());
  return people
    .filter((person) => {
      if (!isInPublicDirectory(person, data)) return false;
      const text = normalize(
        [
          person.name,
          ...(person.aliases ?? []),
          person.identity.heritage,
          ...person.offices.map((office) => office.title),
        ].join(" "),
      );
      const officeMatch = person.offices.some(
        (office) =>
          (!filters.region || office.region === filters.region) &&
          (!filters.level || office.level === filters.level) &&
          (!filters.officeStatus ||
            office.status === filters.officeStatus ||
            (filters.officeStatus === "candidate" &&
              office.status === "past-candidate")),
      );
      const identityMatch =
        !filters.identity ||
        (filters.identity === "asian"
          ? hasAsianTag(person)
          : person.identity.category === filters.identity ||
            (filters.identity === "nhpi" &&
              person.identity.category === "asian-nhpi"));
      return (
        (!query || text.includes(query)) &&
        officeMatch &&
        identityMatch &&
        (!filters.response ||
          (filters.response === "unrecorded"
            ? !hasDocumentedResponse(person.id, data)
            : responseStatus(person.id, data) === filters.response))
      );
    })
    .sort((a, b) => {
      const newYork = (person: Person) =>
        person.offices.some((office) => office.region === "NY");
      return (
        Number(newYork(b)) - Number(newYork(a)) ||
        a.name.localeCompare(b.name, "en", { sensitivity: "base" }) ||
        a.id.localeCompare(b.id, "en")
      );
    });
}
export function summarize(data: Dataset) {
  const people = data.people.filter((person) =>
    isInPublicDirectory(person, data),
  );
  const publicIds = new Set(people.map((person) => person.id));
  return {
    people: people.length,
    documented: people.filter(
      (person) => responseStatus(person.id, data) === "documented",
    ).length,
    unresearched: people.filter(
      (person) => responseStatus(person.id, data) === "not-researched",
    ).length,
    researchIncomplete: people.filter(
      (person) => responseStatus(person.id, data) === "research-incomplete",
    ).length,
    regions: new Set(
      people
        .flatMap((person) => person.offices.map((office) => office.region))
        .filter((region) => region !== "US"),
    ).size,
    refreshed: people.filter((person) =>
      person.offices.some((office) => office.status === "current"),
    ).length,
    events: data.events.filter((event) => publicIds.has(event.personId)).length,
  };
}
export function statementCounts(
  data: Dataset,
  filters: Filters,
): Record<string, number> {
  const speakers = new Set(
    data.events
      .filter((event) => hasPublicRemarks(event) && event.sourceIds.length > 0)
      .map((event) => event.personId),
  );
  const counts: Record<string, number> = {};
  for (const person of filterPeople(
    data.people,
    { ...filters, region: "" },
    data,
  )) {
    if (!speakers.has(person.id)) continue;
    const represented = new Set(
      person.offices
        .filter(
          (office) =>
            (!filters.level || office.level === filters.level) &&
            (!filters.officeStatus ||
              office.status === filters.officeStatus ||
              (filters.officeStatus === "candidate" &&
                office.status === "past-candidate")),
        )
        .map((office) => office.region),
    );
    for (const region of represented)
      counts[region] = (counts[region] ?? 0) + 1;
  }
  return counts;
}
export function hasPublicRemarks(
  event: Pick<ResponseEvent, "kind" | "publicStatement">,
) {
  return event.publicStatement ?? event.kind === "statement";
}
export function statementColor(count: number, maximum: number): string {
  const ratio = maximum > 0 ? Math.min(1, Math.max(0, count / maximum)) : 0;
  const grey = [210, 210, 210];
  const yellow = [255, 219, 58];
  return `rgb(${grey.map((channel, index) => Math.round(channel + ratio * (yellow[index] - channel))).join(", ")})`;
}
export function contributionUrl(
  kind: "response" | "correction" | "politician",
  person?: Pick<Person, "id" | "name">,
) {
  const url = new URL(
    "https://github.com/andyischaos/liang-politician-tracker/issues/new",
  );
  url.searchParams.set("template", `${kind}.yml`);
  if (person) {
    url.searchParams.set("title", `[${kind}] ${person.name}`);
    url.searchParams.set("politician", `${person.name} (${person.id})`);
  }
  return url.href;
}
export function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
}
