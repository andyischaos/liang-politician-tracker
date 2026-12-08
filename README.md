# Liang's politician tracker

A community-built record of politicians' public responses to the death of Jacky Jie Cai Liang.

**Website:** https://andyischaos.github.io/liang-politician-tracker/

The desktop overview puts Liang's portrait, the project's purpose, the **Check your politicians** map and at least two complete default politician cards in the first viewport at 1280x720 and larger reference sizes. Response status and action badges share one wrapping row. On mobile the order is introduction, politician list, map, then contributions, with normal page scrolling.

The directory keeps search and two visible independent toggles: **Asian only** and **Responded only**. Relevant New York officeholders come first, then everyone else; each group is alphabetical by displayed name. Click anywhere on a card for the full sourced profile. The smaller background badge is subordinate to response status; unverified ancestry never defaults to non-Asian.

New York profiles appear in the public directory when they have sourced **Asian heritage**, a **documented response/action**, or an explicitly sourced **current senior role** (Congress, statewide/NYC citywide office, borough president or legislative leadership). Lower-level ancestry-unverified NY profiles with no recorded response are temporarily omitted—not relabeled non-Asian or proved silent. Source/history records, direct submissions and moderator access are retained; supporting heritage or response evidence can restore visibility. Non-NY coverage is unchanged. Public totals, search and map membership use the same inclusion rule.

## Contribute without coding

Choose **Submit a data point** or **Report a specific error** to unfold its form; both start closed and can be closed again. No GitHub account or email address is needed. A datapoint can add a missing politician, supply a new response, or propose a correction.

The datapoint form has **five questions**: politician name, position, what they did (multi-select), when, and one evidence link. Reports have four and do not ask for a reaction date. Moderators verify and fill profile metadata separately; visitors are not asked to supply ancestry, state, office level or verification records.

“What” distinguishes personal/substantive and general/formulaic social posts, re-shares/quote-posts, rallies, administrative action, accountability requests, family assistance/visits, policy action and other documented work. These are reviewable format proposals, not judgments of sincerity. Older neutral statement categories remain valid and are not retroactively recategorized.

Submissions and evidence links stay in a **nonpublic** database until moderator approval. Reports are never published as datapoints and do not automatically remove information. No uploads, public pending pool, public submission issues or browser-only storage are used.

Read [CONTRIBUTING.md](CONTRIBUTING.md) for the short maintainer review process and [METHODOLOGY.md](METHODOLOGY.md) for evidence standards.

## What the starting data means

The retained source-history roster contains 68 politicians associated with thirteen states plus national roles. Under the NY visibility rule, the public starter directory currently includes 64 profiles, 55 sourced entries for 37 politicians, and 27 profiles without response entries whose searches remain incomplete. Live totals also include separately admitted community records. This is not an exhaustive roster, a ranking or a list of people proved silent.

The completed bounded New York batch was researched through **December 7, 2026, 10:16:47 PM New York time**. Relative to the earlier checkpoint, it adds 20 profiles, 23 dated entries, two documented statements with unknown dates, and 35 actual source-review logs. The earlier five profiles/twelve entries are not imported twice. Two reported incoming officeholders remain held pending independent election-status verification. Stable identifiers, source-packet hashes and holds are retained; human review is still pending.

Eight Council signers are attributed to one shared recovery statement, not eight separate publications. Its original December 3 display and later December 4 reporting conflict remain explicit. James's precise Bluesky timestamps use New York dates; article publication dates never fill an unknown response date. Menin's December 4 statement predates her rally attendance; Chan's inspected December 3 edited text is not backdated to November 26. John Liu's current District 16 is now independently sourced.

Gene Wu (Texas House District 137) and Michelle Wu (Mayor of Boston) were added after a separate bounded source review. Current government pages support office, and explicit registry/government identity evidence supports the Asian labels. Both response searches remain incomplete: metadata-only/inactive/protected X access and selected public fallback checks do not prove silence. A future Boston Council agenda is not attributed to Mayor Wu.

