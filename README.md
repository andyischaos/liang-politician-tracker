# The Liang Record

A community-built record of politicians' public responses to the death of Jacky Jie Cai Liang.

**Website:** https://andyischaos.github.io/liang-politician-tracker/

The desktop overview puts Liang's portrait, the project's purpose, a zoomable US map and a populated politician list in the first viewport. On mobile the order is introduction, politician list, map, then contributions.

## Contribute without coding

Use the site's **Submit a datapoint** section, or open a guided form:

- [Submit a response or a correction to a response](https://github.com/andyischaos/liang-politician-tracker/issues/new?template=response.yml)
- [Add a missing politician](https://github.com/andyischaos/liang-politician-tracker/issues/new?template=politician.yml)
- [Report a specific error](https://github.com/andyischaos/liang-politician-tracker/issues/new?template=correction.yml)

A free GitHub sign-in is required. Submissions, account attribution and evidence links are public. No coding, separate account, image upload or paid service is needed. Opening a form does not submit it.

New issues enter the public pending pool. A trusted maintainer must review the exact content before publication. Later edits cannot silently change admitted data. Reports do not automatically remove information.

Read [CONTRIBUTING.md](CONTRIBUTING.md) for the short maintainer review process and [METHODOLOGY.md](METHODOLOGY.md) for evidence standards.

## What the starting data means

The small starter contains 20 politicians associated with seven states plus national roles, 16 sourced entries for 10 politicians, and 10 politicians whose responses are not yet researched. It is not an exhaustive roster, a ranking or a list of people proved silent.

The initial source reading was assisted by Copilot on **December 7, 2026**; human review of those starter records is pending. Each profile links office, ancestry and response evidence separately. Community submissions are distinguished by a maintainer's GitHub review and timestamp.

We respect non-politicians' freedom to remain silent for whatever reason. This project asks politicians for accountability as a civic expectation of public service, not a fabricated universal legal duty. No private people, private contact details, harassment, ethnic blame or moral leaderboards belong here.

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

`pnpm validate` checks the versioned data, sources, IDs, dates, office/ancestry invariants and community snapshot. Browser checks cover desktop viewport positions, mobile order/pagination, map zoom/selection/reset, profiles, contribution links, accessibility and production base paths.

## How publication works

- React + TypeScript + Vite, hosted on **GitHub Pages**. No application server or runtime research API.
- The state map and fonts are local assets. Alaska and Hawaii are insets; DC, territories and national offices are available through the selector.
- GitHub Issue Forms collect structured proposals. GitHub Actions updates `data/community.json`, the public pending snapshot and the site's versioned admitted data.
- Maintainer review commands are permission-checked against GitHub and bound to the exact issue-body SHA-256. Unreviewed edits stay pending while the previous admitted snapshot remains unchanged.
- The Pages workflow validates and builds on `main`, then deploys. The submission workflow explicitly dispatches Pages after its data commit because commits made with `GITHUB_TOKEN` do not themselves trigger another push workflow.

To configure a fork, update repository links and Vite's `base`, enable Issues and Actions, add the four labels described in CONTRIBUTING, and set **Settings → Pages → Source → GitHub Actions**. The first manual run of **Sync public submissions and maintainer review** creates an actual queue snapshot. No API keys, OAuth backend or billing setup are used.

## Rights and attribution

Code is [MIT licensed](LICENSE). The portrait, linked reporting, biographies and source compilations retain their own rights; the code license does not relicense them. See [MEDIA_SOURCES.md](MEDIA_SOURCES.md) for the owner-supplied portrait and map/font credits.
