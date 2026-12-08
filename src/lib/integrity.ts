import type { Dataset } from "./schema";
import { regions } from "./regions";

export function integrityErrors(data: Dataset): string[] {
  const errors: string[] = [];
  function unique(label: string, records: { id: string }[]) {
    const seen = new Set<string>();
    for (const record of records) {
      if (seen.has(record.id))
        errors.push(`Duplicate ${label} ID: ${record.id}`);
      seen.add(record.id);
    }
    return seen;
  }
  const people = unique("person", data.people);
  const sources = unique("source", data.sources);
  const events = unique("event", data.events);
  unique("review", data.reviews);
  function refs(owner: string, ids: string[]) {
    for (const id of ids)
      if (!sources.has(id)) errors.push(`${owner}: unknown source ${id}`);
  }
  function notFuture(owner: string, date: string) {
    if (date > data.meta.researchAsOf)
      errors.push(`${owner}: date exceeds the explicit research cutoff`);
  }
  unique("research batch", data.meta.researchBatches ?? []);
  for (const batch of data.meta.researchBatches ?? []) {
    notFuture(batch.id, batch.researchedOn);
    refs(batch.id, batch.sourceIds);
    for (const id of batch.profileIds)
      if (!people.has(id))
        errors.push(`${batch.id}: unknown integrated profile ${id}`);
    for (const id of [...batch.eventIds, ...batch.upgradedEventIds])
      if (!events.has(id))
        errors.push(`${batch.id}: unknown integrated event ${id}`);
  }
  for (const source of data.sources) {
    notFuture(source.id, source.accessedOn);
    if (source.publishedOn && source.publishedOn > source.accessedOn)
      errors.push(`${source.id}: source read before publication`);
  }
  for (const person of data.people) {
    refs(person.id, person.identity.sourceIds);
    if (
      person.identity.category !== "unverified" &&
      !person.identity.sourceIds.length
    ) {
      errors.push(`${person.id}: documented ancestry needs an explicit source`);
    }
    for (const office of person.offices) {
      refs(person.id, office.sourceIds);
      if (!(office.region in regions))
        errors.push(`${person.id}: unknown office region ${office.region}`);
      notFuture(person.id, office.asOf);
      if (office.start && office.end && office.end < office.start)
        errors.push(`${person.id}: office ends before it starts`);
      if (
        (office.status === "candidate" || office.status === "past-candidate") &&
        !office.campaignYear
      ) {
        errors.push(`${person.id}: a campaign needs a dated election year`);
      }
      if (
        office.status === "current" &&
        office.end &&
        office.end <= office.asOf
      ) {
        errors.push(
          `${person.id}: current office has already ended as of its check`,
        );
      }
    }
  }
  for (const event of data.events) {
    if (!people.has(event.personId))
      errors.push(`${event.id}: unknown politician ${event.personId}`);
    refs(event.id, event.sourceIds);
    notFuture(event.id, event.date);
    notFuture(event.id, event.review.checkedOn);
    if (event.date < data.meta.incidentDate)
      errors.push(`${event.id}: response predates the incident`);
    if (event.review.checkedOn < event.date)
      errors.push(`${event.id}: checked before the event`);
    if (
      event.evidence === "primary" &&
      !event.sourceIds.some(
        (id) =>
          data.sources.find((source) => source.id === id)?.type === "official",
      )
    ) {
      errors.push(`${event.id}: primary evidence needs an official source`);
    }
  }
  for (const review of data.reviews) {
    if (!people.has(review.personId))
      errors.push(`${review.id}: unknown politician`);
    notFuture(review.id, review.checkedOn);
    if (
      review.searchedFrom < data.meta.incidentDate ||
      review.searchedFrom > review.searchedThrough ||
      review.searchedThrough > review.checkedOn
    )
      errors.push(`${review.id}: invalid search window`);
    if (
      review.outcome === "response-found" &&
      !data.events.some((event) => event.personId === review.personId)
    ) {
      errors.push(
        `${review.id}: a found response needs a published evidence record`,
      );
    }
  }
  return errors;
}
