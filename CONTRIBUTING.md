# Contributing and moderation

## Visitors: two direct forms

Use the website's **Submit a data point** or **Report a specific error** form. No account, email address or coding is required.

A datapoint can add a missing politician, add a public reaction to an existing profile, propose a correction to one reaction, or submit sourced profile information without claiming a response exists.

Give the public office, represented jurisdiction, dated office status and source. Ancestry needs explicit biographical evidence; missing evidence stays unknown. For reactions, distinguish statements, completed actions and commitments. Supply the actual event date and source timezone; leave exact time blank if unknown. Use HTTPS evidence links, not image uploads.

Submissions, reports and evidence stay nonpublic until moderator approval. The form confirms persistence only after the server saves it. A retry of the same immutable proposal is idempotent. Do not submit personal contact details, minors' names, graphic content or allegations based on missing records.

Public GitHub Issues are for code and design—not confidential datapoints or reports.

## Moderators

Open [Moderation](https://andyischaos.github.io/liang-politician-tracker/moderate/) and enter the shared moderation code.

The generated deployment code is stored in **macOS Keychain** on the deployment computer under service **Liang's politician tracker moderation**, account **moderator**. Open Keychain Access, search that exact service, and authenticate locally to reveal it. The code is not in this repository, site bundle, chat, logs or a downloadable artifact. Share it only through a secure channel with people you trust to approve content.

The server checks the code and issues a signed one-hour session held only in page memory. Reloading or signing out discards it. Changing the server-side code invalidates existing sessions.

Review the evidence, public office, jurisdiction, explicit ancestry documentation, dates/timezone and wording. Then:

- **Approve and publish:** publish the exact immutable datapoint and its public review reason.
- **Reject:** keep an unsupported proposal out of the public record.
- **Resolve report:** finish an error report without changing admitted information.
- **Withdraw only the reported datapoint:** return that community datapoint to review or suppress exactly the reported starter reaction. It does not remove a politician's other accepted data.
- In the admitted view, **Return only this datapoint to review** reverses its admission without affecting other entries.

Profile corrections are made by approving a newly sourced profile, not by using a report to delete every fact about a politician. Reports are never published as responses. A rejected or superseded original is not automatically restored when its replacement is disputed.

Approval uses the stored content hash and atomic database updates. Competing corrections cannot both supersede an original. Pending corrections never overwrite admitted information. Review notes for admitted records are public; do not put confidential text in them.

## Development

Use Node 24 and pnpm 9.15.0:

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

End-to-end tests start a local Worker, D1 database and Vite site. The clearly named `LOCAL-TEST-ONLY-...` code is refused in production and is not the live moderation code.

For manual local development, create an ignored `.dev.vars` containing a local-only code, `ENVIRONMENT=development`, and an `ALLOWED_ORIGINS` list for the loopback frontend. Run `pnpm api:migrate:local`, `pnpm api:dev`, and `VITE_REVIEW_API_URL=http://127.0.0.1:8787 pnpm dev`. Never copy the production code into a repository file.

## Deployment and free limits

GitHub Pages hosts the static frontend; a Worker and D1 provide persistence and moderation. No R2, uploads, public issue sync, separate user-account system or paid plan is used.

The Worker config points to the specific D1 database and the allowed frontend origin. For a fork, create a free database with Wrangler, update its ID and origin, apply the migrations, deploy, and set `MODERATOR_PASSCODE` using `wrangler secret put` through secure local input. Generate a high-entropy code of at least 32 characters and save it securely. Never put it in `wrangler.toml`, git, a workflow variable or a public artifact.

Set GitHub's non-secret repository variable `REVIEW_API_URL` to the canonical deployed Worker URL. The Pages workflow builds and deploys `main`; the build creates the `/moderate/` shell.

The Workers Free and D1 free allowances have finite request/read/write/storage limits. The application uses modest per-network hourly limits with keyed hourly pseudonymous tokens; raw IP addresses are not stored. Tokens older than 24 hours are cleaned up. Limits produce explicit errors rather than a paid upgrade. There are no IP votes or automatic takedown thresholds.

Observability payload logging is disabled. The public endpoint serializes only admitted fields. Unauthorized moderation reads and actions fail server-side even if someone opens or edits the page code.

## Source data

`data/people*.json`, `sources*.json`, `events.json` and `reviews.json` are versioned source-reading data. The live private queue never goes into these files, GitHub Issues or workflow artifacts. Add accurate source/as-of dates and follow [METHODOLOGY.md](METHODOLOGY.md). A new build timestamp is not a new research date.
