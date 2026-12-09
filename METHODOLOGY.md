# Methodology and limitations

## Scope and civic expectation

This is a non-exhaustive record of politicians' public responses to the death of Jacky Jie Cai Liang. It is not a moral score, accusation, ethnicity-based obligation or official finding.

Non-politician civilians, even celebrities, have the freedom to remain silent for whatever reason. They are not tracked here. The project asks politicians for accountability because serving the public is their responsibility, an editorial civic expectation rather than a universal legal claim.

Inclusion can reflect a public office, relevant jurisdiction, leadership or a documented response. It is not evidence of wrongdoing. No private contact information, harassment features, graphic material or minors' identities are included.

## Evidence and dates

Profiles distinguish **statements**, **documented actions**, and **announced commitments**. Ongoing casework is not completed visa issuance; an offer is not an actual deployment. A request to investigate a possible motive is not a legal finding about that motive or guilt.

We prefer primary statements and official records, with reliable reporting when originals are inaccessible. News-attributed social posts are not presented as directly verified posts. Source titles, URLs, publication dates where known, source-reading dates and review provenance are retained.

Event dates are separate from article publication dates and social-post display dates. A day-only entry does not imply midnight. Precise submitted times require a known timezone; impossible or ambiguous daylight-saving times need clarification. “Earliest documented here” does not establish a person's first response.

Later biographical source checks are dated separately in `data/meta.json`; they do not refresh the earlier response-search cutoff or change a statement's date.

The card's days-before/after reference is **December 4, 2026**, the day Liang died. December 4 is “same day,” December 5 is one day after, and December 2 is two days before—not a negative delay. Exact timestamps are converted to `America/New_York` before applying day boundaries. Blue dates are on/before December 4, yellow dates December 5–6, and red dates December 7 onward; the date, elapsed-day text and window label accompany the color. Black means no response record, not a proven lifelong nonresponse.

Where only a source calendar day is established and the display timezone is unverified, the card explicitly says “Source date · time / timezone unverified.” The date-only comparison uses that reported day provisionally; it does not invent a New York timestamp. Missing dates in private submissions are left unresolved until moderator verification, never filled with the submission or build date.

A documented statement with an unresolved event date remains a response: **Responded / Date unknown**, with no elapsed-day calculation or color-window assignment. Dated timeline entries are chronological; undated entries follow separately. Article publication/update times do not substitute for the politician's statement time.

Every distinct supported response/action/publication is retained, including later followups. The politician card derives its displayed date, day offset and color from the earliest established qualifying dated entry, not its newest submission, review or build date. Newly located older evidence may move that summary earlier without deleting later entries. Exact cross-posts and same-author continuations of one statement are combined; a correction updates the specific erroneous event with its audit retained rather than adding a supposed response. An undated item does not prove or disprove anything before the earliest dated evidence.

Cards and intake/moderation use a shared multi-select taxonomy: neutral public statement/condolences; personal/substantive or general/formulaic social-media format; re-share/quote-post; accountability request; family assistance; family visit; rally/protest participation; administrative/official action; policy/legislative action; and other documented action. The existing six IDs remain valid, including neutral statements without a supported subtype. None of the starter evidence is retrospectively labeled sincere, insincere, personal or formulaic from its length or tone. Contributor format choices require moderator verification and are not findings about motive.

A re-share needs evidence of the politician's own public re-share/quote action. The quoted author's text is not automatically original speech by the politician. A pure re-share remains a documented action but does not automatically count as that politician's public remarks on the map; original accompanying words require explicit evidence. Categories are deduplicated per politician, and commitment-only categories are marked “announced” rather than completed. Full narratives and evidence remain in the profile.

## Research states

- **Documented response:** at least one source-linked statement, action or commitment is in the record. This does not rate its adequacy or speed.
- **Not yet researched:** this project has no completed response-search review for the politician. An office/biography check is not a response search.
- **Research incomplete:** actual bounded searches or source visits were attempted, but access or coverage gaps prevent a negative-response conclusion. Queries, per-URL access outcomes and limitations remain available in the profile.
- **No public response found as of a date:** requires an actual reviewed search with its window, queries, checked URLs, scope, outcome and reviewer. It is not proof no response exists.

The starter makes **no negative-response search claims**. A missing record or an uncovered state is a coverage gap, not evidence of silence.

## Offices, geography and ancestry

Office status belongs to a particular dated role. Former officeholders may hold other roles; historical campaigns are not active campaigns. An incoming office should not be called current before the person takes office. National roles are not assigned to a state by birthplace or residence.

