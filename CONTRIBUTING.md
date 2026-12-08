# Contributing

## Submit a datapoint

Use the site's contribution section or the repository's guided Issue Forms. You need a free GitHub account, not coding knowledge.

Include the politician's public name, office, represented state or jurisdiction, current/former/campaign status and an as-of date. Link an official biography, roster or election source. National offices belong under **National office**, not a birthplace.

For a response, include a factual summary, whether it is a statement/action/commitment, the event date, the exact time and source timezone **only if known**, date-precision notes, and public evidence URLs. Use one HTTPS URL per line. Evidence-image links are permitted; image uploads are not.

For a profile with no documented response, do not invent one. It will remain **Not yet researched**.

An ancestry label needs explicit biographical evidence. Names, photographs, party, caucus membership, birthplace or a spouse's heritage do not prove ancestry. Native Hawaiian/Pacific Islander identity is distinct from Asian descent; missing evidence stays unknown, not non-Asian.

All submissions and GitHub account attribution are public. Do not include private information, minors' names, graphic content or allegations based on missing records. The project does not track non-politicians or invite harassment.

## Pending does not mean published

The issue is the live proposal. GitHub Actions refreshes the website's public pending snapshot, normally within a few minutes. The website links to the live GitHub queue while a build is running. Invalid forms remain pending with clarification messages; they cannot be admitted.

A correction to an existing response uses the response form's **Existing datapoint being corrected** field. Profile and report buttons prefill context where available. Opening or editing an issue does not change accepted data.

## Maintainer review

Only a GitHub **User** with repository `write`, `maintain` or `admin` permission can issue a review command. Automated accounts and ordinary contributors cannot approve.

After reading the sources and checking jurisdiction, identity evidence, dates/timezones, precision and non-graphic wording, comment on the issue:

| Command                     | Result                                                                                                                                                                                  |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/approve`                  | Admit the exact structured profile or response reviewed at that comment.                                                                                                                |
| `/reject reason`            | Decline the pending proposal; an earlier admitted snapshot is not taken down.                                                                                                           |
| `/resolve reason`           | Mark an error report reviewed, without changing admitted information.                                                                                                                   |
| `/return-to-pending reason` | Return the issue's admitted community datapoint to review. On an error report, the target field must contain the exact community datapoint ID. Other accepted information is preserved. |

Reasons are public. A bare `/approve` records the default attestation that the maintainer checked the sources, profile and date precision.

Approval is bound to the issue body in the comment's GitHub event. The workflow compares its SHA-256 with the current issue body before admitting anything. If the body changed in between, it refuses the decision; read the current content and comment again.

Later edits create a new pending revision, not a silent update. The previous admitted snapshot stays displayed until another explicit approval. A reviewed correction replaces only its referenced datapoint. Competing or stale corrections cannot overwrite a newer accepted version.

To correct an initial starter entry, use its datapoint ID from the source record in the response form, or send a small source-data pull request. Returning a community datapoint to pending does not automatically restore a starter entry that it previously corrected.

The **Sync public submissions and maintainer review** workflow checks permission, validates data, commits only `data/community.json`, and dispatches the Pages workflow. Confirm its run succeeded before saying a decision was published. A failed build never counts as admission on the deployed site; use the last published record and retry after fixing the reported error.

## Repository setup and recovery

Create these labels once: `submission`, `profile`, `correction`, `pending-review`. The guided forms classify proposals using the first three labels; the workflow maintains `pending-review` for the public queue.

Enable Issues, Actions and GitHub Pages with the **GitHub Actions** source. The submission workflow needs repository contents, issues and Actions write permission; the Pages deployment job uses Pages and OIDC permissions. No token belongs in the site, source data or issue body.

Run the submission workflow manually to reconcile the public queue after a failed or missed event. Review jobs are serialized. A non-fast-forward push or content conflict fails rather than overwriting other work.

Do not run the sync script against arbitrary repositories or use issue bodies as executable code. It reads the GitHub event file and treats form text and URLs only as validated data.

## Code and data changes

Use focused pull requests. `data/people.json`, `events.json`, `reviews.json` and `sources.json` contain the starter; `community.json` is the reviewed submission ledger and pending snapshot. Do not hand-approve community records by changing a count or browser state.

Run `pnpm test`, `pnpm build`, and, for UI changes, `pnpm test:e2e` after building. Keep source evidence and accurate as-of dates with any directly edited factual change. A new build date is not a new research date.