The completed finite X audit covers all 68 retained profiles and 83 source-backed account links, with **zero complete timeline reviews**. Nine people had readable relevant posts, 57 had blocked timelines, and two had no authenticated account located. All 83 exact-handle index queries returned no result—even for known posts—so they never establish silence. The batch adds AOC's December 7 statement (three days after Liang's death) and Jayapal's specifically reported statement with **Date unknown**, upgrades evidence on existing entries rather than duplicating them, and corrects Aisha Wahab to the already-seated CA-14 House office while retaining her former state role. The real admitted Ted Lieu response remains separate and unchanged.

The state map goes from gray to yellow according to the number of **distinct politicians with a sourced public statement** in the current search/filter view. Each person counts once per represented jurisdiction, not once per post. An entry about an action or commitment counts only when the cited evidence explicitly includes public remarks; attendance alone does not count. Zero is not evidence of silence.

Cards show **Responded** or the qualified **No response recorded**, fixed response categories, and one short timing line such as “3 days after Liang’s death.” Documented undated statements still show **Responded / Date unknown**, with no invented delay. Timing is measured in New York calendar days from **December 4, 2026**, with earlier responses labeled days before. Dates on/before Dec 4 are blue, Dec 5–6 yellow, Dec 7 onward red, and missing response records black. Exact dates/times, precision and the “earliest documented, not definitive first response” caveat stay in the accessible profile and date tooltip.

The source reading was assisted by Copilot on **December 7, 2026**; human review of those starter records is pending. Each profile links office, ancestry and response evidence separately. Community submissions are distinguished by a server-authenticated manual review and timestamp.

We respect non-politician civilians, even celebrities, and their freedom to remain silent for whatever reason. This project asks politicians for accountability as a civic expectation of public service, not a fabricated universal legal duty. No personal contact details, harassment, ethnic blame or moral leaderboards belong here.

## Development

Use Node.js 24 LTS (or supported Node 22.12+) and pnpm 9.15.0.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

The local URL includes `/liang-politician-tracker/`.

```sh
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

`pnpm validate` checks source data, references, IDs, dates and office/ancestry invariants. Browser checks use an isolated local Cloudflare database, not the live queue, and cover server authentication, proposal privacy, atomic correction review, public-only admission, spam limits, map/filter behavior, accessibility and desktop/mobile layout.

## How publication works

- React + TypeScript + Vite, hosted on **GitHub Pages**. No application server or runtime research API.
- The state map and fonts are local assets. Alaska and Hawaii are insets; DC, territories and national offices are available through the selector.
- Cloudflare **Workers Free + D1** accepts forms and stores a genuinely nonpublic queue. No R2, file uploads or paid service is required.
- `/moderate/` is a public page shell; queue reads and review actions require a server-verified one-hour session. The shared moderation code is a server-side secret, never a frontend constant or browser-storage guard.
- The public API returns only admitted datapoints and explicitly withdrawn starter IDs. It never exports pending/rejected proposals, reports, contact information, raw IP addresses or moderator credentials.
- Original visitor submissions stay immutable. Authenticated moderators prepare a separate verified publication snapshot; its profile metadata and structured action categories are validated before approval. Content-hash and transactional checks prevent stale/competing corrections from overwriting other accepted information.
- The Pages workflow builds `main` and supplies the public `REVIEW_API_URL` repository variable. Runtime public-record refreshes do not require a Git commit or publish private workflow artifacts.

The live API is https://liang-private-review.liang-politician-tracker.workers.dev. See [CONTRIBUTING.md](CONTRIBUTING.md) for private moderation, local testing, free-tier deployment and secure code retrieval. No billing setup has been activated.

## Rights and attribution

Code is [MIT licensed](LICENSE). The portrait, linked reporting, biographies and source compilations retain their own rights; the code license does not relicense them. See [MEDIA_SOURCES.md](MEDIA_SOURCES.md) for the owner-supplied portrait and map/font credits.