Ancestry needs explicit reliable biographical evidence or self-identification. It is never inferred from names, photos, party, membership or a spouse. Mixed identities are retained; Native Hawaiian/Pacific Islander identity is distinct from Asian descent. Unknown evidence does not default to non-Asian.

## Starting dataset

The source-history roster retains 77 profiles across fourteen states plus national roles. The public starter directory includes 59 profiles, with 94 entries for 50 politicians; the other nine included profiles have incomplete response research, not a negative finding. The separately admitted Ted Lieu response brings live totals to 95 entries, 51 respondents and eight incomplete no-record profiles. Source reading and extraction were assisted by Copilot, with each batch/entry retaining its actual check date; human review is pending. The expansion checks current House/Senate XML, explicit heritage fields and selected official biographies; it is not an exhaustive census or a completed response search for every added profile.

The first New York integration remains recorded as a **partial checkpoint**. The completed bounded packet supersedes it at **December 7, 2026, 22:16:47 America/New_York** (`2026-12-08T03:16:47Z`). Integration against the live checkpoint adds twenty profiles, twenty-three dated entries and two undated reported statements—not the packet's older baseline totals a second time. `data/meta.json` records stable identifiers, SHA-256 hashes, verified corrections, the shared-document group and two election-status holds. `data/reviews-ny.json` preserves 35 actual active-person searches/source discoveries with access gaps; all six limited no-result attempts are explicitly incomplete, not negative-response findings. The two held candidates' public research provenance is retained separately in `data/research-ny-holds.json`, outside the active roster/events. This source research is not private visitor data, human approval or a community-admitted record.

The eight printed signers of one Council statement each receive one attributed participation record using a shared document ID. The original Instagram displays December 3 and hopes for recovery, while later reporting attributes December 4 distribution; the conflict, unknown display timezone and pre-death context are explicit. Reposts are not counted as additional publications. Exact James Bluesky `createdAt` values are preserved and converted to New York, so the UTC December 5 condolence remains December 4 locally. Reynoso's quoted statement and Wong's separate enforcement statement have unknown event dates; neither borrows its article's publication date.

Menin's official December 4 statement is separate from December 5 rally attendance. Chan's inspected statement is explicitly the version edited December 3; its present text is not assigned to the page's initial November 26 date. Malliotakis's release reports a sent letter requesting federal examination, not an opened investigation or brought charge. Rally attendance or organizing alone does not count as a public statement. Office records preserve incumbent versus senator-elect chronology, and unverified ancestry remains unverified.

Selected heritage facts come from the explicit fields in AAUC's public 2025 elected-official registry, which AAUC attributes to APAICS. That registry's last edit date is not a new office check. Separate official House/Senate XML, state/local office pages and biographies support the seeded office/status and jurisdiction facts. Missing identity evidence stays unverified.

Sources are attributed individually in `data/sources.json`. No copyright or license to the original registry compilation, news reporting or biographies is asserted. Only the small attributed factual seed and original summaries are used, not complete articles or an entire source database.

The two-person Gene Wu/Michelle Wu correction has its own source-packet hash and **December 7, 2026, 23:12:11 America/New_York** bounded response-search cutoff. Government pages establish their present Texas House/Boston mayoral offices; the reused registry explicitly lists Chinese/Taiwanese heritage, with an independent 2026 Boston government Asian-American identity source for Mayor Wu. The exact two-name registry query is retained in the review URLs, not used to refresh office timing. Three established X-account links were attempted, but no complete timeline was exposed and protected content was not pursued. Both searches were incomplete at that checkpoint; Gene Wu's later verified positive records do not rewrite those historical access limits. Mayor Wu's search remains incomplete. No reaction is invented from the future December 9 Boston Council agenda, which concerns named councilors rather than the mayor and does not establish passage.

### Completed finite-roster X audit

The bounded audit concluded **December 7, 2026, 23:53:42 America/New_York** (`2026-12-08T04:53:42.983882Z`). All 68 source-history profiles retained at that checkpoint have logs in `data/reviews-x.json`, including profiles omitted from the public directory. This finite historical scope does not automatically include later additions. There are 83 source-backed account links, nine people with readable relevant posts, 57 whose timelines remained blocked and two for whom an authenticated individual account was not located. **Zero full incident-period timelines were reviewed.** An established link does not imply a currently active or readable account.

