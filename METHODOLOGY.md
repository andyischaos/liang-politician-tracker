# Methodology and limitations

## Scope and civic expectation

This is a non-exhaustive record of politicians' public responses to the death of Jacky Jie Cai Liang. It is not a moral score, accusation, ethnicity-based obligation or official finding.

Non-politician civilians, even celebrities, have the freedom to remain silent for whatever reason. They are not tracked here. The project asks politicians for accountability because serving the public is their responsibility, an editorial civic expectation rather than a universal legal claim.

Inclusion can reflect a public office, relevant jurisdiction, leadership or a documented response. It is not evidence of wrongdoing. No private contact information, harassment features, graphic material or minors' identities are included.

## Evidence and dates

Profiles distinguish **statements**, **documented actions**, and **announced commitments**. Ongoing casework is not completed visa issuance; an offer is not an actual deployment. A request to investigate a possible motive is not a legal finding about that motive or guilt.

We prefer primary statements and official records, with reliable reporting when originals are inaccessible. News-attributed social posts are not presented as directly verified posts. Source titles, URLs, publication dates where known, source-reading dates and review provenance are retained.

Event dates are separate from article publication dates and social-post display dates. A day-only entry does not imply midnight. Precise submitted times require a known timezone; impossible or ambiguous daylight-saving times need clarification. “Earliest documented here” does not establish a person's first response.

The card's days-before/after reference is **December 4, 2026**, the day Liang died. December 4 is “same day,” December 5 is one day after, and December 2 is two days before—not a negative delay. Exact timestamps are converted to `America/New_York` before applying day boundaries. Blue dates are on/before December 4, yellow dates December 5–6, and red dates December 7 onward; the date, elapsed-day text and window label accompany the color. Black means no response record, not a proven lifelong nonresponse.

Where only a source calendar day is established and the display timezone is unverified, the card explicitly says “Source date · time / timezone unverified.” The date-only comparison uses that reported day provisionally; it does not invent a New York timestamp. Missing dates in private submissions are left unresolved until moderator verification, never filled with the submission or build date.

Cards use a shared multi-select taxonomy: public statement/condolences, investigation/accountability request, family assistance, meeting/visit, vigil/rally, and policy/official action. Only source-supported assignments are seeded. Categories are deduplicated per politician, and commitment-only categories are marked “announced” rather than completed. Detailed narratives, action/statement distinctions and evidence remain in the full profile.

## Research states

- **Documented response:** at least one source-linked statement, action or commitment is in the record. This does not rate its adequacy or speed.
- **Not yet researched:** this project has no completed response-search review for the politician. An office/biography check is not a response search.
- **No public response found as of a date:** requires an actual reviewed search with its window, queries, checked URLs, scope, outcome and reviewer. It is not proof no response exists.

The starter makes **no negative-response search claims**. A missing record or an uncovered state is a coverage gap, not evidence of silence.

## Offices, geography and ancestry

Office status belongs to a particular dated role. Former officeholders may hold other roles; historical campaigns are not active campaigns. An incoming office should not be called current before the person takes office. National roles are not assigned to a state by birthplace or residence.

Ancestry needs explicit reliable biographical evidence or self-identification. It is never inferred from names, photos, party, membership or a spouse. Mixed identities are retained; Native Hawaiian/Pacific Islander identity is distinct from Asian descent. Unknown evidence does not default to non-Asian.

## Starting dataset

The source-reading roster now contains 46 profiles, 28 entries for 18 politicians, eleven represented states plus national roles, and 28 politicians not yet researched for responses. Source reading and extraction were assisted by Copilot on **December 7, 2026** and await human review. The expansion checks current House/Senate XML, explicit heritage fields and selected official biographies; it is not an exhaustive census or a completed response search for every added profile.

The first New York evidence integration is explicitly a **partial checkpoint**: five profiles, twelve additional entries and two primary-source upgrades without duplicate December 4 Gonzalez events. `data/meta.json` records its stable profile/event/source identifiers and source-packet SHA-256. Its original evidence was re-read before integration; its existence alone is not approval. Later research may add or refine records under the same identifiers.

Menin's official December 4 statement is separate from December 5 rally attendance. Chan's inspected statement is explicitly the version edited December 3; its present text is not assigned to the page's initial November 26 date. Malliotakis's release reports a sent letter requesting federal examination, not an opened investigation or brought charge. Rally attendance or organizing alone does not count as a public statement. Office records preserve incumbent versus senator-elect chronology, and unverified ancestry remains unverified.

Selected heritage facts come from the explicit fields in AAUC's public 2025 elected-official registry, which AAUC attributes to APAICS. That registry's last edit date is not a new office check. Separate official House/Senate XML, state/local office pages and biographies support the seeded office/status and jurisdiction facts. Missing identity evidence stays unverified.

Sources are attributed individually in `data/sources.json`. No copyright or license to the original registry compilation, news reporting or biographies is asserted. Only the small attributed factual seed and original summaries are used, not complete articles or an entire source database.

## Map encoding

The gray-to-yellow gradient shows the count of distinct politicians with at least one sourced public statement in the current search/filter view, not the number of profiles or entries. Each politician counts once per represented jurisdiction. Explicit sourced public remarks within an action/commitment entry can count through the separate `publicStatement` field; attendance or an action alone cannot. Other response types remain visible in profiles. National roles do not color a birthplace state.

The maximum is recalculated from the current state counts; legend endpoints and accessible state labels give actual values. Zero means no public statement documented in this filtered dataset—not proof of silence.

## Nonpublic proposals and moderation

Visitors submit direct forms without a GitHub account or contact details. Proposals, reports and evidence links stay in a nonpublic D1 database. No pending queue is exported into public source, GitHub Issues, static JSON, frontend bundles or workflow artifacts.

The visitor datapoint form has at most five questions (name, position, what, when, evidence), with structured multi-select actions. Error reports have four questions and no reaction datetime requirement. Missing profile metadata is deliberately deferred to the authenticated moderator, not guessed to satisfy a publication schema.

Moderation requires a server-verified shared code and signed short-lived session; hiding an interface or checking a frontend constant is not authentication. Requests are origin checked, inputs are validated and modest hourly spam limits use keyed network tokens without storing raw IPs. There are no public IP votes, automatic thresholds or file uploads.

Only a moderator can admit a datapoint. The original short submission is immutable; the moderator prepares a separate validated, sourced publication snapshot and can correct/enrich metadata and response details before approval. Content-hash and transactional state checks bind the decision to reviewed content and prevent competing corrections from overwriting newer decisions. The public API returns only admitted snapshots and explicit starter-event withdrawals. Admission is an editorial decision, not independent fact-checking.

Reports create nonpublic review items, not public accusations or automatic removals. Reviewing one disputed datapoint preserves a politician's other accepted information. Build timestamps are never substituted for source-research dates.
