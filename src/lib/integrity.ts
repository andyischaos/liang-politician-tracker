import type { Dataset } from "./schema";
import { regions } from "./regions";
import { comparisonTiming } from "./liang-index";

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
  const corrections = data.meta.responseCorrections ?? [];
  unique("response correction", corrections);
  const withdrawnEvents = corrections.map((correction) => correction.event);
  const withdrawnIds = unique("withdrawn event", withdrawnEvents);
  const retainedEvents = [...data.events, ...withdrawnEvents];
  for (const correction of corrections) {
    if (events.has(correction.event.id))
      errors.push(`${correction.id}: withdrawn response is still active`);
    const batch = data.meta.researchBatches?.find(
      (batch) => batch.id === correction.id,
    );
    if (
      !batch ||
      batch.researchedOn !== correction.correctedOn ||
      !batch.responsePersonIds?.includes(correction.event.personId)
    )
      errors.push(`${correction.id}: correction needs a matching review batch`);
    if (correction.correctedOn < correction.event.review.checkedOn)
      errors.push(`${correction.id}: correction predates the retained entry`);
    for (const id of correction.supersededReviewIds) {
      const review = data.reviews.find((review) => review.id === id);
      if (
        !review ||
        review.personId !== correction.event.personId ||
        review.outcome !== "response-found" ||
        review.checkedOn > correction.correctedOn
      )
        errors.push(
          `${correction.id}: invalid superseded response review ${id}`,
        );
    }
  }
  unique("review", data.reviews);
  function refs(owner: string, ids: string[]) {
    for (const id of ids)
      if (!sources.has(id)) errors.push(`${owner}: unknown source ${id}`);
  }
  function notFuture(
    owner: string,
    date: string,
    cutoff = data.meta.researchAsOf,
  ) {
    if (date > cutoff)
      errors.push(`${owner}: date exceeds the explicit research cutoff`);
  }
  const indexSourceIds = new Set<string>();
  const index = data.indexEvidence;
  if (index) {
    unique(
      "published Index response reference",
      index.publishedResponseRefs ?? [],
    );
    const publishedRefs = new Map(
      (index.publishedResponseRefs ?? []).map((record) => [
        `community-${record.id}`,
        record,
      ]),
    );
    const publishedSources = new Set(
      (index.publishedResponseRefs ?? []).map(
        (record) => `response-${record.id}`,
      ),
    );
    for (const record of publishedRefs.values()) {
      if (!people.has(record.personId))
        errors.push(`${record.id}: unknown published Index politician`);
      notFuture(record.id, record.admittedOn, index.checkedOn);
    }
    const indexRefs = (owner: string, ids: string[]) => {
      refs(
        owner,
        ids.filter((id) => !publishedSources.has(id)),
      );
      for (const id of ids) indexSourceIds.add(id);
    };
    if (index.rules && index.checkedOn > index.rules.cutoff.slice(0, 10))
      errors.push(
        "Liang's Index: evidence check date exceeds its fixed cutoff",
      );
    const cohortIds = new Set<string>();
    for (const member of index.cohort ?? []) {
      if (cohortIds.has(member.personId))
        errors.push(`${member.personId}: duplicate Index cohort member`);
      cohortIds.add(member.personId);
      const person = data.people.find(
        (person) => person.id === member.personId,
      );
      if (!person)
        errors.push(`${member.personId}: unknown Index cohort politician`);
      else if (
        !member.sourceIds.some((id) =>
          person.offices.some(
            (office) =>
              (office.status === "current" || office.status === "former") &&
              office.sourceIds.includes(id),
          ),
        )
      )
        errors.push(
          `${member.personId}: Index cohort needs current or former-office evidence`,
        );
      indexRefs(member.personId, member.sourceIds);
    }
    unique("comparison review", index.comparisonReviews ?? []);
    for (const review of index.comparisonReviews ?? []) {
      if (!people.has(review.personId))
        errors.push(`${review.id}: unknown comparison review politician`);
      indexRefs(review.id, review.sourceIds ?? []);
      notFuture(review.id, review.checkedOn, index.checkedOn);
      if (
        review.searchedFrom !== "2026-12-11" ||
        review.searchedThrough < review.searchedFrom ||
        review.searchedThrough > review.checkedOn
      )
        errors.push(`${review.id}: invalid separate Milwaukee search window`);
      if (
        review.outcome === "response-found" &&
        !index.comparison?.responses.some(
          (response) => response.personId === review.personId,
        )
      )
        errors.push(
          `${review.id}: comparison response review needs separate evidence`,
        );
    }
    const reviewedEvents = new Set<string>();
    for (const review of index.contentReviews) {
      if (reviewedEvents.has(review.eventId))
        errors.push(`${review.eventId}: duplicate Index content review`);
      reviewedEvents.add(review.eventId);
      const event = data.events.find((event) => event.id === review.eventId);
      const published = publishedRefs.get(review.eventId);
      if (!event && !published)
        errors.push(
          `${review.eventId}: Index content needs an active Liang entry`,
        );
      else if (event) {
        if (!review.sourceIds.every((id) => event.sourceIds.includes(id)))
          errors.push(
            `${review.eventId}: Index content source is not linked to that response`,
          );
        if (event.date && review.review.checkedOn < event.date)
          errors.push(
            `${review.eventId}: Index content checked before the response`,
          );
      }
      if (published) {
        if (
          !review.sourceIds.every((id) => id === `response-${published.id}`) ||
          review.review.checkedOn < published.admittedOn
        )
          errors.push(
            `${review.eventId}: invalid published Index source reference`,
          );
        if (
          event &&
          (event.personId !== published.personId ||
            event.sourceIds.some(
              (id) =>
                data.sources.find((source) => source.id === id)?.url !==
                published.sourceUrl,
            ))
        )
          errors.push(
            `${review.eventId}: published Index reference does not match the active admission`,
          );
      }
      indexRefs(review.eventId, review.sourceIds);
      notFuture(review.eventId, review.review.checkedOn, index.checkedOn);
    }
    if (index.comparison) {
      const { incident, responses } = index.comparison;
      indexRefs(incident.id, incident.sourceIds);
      notFuture(incident.id, incident.date, index.checkedOn);
      unique("comparison response", responses);
      for (const response of responses) {
        if (events.has(response.id) || withdrawnIds.has(response.id))
          errors.push(
            `${response.id}: comparison evidence is mixed with Liang history`,
          );
        if (!people.has(response.personId))
          errors.push(`${response.id}: unknown comparison politician`);
        indexRefs(response.id, response.sourceIds);
        if (
          response.evidence === "primary" &&
          !response.sourceIds.some(
            (id) =>
              data.sources.find((source) => source.id === id)?.type ===
              "official",
          )
        )
          errors.push(
            `${response.id}: primary comparison evidence needs an official source`,
          );
        notFuture(response.id, response.review.checkedOn, index.checkedOn);
        const timing = comparisonTiming(response, incident);
        if (response.documentedBy) {
          notFuture(response.id, response.documentedBy, index.checkedOn);
          if (response.documentedBy < incident.date)
            errors.push(
              `${response.id}: comparison bound predates the incident`,
            );
          if (response.review.checkedOn < response.documentedBy)
            errors.push(
              `${response.id}: comparison checked before its source bound`,
            );
        }
        if (timing.date) {
          notFuture(response.id, timing.date, index.checkedOn);
          if (timing.date < incident.date)
            errors.push(
              `${response.id}: comparison response predates the incident`,
            );
          if (response.review.checkedOn < timing.date)
            errors.push(
              `${response.id}: comparison checked before the response`,
            );
          if (
            response.dateBasis === "incident-local" &&
            timing.date !== response.date
          )
            errors.push(
              `${response.id}: comparison instant does not match its local date`,
            );
        }
      }
    }
  }
  const biographySourceCutoffs = new Map<string, string>();
  unique("biography batch", data.meta.biographyBatches ?? []);
  for (const batch of data.meta.biographyBatches ?? []) {
    refs(batch.id, batch.sourceIds);
    if (batch.checkedOn > batch.cutoff.slice(0, 10))
      errors.push(`${batch.id}: biography check exceeds its cutoff`);
    for (const id of [...batch.profileIds, ...batch.updatedMarkerIds])
      if (!people.has(id))
        errors.push(`${batch.id}: unknown biography profile ${id}`);
    for (const id of batch.sourceIds)
      biographySourceCutoffs.set(
        id,
        [
          biographySourceCutoffs.get(id) ?? data.meta.researchAsOf,
          batch.checkedOn,
        ]
          .sort()
          .at(-1)!,
      );
  }
  const responseSourceCutoffs = new Map<string, string>();
  const responseEventCutoffs = new Map<string, string>();
  const responseReviewCutoffs = new Map<string, string>();
  const responseProfileCutoffs = new Map<string, string>();
  function extendCutoff(
    cutoffs: Map<string, string>,
    id: string,
    date: string,
  ) {
    cutoffs.set(
      id,
      [cutoffs.get(id) ?? data.meta.researchAsOf, date].sort().at(-1)!,
    );
  }
  unique("research batch", data.meta.researchBatches ?? []);
  for (const batch of data.meta.researchBatches ?? []) {
    if (batch.responsePersonIds) {
      if (!batch.cutoff || batch.researchedOn > batch.cutoff.slice(0, 10))
        errors.push(
          `${batch.id}: response checks need a matching explicit cutoff`,
        );
      const scope = new Set(batch.responsePersonIds);
      if (scope.size !== batch.responsePersonIds.length)
        errors.push(`${batch.id}: duplicate response-scope profile`);
      for (const id of scope)
        if (!people.has(id))
          errors.push(`${batch.id}: unknown response-scope profile ${id}`);
      for (const id of [
        ...batch.profileIds,
        ...(batch.updatedProfileIds ?? []),
      ]) {
        if (!scope.has(id))
          errors.push(
            `${batch.id}: office profile outside its checked scope ${id}`,
          );
        else extendCutoff(responseProfileCutoffs, id, batch.researchedOn);
      }
      for (const id of [...batch.eventIds, ...batch.upgradedEventIds]) {
        const event = retainedEvents.find((event) => event.id === id);
        if (!event || !scope.has(event.personId))
          errors.push(
            `${batch.id}: response entry outside its checked scope ${id}`,
          );
        else extendCutoff(responseEventCutoffs, id, batch.researchedOn);
      }
      for (const id of batch.reviewIds ?? []) {
        const review = data.reviews.find((review) => review.id === id);
        if (!review || !scope.has(review.personId))
          errors.push(
            `${batch.id}: response review outside its checked scope ${id}`,
          );
        else {
          extendCutoff(responseReviewCutoffs, id, batch.researchedOn);
          if (
            batch.cutoff &&
            review.checkedAt &&
            Date.parse(review.checkedAt) > Date.parse(batch.cutoff)
          )
            errors.push(`${batch.id}: review time exceeds its response cutoff`);
        }
      }
      for (const id of scope)
        if (
          !(batch.reviewIds ?? []).some((reviewId) =>
            data.reviews.some(
              (review) => review.id === reviewId && review.personId === id,
            ),
          )
        )
          errors.push(
            `${batch.id}: checked response profile needs a review ${id}`,
          );
      for (const id of batch.sourceIds)
        extendCutoff(responseSourceCutoffs, id, batch.researchedOn);
    } else notFuture(batch.id, batch.researchedOn);
    refs(batch.id, batch.sourceIds);
    for (const id of batch.profileIds)
      if (!people.has(id))
        errors.push(`${batch.id}: unknown integrated profile ${id}`);
    for (const id of batch.updatedProfileIds ?? [])
      if (!people.has(id))
        errors.push(`${batch.id}: unknown updated profile ${id}`);
    for (const id of batch.reviewIds ?? [])
      if (!data.reviews.some((review) => review.id === id))
        errors.push(`${batch.id}: unknown review ${id}`);
    for (const id of [...batch.eventIds, ...batch.upgradedEventIds])
      if (!events.has(id) && !withdrawnIds.has(id))
        errors.push(`${batch.id}: unknown integrated event ${id}`);
  }
  const sharedStatements = new Map(
    (data.meta.sharedStatements ?? []).map((statement) => [
      statement.id,
      statement,
    ]),
  );
  unique("shared statement", data.meta.sharedStatements ?? []);
  for (const statement of sharedStatements.values()) {
    refs(statement.id, [statement.sourceId]);
    if (
      new Set(statement.signerPersonIds).size !==
      statement.signerPersonIds.length
    )
      errors.push(`${statement.id}: duplicate signer`);
    for (const id of statement.signerPersonIds) {
      if (!people.has(id)) errors.push(`${statement.id}: unknown signer ${id}`);
      if (
        retainedEvents.filter(
          (event) =>
            event.personId === id && event.sharedStatementId === statement.id,
        ).length !== 1
      )
        errors.push(
          `${statement.id}: expected one participation entry for ${id}`,
        );
    }
  }
  const sharedEvidence = new Map(
    (data.meta.sharedEvidence ?? []).map((record) => [record.id, record]),
  );
  unique("shared evidence", data.meta.sharedEvidence ?? []);
  for (const record of sharedEvidence.values()) {
    refs(record.id, [record.sourceId]);
    if (new Set(record.personIds).size !== record.personIds.length)
      errors.push(`${record.id}: duplicate participant`);
    for (const id of record.personIds) {
      if (!people.has(id))
        errors.push(`${record.id}: unknown participant ${id}`);
      if (
        retainedEvents.filter(
          (event) =>
            event.personId === id && event.sharedEvidenceId === record.id,
        ).length !== 1
      )
        errors.push(`${record.id}: expected one participation entry for ${id}`);
    }
  }
  for (const hold of data.meta.researchHolds ?? []) {
    refs(hold.id, hold.sourceIds);
    if (people.has(hold.id))
      errors.push(`${hold.id}: held candidate must not be an active profile`);
    for (const eventId of hold.eventIds)
      if (events.has(eventId))
        errors.push(`${hold.id}: held candidate has an active response entry`);
  }
  unique(
    "research hold resolution",
    (data.meta.researchHoldResolutions ?? []).map((record) => record.hold),
  );
  for (const resolution of data.meta.researchHoldResolutions ?? []) {
    const { hold } = resolution;
    refs(hold.id, [...hold.sourceIds, ...resolution.sourceIds]);
    notFuture(
      hold.id,
      resolution.resolvedOn,
      responseProfileCutoffs.get(hold.id),
    );
    const person = data.people.find((person) => person.id === hold.id);
    if (
      !person ||
      data.meta.researchHolds?.some((record) => record.id === hold.id) ||
      !resolution.sourceIds.some((id) =>
        person.offices.some((office) => office.sourceIds.includes(id)),
      )
    )
      errors.push(`${hold.id}: resolved hold needs a supported active profile`);
    for (const eventId of hold.eventIds)
      if (
        !data.events.some(
          (event) => event.id === eventId && event.personId === hold.id,
        )
      )
        errors.push(`${hold.id}: resolved hold needs its own active response`);
  }
  for (const source of data.sources) {
    notFuture(
      source.id,
      source.accessedOn,
      [
        biographySourceCutoffs.get(source.id) ?? data.meta.researchAsOf,
        responseSourceCutoffs.get(source.id) ?? data.meta.researchAsOf,
        indexSourceIds.has(source.id) && index
          ? index.checkedOn
          : data.meta.researchAsOf,
      ]
        .sort()
        .at(-1),
    );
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
      notFuture(person.id, office.asOf, responseProfileCutoffs.get(person.id));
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
  for (const event of retainedEvents) {
    if (!people.has(event.personId))
      errors.push(`${event.id}: unknown politician ${event.personId}`);
    refs(event.id, event.sourceIds);
    if (event.date)
      notFuture(event.id, event.date, responseEventCutoffs.get(event.id));
    notFuture(
      event.id,
      event.review.checkedOn,
      responseEventCutoffs.get(event.id),
    );
    if (event.date && event.date < data.meta.incidentDate)
      errors.push(`${event.id}: response predates the incident`);
    if (event.date && event.review.checkedOn < event.date)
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
    if (event.sharedStatementId) {
      const statement = sharedStatements.get(event.sharedStatementId);
      if (
        !statement ||
        !statement.signerPersonIds.includes(event.personId) ||
        !event.sourceIds.includes(statement.sourceId)
      )
        errors.push(`${event.id}: invalid shared-statement attribution`);
    }
    if (event.sharedEvidenceId) {
      const record = sharedEvidence.get(event.sharedEvidenceId);
      const statement = event.sharedStatementId
        ? sharedStatements.get(event.sharedStatementId)
        : undefined;
      if (
        !record ||
        !record.personIds.includes(event.personId) ||
        !event.sourceIds.includes(record.sourceId) ||
        event.date !== record.date ||
        (event.sharedStatementId &&
          (record.kind !== "occurrence" || statement?.date !== record.date))
      )
        errors.push(`${event.id}: invalid shared-evidence attribution`);
    }
  }
  for (const review of data.reviews) {
    refs(review.id, review.sourceIds ?? []);
    if (!people.has(review.personId))
      errors.push(`${review.id}: unknown politician`);
    notFuture(
      review.id,
      review.checkedOn,
      responseReviewCutoffs.get(review.id),
    );
    if (
      review.searchedFrom < data.meta.incidentDate ||
      review.searchedFrom > review.searchedThrough ||
      review.searchedThrough > review.checkedOn
    )
      errors.push(`${review.id}: invalid search window`);
    if (
      review.outcome === "response-found" &&
      !data.events.some((event) => event.personId === review.personId) &&
      !corrections.some(
        (correction) =>
          correction.event.personId === review.personId &&
          correction.supersededReviewIds.includes(review.id),
      ) &&
      !data.indexEvidence?.publishedResponseRefs?.some(
        (record) =>
          record.personId === review.personId &&
          record.admittedOn <= review.checkedOn &&
          review.checkedUrls.includes(record.sourceUrl),
      )
    ) {
      errors.push(
        `${review.id}: a found response needs a published evidence record`,
      );
    }
    if (review.xAudit) {
      if (review.outcome !== "research-incomplete")
        errors.push(
          `${review.id}: partial X access must not imply a completed response search`,
        );
      for (const account of review.xAudit.accounts) {
        if (
          !review.checkedUrls.includes(account.url) ||
          !review.queries.includes(account.query)
        )
          errors.push(
            `${review.id}: missing actual account URL or indexed query`,
          );
      }
    }
  }
  if (data.meta.xAudit) {
    const audit = data.meta.xAudit;
    const reviewed = data.reviews.filter((review) =>
      audit.reviewIds.includes(review.id),
    );
    const scope = new Set(audit.personIds);
    const auditPeople = new Set(reviewed.map((review) => review.personId));
    if (
      scope.size !== audit.personIds.length ||
      auditPeople.size !== scope.size ||
      reviewed.length !== scope.size ||
      [...scope].some((id) => !people.has(id) || !auditPeople.has(id))
    )
      errors.push(
        `${audit.batchId}: audit must retain exactly its recorded source-history scope`,
      );
    if (
      reviewed.length !== audit.reviewIds.length ||
      reviewed.some((review) => !review.xAudit)
    )
      errors.push(`${audit.batchId}: missing finite-roster audit logs`);
    const accounts = reviewed.flatMap(
      (review) => review.xAudit?.accounts ?? [],
    );
    if (
      accounts.length !== audit.accounts ||
      accounts.length !== audit.indexedQueries ||
      accounts.filter(
        (account) => account.indexOutcome === "no indexed results returned",
      ).length !== audit.emptyIndexedQueries
    )
      errors.push(
        `${audit.batchId}: account/query coverage counts do not match actual logs`,
      );
    const count = (outcome: string) =>
      reviewed.filter((review) => review.xAudit?.outcome === outcome).length;
    if (
      count("accessible-posts") !== audit.accessiblePeople ||
      count("timeline-blocked") !== audit.blockedPeople ||
      count("no-authenticated-account-located") !== audit.noAccountPeople
    )
      errors.push(
        `${audit.batchId}: access outcome counts do not match actual logs`,
      );
  }
  return errors;
}