All 83 standardized exact-handle index searches returned no result, including handles with independently readable known posts. Thirty-two broader case-discovery checks and two reliability controls are preserved separately in the audit provenance. Empty index output, metadata/login pages, missing handles and protected accounts are not absence tests. Prior non-X statements, actions and source reviews remain intact. Logs distinguish reused earlier access observations, source identity/link evidence, specific post reads and unresolved coverage. The per-review completion timestamp is the compiled audit cutoff, not an invented exact access time for every source. Same-day reviews are ordered by their recorded compilation/check timestamp.

AOC's original statement plus contemporaneous reporting support a December 7 New York date, without an exact clock or observed re-share wrapper: three days after the December 4 death, not the attack-based headline's twelve days. Jayapal's specifically quoted reported statement remains undated and has no invented original URL. Five primary-evidence upgrade groups affect seven existing entries; one additional Trump entry gains supporting attribution. The mayor's visa account directly supports his own request but remains attributed evidence about Trump's agreement, not direct Trump confirmation, consular issuance or family arrival. The independently admitted Ted Lieu quote-post is deduplicated against the current public overlay and is not copied into the starter.

Wahab's actual Clerk profile and official House XML establish current CA-14 membership and a September 2, 2026 oath. Her prior California Senate District 10 office is retained as former, with no invented end date. The office patch does not change ancestry. Packet hashes, exact event/source IDs and audit coverage counts remain in `data/meta.json`; source upgrades do not inflate event counts or imply human/community approval.

### Additional response-search checkpoint

The first partial pass-two checkpoint was checked **December 8, 2026**, through `2026-12-08T07:43:41.918712Z`. Its explicit `responsePersonIds`, event IDs, source IDs and review IDs in `data/meta.json` scope that checkpoint's response checks to Hirono, Takano and Tran. The initial December 7 cutoff remains the default outside separately recorded response batches; later biography checks do not authorize a newer response-search date.

Hirono's and Takano's original captions were read, and Tran's full non-graphic statement image was visually read. Their accounts are directly linked by current Senate/House websites. Instagram displays December 7, December 7 and December 6 respectively, without exact publication instants or known display timezones; `source-date` precision is retained and no native X post date/permalink is guessed. Hirono and Takano co-publish separate authored statements with CAPAC, not a single joint caucus document. A co-publishing account is not an additional politician response. Requests for investigation, prevention investment or better tracking do not establish an opened investigation, proved motive, filed bill, appropriation or rally attendance. All three are assisted, human-review-pending source readings.

### Completed additional response-search batch

The final bounded pass concluded **December 8, 2026, 03:06:14 America/New_York** (`2026-12-08T08:06:14.361970Z`). The main-packet and deduplicated-projection SHA-256 hashes are recorded separately. It adds seven profiles, twelve entries and nineteen canonical sources, reusing existing House/Assembly sources and the existing Fox report. The earlier three statements and their review records remain unchanged. Eighteen additional source-review logs complete the explicit 21-person scope: the original twelve people, seven new respondents and Chan/Chang followups. Compilation cutoff timestamps are not invented exact times for every visit. Nine original profiles remain research-incomplete; the eight held preliminary expansion leads receive no active profile or negative-response review.

Six new entries use primary evidence and six use attributed reporting. Seven have supported calendar dates; five remain undated. Fine's interview and Fallon's quoted X commentary do not borrow their articles' publication times or become verified condolences or government actions. Flynn's reported statement is explicitly dated December 5, distinct from the report's December 6 dateline. Original social displays retain unknown exact times/timezones.

The actual rendered Murphy release and full joint draft name Murphy and Flynn as proposers. Its December 6 header and filing claim conflict with a December 9 filed footer and future official agenda. One shared document therefore has two undated commitment entries, with completed filing and adoption unresolved. The earlier September adopted general resolution is separate; no action is attributed to Mayor Wu. A second shared-evidence group records one December 5 station occurrence with Chan and Chang, not two publications, bridge-march attendance, a family meeting or public speech.

Novakhov's A10124 and Chan's S9938 have official pre-incident bill histories. References to them do not prove a new Liang filing, completed amendment, renaming, passage or signature. Current government sources separately establish the seven new profiles' offices as of December 8; the scoped date allowance does not refresh other politicians' offices, earlier source checks or the historical X audit. Assisted verification remains human-review-pending.

### Partial public-update checkpoint

