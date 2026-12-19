import { describe, expect, it } from "vitest";
import { dataset } from "../src/lib/dataset";
import {
  earliestDocumentedResponse,
  responseCardStatus,
  responseTiming,
} from "../src/lib/response-summary";
import {
  statementCounts,
  summarize,
  emptyFilters,
  eventsFor,
  responseStatus,
  filterPeople,
  hasAsianTag,
} from "../src/lib/tracker";
import { integrityErrors } from "../src/lib/integrity";

describe("partial New York evidence checkpoint", () => {
  it("integrates stable identifiers without duplicating profiles, sources or the upgraded December 4 entries", () => {
    const batch = dataset.meta.researchBatches!.find(
      (batch) => batch.id === "ny-checkpoint-2026-12-07-1",
    )!;
    expect(batch.stage).toBe("partial-checkpoint");
    for (const id of batch.profileIds)
      expect(dataset.people.filter((person) => person.id === id)).toHaveLength(
        1,
      );
    for (const id of batch.sourceIds)
      expect(dataset.sources.filter((source) => source.id === id)).toHaveLength(
        1,
      );
    for (const id of [...batch.eventIds, ...batch.upgradedEventIds]) {
      const entries = dataset.events.filter((event) => event.id === id);
      expect(entries).toHaveLength(1);
      expect(entries[0].review.humanReviewed).toBe(false);
    }
    for (const id of batch.upgradedEventIds) {
      const event = dataset.events.find((event) => event.id === id)!;
      expect(event.evidence).toBe("primary");
      expect(
        event.sourceIds.filter(
          (sourceId) => sourceId === "brooklyn-da-statement-dec4-primary",
        ),
      ).toHaveLength(1);
      expect(event.sourceIds).toContain("ap-dec5");
    }
  });
  it("moves Menin's earliest documented response to the December 4 primary statement, without replacing attendance", () => {
    const first = earliestDocumentedResponse("julie-menin", dataset.events)!;
    expect(first.id).toBe("menin-dec4-primary-statement");
    expect(first.evidence).toBe("primary");
    expect(responseTiming(first, "2026-12-04").elapsedLabel).toBe(
      "Same day as Liang’s death",
    );
    expect(responseTiming(first, "2026-12-04").band).toBe("early");
    expect(
      dataset.events.some((event) => event.id === "menin-dec5-rally"),
    ).toBe(true);
  });
  it("does not backdate the inspected Chan edit or substitute future incumbents", () => {
    const event = earliestDocumentedResponse("stephen-t-chan", dataset.events)!;
    expect(event.date).toBe("2026-12-03");
    expect(event.dateNote).toContain("Do not backdate");
    expect(event.dateNote).toContain("November 26");
    expect(event.occurredAt).toBeUndefined();
    expect(event.actions).not.toContain("family-assistance");
    const person = dataset.people.find(
      (person) => person.id === "stephen-t-chan",
    )!;
    expect(person.identity.category).toBe("asian");
    expect(person.offices[0].title).toContain("District 17");
    expect(person.offices[0].status).toBe("current");
    expect(
      dataset.people.find((person) => person.id === "john-liu")!.offices[0]
        .title,
    ).toBe("New York State Senator · District 16");
    expect(
      dataset.people.find((person) => person.id === "john-liu")!.offices[0]
        .sourceIds,
    ).toContain("ny-senate-district16-current");
  });
  it("keeps a sent request and policy request separate from opened investigations, enacted policy or guilt", () => {
    const letter = dataset.events.find(
      (event) => event.id === "malliotakis-dec7-federal-letter",
    )!;
    expect(letter.kind).toBe("action");
    expect(letter.actions).toEqual(["accountability", "official-action"]);
    expect(letter.summary).toContain("not an opened investigation");
    expect(responseTiming(letter, "2026-12-04").elapsedLabel).toBe(
      "3 days after Dec 4",
    );
    const policy = dataset.events.find(
      (event) => event.id === "gonzalez-dec7-juvenile-law-request",
    )!;
    expect(policy.kind).toBe("statement");
    expect(policy.summary).toContain("not enacted legislation");
    expect(
      dataset.events.find((event) => event.id === "gonzalez-dec4-commitment")!
        .kind,
    ).toBe("commitment");
  });
  it("does not treat attendance or organizing as a spoken statement, and deduplicates each current speaker", () => {
    for (const id of ["john-liu", "william-colton"]) {
      const events = dataset.events.filter(
        (event) => event.personId === id && event.kind === "action",
      );
      expect(events.length).toBeGreaterThan(0);
      expect(
        events.every(
          (event) => event.kind === "action" && event.publicStatement === false,
        ),
      ).toBe(true);
      expect(
        statementCounts(
          { ...dataset, events },
          {
            ...emptyFilters,
            query: dataset.people.find((person) => person.id === id)!.name,
          },
        ).NY ?? 0,
      ).toBe(0);
    }
    const counts = statementCounts(dataset, emptyFilters);
    expect(counts.NY).toBe(78);
    expect(counts.CA).toBe(33);
    expect(Object.values(counts).reduce((sum, count) => sum + count, 0)).toBe(
      170,
    );
    const totals = summarize(dataset);
    expect(totals.people).toBe(225);
    expect(totals.documented).toBe(203);
    expect(totals.unresearched).toBe(0);
    expect(totals.researchIncomplete).toBe(22);
    expect(totals.events).toBe(401);
  });
});

describe("completed bounded New York evidence batch", () => {
  it("reconciles the older packet baseline idempotently and keeps unsupported election-status cases out", () => {
    const checkpoint = dataset.meta.researchBatches!.find(
      (batch) => batch.stage === "partial-checkpoint",
    )!;
    const final = dataset.meta.researchBatches!.find(
      (batch) => batch.id === "ny-final-2026-12-07",
    )!;
    expect(final.stage).toBe("completed-bounded-review");
    expect(final.cutoff).toBe("2026-12-08T03:16:47Z");
    expect(
      final.profileIds.filter((id) => !checkpoint.profileIds.includes(id)),
    ).toHaveLength(20);
    expect(
      final.eventIds.filter((id) => !checkpoint.eventIds.includes(id)),
    ).toHaveLength(25);
    for (const id of final.profileIds)
      expect(dataset.people.filter((person) => person.id === id)).toHaveLength(
        1,
      );
    for (const id of final.eventIds)
      expect(dataset.events.filter((event) => event.id === id)).toHaveLength(1);
    expect(final.heldProfileIds).toHaveLength(2);
    expect(final.heldEventIds).toHaveLength(2);
    for (const id of final.heldProfileIds!)
      expect(
        dataset.people.find((person) => person.id === id)!.offices[0].status,
      ).toBe("elected");
    for (const id of final.heldEventIds!)
      expect(dataset.events.filter((event) => event.id === id)).toHaveLength(1);
    expect(
      final.eventIds.every(
        (id) =>
          !dataset.events.find((event) => event.id === id)!.review
            .humanReviewed,
      ),
    ).toBe(true);
  });
  it("attributes eight signers to one shared pre-death document without creating eight separate publications", () => {
    const shared = dataset.meta.sharedStatements![0];
    const participants = dataset.events.filter(
      (event) => event.sharedStatementId === shared.id,
    );
    expect(participants).toHaveLength(8);
    expect(new Set(participants.map((event) => event.personId))).toEqual(
      new Set(shared.signerPersonIds),
    );
    for (const event of participants) {
      expect(event.date).toBe("2026-12-03");
      expect(event.dateBasis).toBe("source-date");
      expect(event.occurredAt).toBeUndefined();
      expect(event.sourceIds).toContain(shared.sourceId);
      expect(event.summary).toContain("one shared signed document");
      expect(event.actions).toEqual(["statement", "accountability"]);
    }
    expect(shared.note).toContain("December 4 distribution");
    expect(shared.note).toContain("recovery");
  });
  it("uses the actual James platform timestamp and New York date instead of the next UTC day", () => {
    const condolence = dataset.events.find(
      (event) => event.id === "james-dec4-bluesky-condolences",
    )!;
    expect(condolence.occurredAt).toBe("2026-12-05T01:29:29.585Z");
    const timing = responseTiming(condolence, dataset.meta.deathDate);
    expect(timing.date).toBe("2026-12-04");
    expect(timing.timeText).toBe("8:29 PM EST");
    expect(timing.band).toBe("early");
    expect(timing.calendarDays).toBe(0);
    expect(
      earliestDocumentedResponse("letitia-james", dataset.events)!.date,
    ).toBe("2026-12-02");
    expect(
      dataset.events.find(
        (event) => event.id === "james-dec7-bluesky-accountability",
      )!.actions,
    ).not.toContain("official-action");
  });
  it("preserves documented undated speech, and orders unknown dates after known dates without calculating a delay", () => {
    const status = responseCardStatus("antonio-reynoso", dataset);
    expect(status.responded).toBe(true);
    expect(status.dateUnknown).toBe(true);
    expect(status.earliest).toBeUndefined();
    expect(responseStatus("antonio-reynoso", dataset)).toBe("documented");
    const unknown = eventsFor("antonio-reynoso", dataset.events)[0];
    expect(unknown.date).toBeNull();
    expect(unknown.occurredAt).toBeUndefined();
    expect(responseTiming(unknown, dataset.meta.deathDate)).toMatchObject({
      date: null,
      dateText: "Date unknown",
      calendarDays: null,
      timeText: null,
      band: "unknown",
    });
    expect(
      dataset.events.find(
        (event) =>
          event.id === "wong-reported-enforcement-statement-date-unresolved",
      )!.date,
    ).toBe("2026-12-04");
    expect(responseCardStatus("phil-wong", dataset).earliest!.id).toBe(
      "wong-dec3-joint-statement",
    );
    expect(
      statementCounts(dataset, { ...emptyFilters, query: "Antonio Reynoso" })
        .NY,
    ).toBe(1);
  });
  it("records actual limited search attempts without turning them into negative-response findings", () => {
    const batch = dataset.meta.researchBatches!.find(
      (batch) => batch.id === "ny-final-2026-12-07",
    )!;
    const reviews = dataset.reviews.filter((review) =>
      batch.reviewIds!.includes(review.id),
    );
    expect(reviews).toHaveLength(35);
    const incomplete = reviews.filter(
      (review) => review.outcome === "research-incomplete",
    );
    expect(incomplete).toHaveLength(6);
    expect(
      dataset.reviews.some((review) => review.outcome === "no-response-found"),
    ).toBe(false);
    for (const review of incomplete) {
      expect(review.visits!.length).toBeGreaterThan(0);
      expect(review.accessGaps!.length).toBeGreaterThan(0);
      expect(review.queries.length).toBeGreaterThan(0);
      expect(review.checkedAt).toBe("2026-12-08T03:16:47Z");
      expect(review.humanReviewed).toBe(false);
      expect(responseStatus(review.personId, dataset)).not.toBe(
        "no-response-found",
      );
      if (!dataset.events.some((event) => event.personId === review.personId))
        expect(responseCardStatus(review.personId, dataset).note).toContain(
          "research incomplete",
        );
    }
  });

  describe("explicitly requested Gene Wu and Michelle Wu additions", () => {
    it("adds each sourced Asian current-office profile once without reusing the old registry as incumbency evidence", () => {
      const batch = dataset.meta.researchBatches!.find(
        (batch) => batch.id === "wu-profile-correction-2026-12-07",
      )!;
      const historical = {
        ...dataset,
        events: dataset.events.filter(
          (event) => event.review.checkedOn <= batch.researchedOn,
        ),
        reviews: dataset.reviews.filter(
          (review) => review.checkedOn <= batch.researchedOn,
        ),
      };
      expect(batch.eventIds).toEqual([]);
      for (const id of ["gene-wu", "michelle-wu"]) {
        const profiles = dataset.people.filter((person) => person.id === id);
        expect(profiles).toHaveLength(1);
        expect(profiles[0].identity.category).toBe("asian");
        expect(profiles[0].offices[0].status).toBe("current");
        expect(profiles[0].offices[0].sourceIds).not.toContain("aauc-2025");
        expect(profiles[0].offices[0].start).toBeUndefined();
        expect(
          historical.events.filter((event) => event.personId === id),
        ).toEqual([]);
        expect(responseStatus(id, historical)).toBe("research-incomplete");
        const review = dataset.reviews.find(
          (review) => review.personId === id,
        )!;
        expect(review.outcome).toBe("research-incomplete");
        expect(review.checkedAt).toBe("2026-12-08T04:12:11.919883Z");
        expect(review.humanReviewed).toBe(false);
        expect(
          review.visits!.some((visit) =>
            visit.url.startsWith("https://x.com/"),
          ),
        ).toBe(true);
        expect(review.notes).toContain("do not establish exhaustive");
      }
      expect(
        dataset.people.find((person) => person.id === "gene-wu")!.offices[0]
          .region,
      ).toBe("TX");
      expect(
        dataset.people.find((person) => person.id === "michelle-wu")!.offices[0]
          .region,
      ).toBe("MA");
      expect(
        dataset.sources.filter((source) => source.id === "aauc-2025"),
      ).toHaveLength(1);
      const mayorReview = dataset.reviews.find(
        (review) => review.personId === "michelle-wu",
      )!;
      expect(mayorReview.notes).toContain(
        "not a Mayor Wu response or a measure shown to have passed",
      );
      expect(mayorReview.accessGaps!.join(" ")).toContain("protected");
    });

    describe("first respondent biography checkpoint", () => {
      it("retains the two individual markers and sourced heritage in the current directory with later response batches", () => {
        const batch = dataset.meta.biographyBatches!.find(
          (batch) => batch.id === "respondent-biography-2026-12-08-1",
        )!;
        expect(batch.stage).toBe("partial-checkpoint");
        expect(batch.humanReviewed).toBe(false);
        for (const id of batch.profileIds)
          expect(
            dataset.people.filter((person) => person.id === id),
          ).toHaveLength(1);
        for (const id of batch.sourceIds)
          expect(
            dataset.sources.filter((source) => source.id === id),
          ).toHaveLength(1);
        const ung = dataset.people.find(
          (person) => person.id === "sandra-ung",
        )!;
        const liu = dataset.people.find((person) => person.id === "john-liu")!;
        expect(ung.identity).toMatchObject({
          category: "asian",
          heritage: "Chinese descent; Cambodian family migration background",
        });
        expect(ung.identity.sourceIds).toEqual([
          "heritage-sandra-ung-asiasociety-2024",
          "aauc-2025",
        ]);
        expect(liu.identity.heritage).toBe(
          "Asian American; Taiwanese heritage",
        );
        expect(liu.identity.sourceIds).toContain("aauc-2025");
        expect(hasAsianTag(ung)).toBe(true);
        expect(hasAsianTag(liu)).toBe(true);
        expect(
          filterPeople(
            dataset.people,
            { ...emptyFilters, identity: "asian" },
            dataset,
          ).map((person) => person.id),
        ).toEqual(expect.arrayContaining(batch.updatedMarkerIds));
        expect(dataset.events).toHaveLength(401);
        expect(summarize(dataset).people).toBe(225);
        expect(statementCounts(dataset, emptyFilters).NY).toBe(78);
      });
      it("records Chan's explicit self-identification without adding a release as a Liang response or particular ancestry", () => {
        const person = dataset.people.find(
          (person) => person.id === "stephen-t-chan",
        )!;
        expect(person.identity).toMatchObject({
          category: "asian",
          heritage:
            "Asian American; particular ancestry not established by this source",
        });
        expect(person.identity.sourceIds).toEqual([
          "heritage-steve-chan-inauguration-2025",
        ]);
        expect(hasAsianTag(person)).toBe(true);
        expect(responseStatus(person.id, dataset)).toBe("documented");
        expect(
          earliestDocumentedResponse(person.id, dataset.events)!.date,
        ).toBe("2026-12-03");
        expect(
          dataset.events.some((event) =>
            event.sourceIds.includes("heritage-steve-chan-inauguration-2025"),
          ),
        ).toBe(false);
      });
      it("dates the later biography checks separately without refreshing the older registry or response cutoff", () => {
        expect(integrityErrors(dataset)).toEqual([]);
        expect(dataset.meta.researchAsOf).toBe("2026-12-07");
        expect(
          dataset.sources.find((source) => source.id === "aauc-2025")!
            .accessedOn,
        ).toBe("2026-12-07");
        expect(
          dataset.sources.find(
            (source) => source.id === "heritage-steve-chan-inauguration-2025",
          )!,
        ).toMatchObject({
          publishedOn: "2025-01-25",
          accessedOn: "2026-12-08",
        });
        expect(
          integrityErrors({
            ...dataset,
            meta: { ...dataset.meta, biographyBatches: undefined },
          }),
        ).toContain(
          "heritage-steve-chan-inauguration-2025: date exceeds the explicit research cutoff",
        );
        expect(
          integrityErrors({
            ...dataset,
            events: [{ ...dataset.events[0], date: "2026-12-09" }],
          }),
        ).toContain(
          `${dataset.events[0].id}: date exceeds the explicit research cutoff`,
        );
      });
    });
  });
  it("does not promote incoming officeholders or ongoing visa help to completed incumbency or outcomes", () => {
    const incoming = dataset.people.find((person) => person.id === "larry-he")!;
    expect(hasAsianTag(incoming)).toBe(true);
    expect(incoming.offices[0]).toMatchObject({
      status: "elected",
      start: "2027-01-01",
    });
    expect(incoming.offices.some((office) => office.status === "current")).toBe(
      false,
    );
    const grace = dataset.people.find((person) => person.id === "grace-lee")!;
    expect(
      grace.offices.some(
        (office) =>
          office.status === "current" && office.title.includes("Assembly"),
      ),
    ).toBe(true);
    expect(
      grace.offices.some(
        (office) =>
          office.status === "elected" && office.start === "2027-01-01",
      ),
    ).toBe(true);
    const help = dataset.events.find(
      (event) => event.id === "larry-he-dec1-reported-visa-help",
    )!;
    expect(help.summary).toMatch(/ongoing/i);
    expect(help.date).toBe("2026-12-01");
    expect(help.occurredAt).toBeUndefined();
    expect(help.actions).toEqual(["family-assistance"]);
  });
});