The ongoing finite 57-profile refresh has a separate partial checkpoint compiled at `2026-12-08T16:45:49.013Z`. Its pinned evidence-packet hash, roster hash, four new event IDs, eight source-enriched event IDs and nine selected-person review logs are recorded in `data/meta.json`. This selected-source checkpoint does not complete the full roster's multichannel reviews or redate the nine unresolved no-record searches.

The newly located Larry He December 5 caption is distinct from his earlier hospital visit, reported ongoing assistance and march organization. His senator-elect chronology remains unchanged. Meng's native December 1 root and same-author continuation are one language-access/investigation statement at 12:43 PM New York; the separate condolence post created December 5 at 00:31 UTC is December 4 at 7:31 PM locally. Both are retained alongside the December 5 rally response. Her card now uses December 1, three days before Liang's death.

Malliotakis's authored December 7 opinion column is a distinct publication from the reported sent letter; its official reprint is a second source for the same column, not another event. The original 12:46 PM ET display is stored at minute precision without invented seconds. Schumer's original pre-death root/self-reply thread upgrades the evidence for his own account of ongoing visa work, without treating its publication as the work's start or completed issuance/travel.

The DA's native caption corroborates only announcement provenance; the full video/audio was not reviewed and its upload time is not the news-conference time. AABANY's participant-organization report corroborates six existing participation entries, without turning attendance into speeches or counting more events. The proposed CAPAC pure-repost/video attachment is held rather than used as proof of Meng's earlier rally speech. No profiles, offices, ancestry facts, optional display choices or private admissions change.

### Completed 57-profile public update review

The final bounded review closed at **December 8, 2026, 12:08:16 America/New_York** (`2026-12-08T17:08:16.197094+00:00`). Its exact pinned 57 visible profile IDs receive fresh website, public-social/feed-or-account-discovery and case-news logs. Seventeen had accessible primary case material in this pass; 38 had no new event or source-upgrade finding. All 57 retain media, access or history gaps; zero complete platform timelines were reviewed. This is completion of the enumerated bounded checks, not proof of silence or a blanket refresh of all 75 retained profiles. The nine no-record profiles remain incomplete. The already-admitted Ted Lieu response stays in the public overlay once; its fresh source check is not a new static event or another moderation decision.

The final integration adds sixteen entries—nine primary and seven reported, fifteen dated and one undated—plus twenty-four sources and ten existing-entry source upgrades. The earlier four new responses and eight enriched entries remain intact. One pair of host records represents a single joint future-forum announcement; another pair represents one reported visa-work initiative. These person-attributed timeline entries are not separate underlying publications.

The credited December 1 PIX11 report says Zhuang visited Liang in hospital Monday, establishing November 30, and attributes ongoing visa work with Jeffries's office to her Tuesday account. It does not establish a casework start instant, issued visas, travel or an own Jeffries statement that day. Williams's original December 3 pre-death caption establishes an earlier response while his December 4 statement and separate December 7 authored recap and quote-post remain in the timeline. Native fractional timestamp strings are retained. The quote-post's separate reference to Williams's visa work concerns building-collapse families, not Liang casework.

Meng's actual public repost record and matching official-linked author feed establish her December 6 CAPAC amplification at `19:39:15.601Z`, distinct from the original publication and feed-index times. It is now a standalone re-share action without new authored speech; the unreviewed video is still not attached as proof of her December 5 rally remarks. Levine's verified own memorial caption adds written public remarks to the existing same-day attendance/recap entry, not another appearance or a podium speech.

The full Zhuang/Menin flyer and collaborative caption establish two hosts for one broader public-safety town hall scheduled for December 9 at 7 PM New York, promoted in Liang-related context. The December 7 announcement and Zhuang's December 8 reminder are commitments, not a held meeting, verified attendance or delivered interpretation. Murphy's December 7 follow-up likewise describes a future presentation of the existing Boston draft; its original date and adoption remain unresolved.

Zhuang's complete December 4 statement remains attributed to CBS quotations: the native caption/provider establish its day but the full image was not read. Wong's December 7 interview-post evidence supports only his own caption, not an unreviewed video transcript or a date for his older undated reported remarks. Flynn's new interview is explicitly dated December 6 by the report, and Trump's further reported remarks December 7 by TIME; neither borrows its article's publication time. Paladino's distinct reported interview remains undated. Political and legal assertions remain attributed views, not findings of motive, guilt or implemented policy.

The mayor's original English statement images, Chu's English and next-day Chinese versions, and Andy Kim's same-author thread are source additions to existing content, not duplicate responses or replacement occurrence dates. The mayor's later crosspost does not create another family visit, and his account of Trump's agreement remains reported attribution for Trump, not direct confirmation of issuance or arrival. Private submission access and decisions are outside this public-source review.