describe("final bounded respondent biography review", () => {
  it("retains sourced mixed heritage and existing responses independently of optional markers", () => {
    const osse = dataset.people.find((person) => person.id === "chi-osse")!;
    const wong = dataset.people.find((person) => person.id === "phil-wong")!;
    expect(osse.identity.category).toBe("asian");
    for (const component of ["Chinese", "Black", "Haitian-American"])
      expect(osse.identity.heritage).toContain(component);
    expect(osse.identity.sourceIds).toEqual([
      "heritage-chi-osse-queerty-2026",
      "heritage-chi-osse-family-link-gma-2023",
      "heritage-chi-osse-maternal-corroboration-2021",
    ]);
    expect(wong.identity).toMatchObject({
      category: "asian",
      heritage: "Chinese heritage",
    });
    expect(wong.identity.sourceIds).toContain(
      "heritage-phil-wong-singtao-2026",
    );
    expect(hasAsianTag(osse)).toBe(false);
    expect(hasAsianTag(wong)).toBe(true);
    expect(responseStatus(osse.id, dataset)).toBe("documented");
    expect(responseStatus(wong.id, dataset)).toBe("documented");
    expect(
      filterPeople(
        dataset.people,
        { ...emptyFilters, identity: "asian" },
        dataset,
      ),
    ).toHaveLength(28);
    expect(summarize(dataset)).toMatchObject({
      people: 225,
      documented: 203,
      events: 401,
    });
    expect(statementCounts(dataset, emptyFilters).NY).toBe(78);
  });
  it("records completion of the finite review without duplicating the earlier checkpoint or claiming human approval", () => {
    const batch = dataset.meta.biographyBatches!.find(
      (batch) => batch.id === "respondent-biography-2026-12-08-final",
    )!;
    expect(batch.stage).toBe("completed-bounded-review");
    expect(batch.profileIds).toHaveLength(38);
    expect(new Set(batch.profileIds).size).toBe(38);
    expect(batch.humanReviewed).toBe(false);
    expect(batch.cutoff).toBe("2026-12-08T07:00:57Z");
    expect(batch.sourceIds).toHaveLength(10);
    for (const id of batch.sourceIds)
      expect(dataset.sources.filter((source) => source.id === id)).toHaveLength(
        1,
      );
    expect(new Set(dataset.sources.map((source) => source.url)).size).toBe(
      dataset.sources.length,
    );
    expect(
      dataset.people.find((person) => person.id === "stephen-t-chan")!.identity
        .heritage,
    ).toContain("particular ancestry not established");
    expect(
      hasAsianTag(
        dataset.people.find((person) => person.id === "stephen-t-chan")!,
      ),
    ).toBe(true);
    for (const id of ["john-liu", "sandra-ung"])
      expect(
        hasAsianTag(dataset.people.find((person) => person.id === id)!),
      ).toBe(true);
    expect(dataset.meta.researchAsOf).toBe("2026-12-07");
    expect(
      dataset.sources.find(
        (source) => source.id === "heritage-chi-osse-queerty-2026",
      )!.note,
    ).toContain("podcast audio/transcript was not reviewed");
  });
  it("adds primary corroboration to existing identity evidence without replacing specific registry facts", () => {
    for (const [id, sourceId] of [
      ["grace-meng", "heritage-meng-house-bio"],
      ["judy-chu", "heritage-judy-chu-house-bio"],
      ["pramila-jayapal", "heritage-pramila-jayapal-house-bio"],
      ["ted-lieu", "heritage-ted-lieu-house-bio"],
    ]) {
      const person = dataset.people.find((person) => person.id === id)!;
      expect(person.identity.sourceIds).toContain(sourceId);
      expect(person.identity.sourceIds).toContain("aauc-2025");
    }
    expect(dataset.events.some((event) => event.personId === "ted-lieu")).toBe(
      false,
    );
    expect(
      dataset.sources.find((source) => source.id === "aauc-2025")!.accessedOn,
    ).toBe("2026-12-07");
    expect(integrityErrors(dataset)).toEqual([]);
  });
});