### Partial evening checkpoint

The new evening recheck has a separate partial checkpoint compiled at `2026-12-09T00:25:37.584Z`—**December 8, 2026, 19:25:37 America/New_York**. Its pinned packet and original 57-person evening-roster hashes remain in `data/meta.json`. This selected positive-evidence batch resolves only Gene Wu, Ayanna Pressley and Gavin Newsom. It does not declare the ongoing full-roster evening review complete, freshen other missing-response searches or change the earlier midday batch.

Wu's full original quote-post explicitly says he hosted a nationwide case-focused virtual town hall Monday night, December 7; the actual ordinary-browser Chron article independently corroborates the hosting. That action and his distinct December 8 authored recap are two timeline records sharing one primary source, not two meetings or independent sources. The meeting's exact time/timezone and the post's display timezone remain unknown; no displayed 1:51 PM clock is converted into an instant. Hosting alone is not public speech for the map; the authored recap supplies his own words, and he counts once. Other participants' identities and remarks are not inferred.

Pressley's current official biography and House XML establish MA-07 representation. Her official-linked native root and three same-author continuations, plus matching full X text, form one statement. The native `2026-12-08T02:40:41.708Z` instant is December 7 at 9:40 PM New York. Praising reported mayoral visa assistance is not her own casework or proof of issuance or arrival. Newsom's current government biography and December 8 news support his present California governorship; the specifically quoting report dates his statement Tuesday, December 8. His response remains reported/date-only without a recovered original permalink, event clock or adopted claim about sincerity or motive.

The two new profiles leave unsupported ancestry unverified and add no optional markers. Existing profile facts, all earlier responses and review records, and Ted Lieu's single admitted public record are preserved. No private-inbox access, credential retry or moderation action forms part of this public-source checkpoint.

## Map encoding

The gray-to-yellow gradient shows the count of distinct politicians with at least one sourced public statement in the current search/filter view, not the number of profiles or entries. Each politician counts once per represented jurisdiction. Explicit sourced public remarks within an action/commitment entry can count through the separate `publicStatement` field; attendance or an action alone cannot. Other response types remain visible in profiles. National roles do not color a birthplace state.

The maximum is recalculated from the current state counts; legend endpoints and accessible state labels give actual values. Zero means no public statement documented in this filtered dataset—not proof of silence.

The directory exposes only search, **Asian only** and **Responded only**, alongside map-based state navigation. Both toggles combine independently. Relevant New York office associations sort first, then other jurisdictions; each group sorts by displayed name with a stable ID tie-break. Multiple offices do not duplicate a person. Card timing is a single death-baseline line; full date/time, uncertainty and provenance remain in the keyboard-accessible detail view.

## Nonpublic proposals and moderation

Visitors explicitly unfold one of two direct forms, without a GitHub account or contact details. Both start closed; visiting the page does not focus a form. Proposals, reports and evidence links stay in a nonpublic D1 database. No pending queue is exported into public source, GitHub Issues, static JSON, frontend bundles or workflow artifacts.

The visitor datapoint form has at most five questions (name, position, what, when, evidence), with structured multi-select actions. Error reports have four questions and no reaction datetime requirement. Missing profile metadata is deliberately deferred to the authenticated moderator, not guessed to satisfy a publication schema.

Moderation requires a server-verified shared code and signed short-lived session; hiding an interface or checking a frontend constant is not authentication. Requests are origin checked, inputs are validated and modest hourly spam limits use keyed network tokens without storing raw IPs. There are no public IP votes, automatic thresholds or file uploads.

Only a moderator can admit a datapoint. The original short submission is immutable; the moderator prepares a separate validated, sourced publication snapshot and can correct/enrich metadata and response details before approval. Content-hash and transactional state checks bind the decision to reviewed content and prevent competing corrections from overwriting newer decisions. The public API returns only admitted snapshots and explicit starter-event withdrawals. Admission is an editorial decision, not independent fact-checking.

An authenticated admission alone does not establish that a human independently verified the sources. The public display therefore does not automatically assert human source review; assisted review notes and the actual server admission timestamp remain in the provenance. Adding a response preserves an existing politician's other profile information.

Reports create nonpublic review items, not public accusations or automatic removals. Reviewing one disputed datapoint preserves a politician's other accepted information. Build timestamps are never substituted for source-research dates.
