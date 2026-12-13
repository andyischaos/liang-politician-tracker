import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Info,
  Plus,
  Search,
  X,
} from "lucide-react";
import { dataset as starterData } from "./lib/dataset";
import { withPublishedData } from "./lib/published-dataset";
import { loadPublished, reviewConnected } from "./lib/review-api";
import type { PublishedData } from "../shared/private-review";
import { regions } from "./lib/regions";
import {
  emptyFilters,
  filterPeople,
  hasAsianTag,
  formatDate,
  summarize,
  statementCounts,
  type Filters,
} from "./lib/tracker";
import {
  responseActionSummary,
  responseCardStatus,
  responseTiming,
} from "./lib/response-summary";
import { StateMap } from "./components/StateMap";
import { ProfileDialog } from "./components/ProfileDialog";
import { Contributions } from "./components/Contributions";
import { LiangIndexBadge } from "./components/LiangIndex";
import { calculateLiangIndex } from "./lib/liang-index";

const REPO = "https://github.com/andyischaos/liang-politician-tracker";
const regionOptions = Object.entries(regions)
  .filter(([id]) => id !== "US")
  .sort((a, b) => a[1].localeCompare(b[1]));
function personHash() {
  return window.location.hash.match(/^#person=([a-z0-9-]+)$/)?.[1] ?? "";
}

function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = ref.current;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    element?.showModal();
    return () => {
      element?.close();
      document.body.style.overflow = previous;
    };
  }, []);
  return (
    <dialog
      className="utility-dialog"
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="dialog-heading">
        <h2>{title}</h2>
        <button
          className="icon-button"
          autoFocus
          aria-label={`Close ${title}`}
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}

export default function TrackerApp() {
  const [published, setPublished] = useState<PublishedData>({
    records: [],
    suppressedStarterIds: [],
  });
  const [loadError, setLoadError] = useState("");
  const data = useMemo(
    () => withPublishedData(starterData, published),
    [published],
  );
  const totals = summarize(data);
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [selectedId, setSelectedId] = useState(personHash);
  const profileTrigger = useRef<HTMLAnchorElement>(null);
  const [modal, setModal] = useState<"about" | null>(null);
  const [contributionName, setContributionName] = useState("");
  const [reportId, setReportId] = useState("");
  const [contributionRequest, setContributionRequest] = useState(0);
  const [page, setPage] = useState(1);
  const [mobile, setMobile] = useState(
    () => window.matchMedia("(max-width: 760px)").matches,
  );
  useEffect(() => {
    if (reviewConnected) {
      loadPublished()
        .then(setPublished)
        .catch((error: unknown) =>
          setLoadError(
            error instanceof Error
              ? error.message
              : "The admitted community record could not be loaded.",
          ),
        );
    }
    const update = () => setSelectedId(personHash());
    window.addEventListener("hashchange", update);
    const media = window.matchMedia("(max-width: 760px)");
    const resize = () => setMobile(media.matches);
    media.addEventListener("change", resize);
    return () => {
      window.removeEventListener("hashchange", update);
      media.removeEventListener("change", resize);
    };
  }, []);
  function updateFilter(key: keyof Filters, value: string) {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  }
  const results = useMemo(
    () => filterPeople(data.people, filters, data),
    [filters, data],
  );
  const counts = useMemo(() => statementCounts(data, filters), [filters, data]);
  const pageSize = 4;
  const pages = Math.max(1, Math.ceil(results.length / pageSize));
  const currentPage = Math.min(page, pages);
  const visible = mobile
    ? results.slice((currentPage - 1) * pageSize, currentPage * pageSize)
    : results;
  const selectedPerson = data.people.find((person) => person.id === selectedId);
  function contribute(name = "", id = "") {
    setContributionName(name);
    setReportId(id);
    setContributionRequest((current) => current + 1);
    setSelectedId("");
    window.location.hash = "contribute";
  }
  function closeProfile() {
    setSelectedId("");
    window.history.replaceState(
      null,
      "",
      window.location.pathname + window.location.search,
    );
  }

  return (
    <>
      <a className="skip-link" href="#politician-list">
        Skip to politician list
      </a>
      <div className="overview-screen">
        <header className="site-header">
          <a
            className="brand"
            href="#top"
            aria-label="Liang's politician tracker home"
          >
            <span className="brand-symbol" aria-hidden="true">
              L<span>T</span>
            </span>
            <span>
              Liang's <b>politician tracker</b>
              <small>PUBLIC SERVICE. PUBLIC ACCOUNTABILITY.</small>
            </span>
          </a>
          <nav aria-label="Main navigation">
            <button className="nav-link" onClick={() => setModal("about")}>
              <Info size={15} />
              <span>About</span>
            </button>
            <a
              className="nav-link"
              href={`${import.meta.env.BASE_URL}moderate/`}
            >
              Moderate
            </a>
            <a
              className="button yellow header-submit"
              href="#contribute"
              onClick={() => contribute()}
            >
              <Plus size={16} />
              <span>Submit a data point</span>
            </a>
          </nav>
        </header>

        <section
          id="top"
          className="purpose"
          aria-label="What's this"
          data-testid="purpose"
        >
          <figure className="portrait">
            <img
              src={`${import.meta.env.BASE_URL}jacky-liang.png`}
              width="798"
              height="596"
              alt="Portrait of Jacky Jie Cai Liang"
              fetchPriority="high"
            />
            <figcaption>
              In loving memory
              <br />
              Jacky Jie Cai Liang
            </figcaption>
          </figure>
          <div className="purpose-copy">
            <span className="eyebrow">
              Remembering Jacky. Recording the response.
            </span>
            <h1>
              A public record of politicians’ responses on the murder of Jacky
              Jie Cai Liang
            </h1>
            <p>
              Track sourced statements, actions and research gaps after Jacky
              Jie Cai Liang’s death.
            </p>
            <p className="civic-stance">
              Non-politician civilians, even celebrities, have the freedom to
              remain silent.{" "}
              <strong>
                We ask public officials for accountability because serving the
                public is their responsibility.
              </strong>
            </p>
          </div>
          <div className="purpose-note">
            <span className="red-line" />
            <strong>
              Evidence.
              <br />
              Accountability.
              <br />
              Care.
            </strong>
            <button className="text-link" onClick={() => setModal("about")}>
              Our approach <ArrowUpRight size={13} />
            </button>
          </div>
        </section>

        <section className="index-intro" aria-labelledby="index-intro-title">
          <p>
            <strong id="index-intro-title">Liang's Index (1–5)</strong> is an
            editorial rating of earliest documented response timing,
            justice/accountability calls, and Milwaukee replies only when Liang
            is yellow, red or unrecorded; blue is exempt. Higher means more
            responsive under this rubric. * means incomplete evidence; neither
            case verified means <strong>No record</strong>, not a number.
          </p>
          <button
            type="button"
            className="index-rules-button"
            aria-label="Liang's Index rules and sources"
            title="Liang's Index rules and sources"
            onClick={() => setModal("about")}
          >
            <Info size={16} />
          </button>
        </section>

        <main className="workspace">
          <section
            className="politician-panel"
            id="politician-list"
            aria-labelledby="list-title"
          >
            <div className="panel-heading">
              <h2 id="list-title">
                Politicians <span>{results.length}</span>
              </h2>
              <span className="sr-only" role="status">
                {results.length} politicians ·{" "}
                {filters.region
                  ? regions[filters.region]
                  : "All states + national roles"}
              </span>
              {Object.values(filters).some(Boolean) ? (
                <button
                  className="directory-reset"
                  onClick={() => {
                    setFilters(emptyFilters);
                    setPage(1);
                  }}
                >
                  Clear filters <X size={12} />
                </button>
              ) : (
                <span className="directory-order">New York first · A–Z</span>
              )}
            </div>
            <div className="search-bar">
              <Search size={16} />
              <label className="sr-only" htmlFor="politician-search">
                Search politicians or offices
              </label>
              <input
                id="politician-search"
                type="search"
                value={filters.query}
                onChange={(event) => updateFilter("query", event.target.value)}
                placeholder="Search a name or office…"
              />
            </div>
            <div className="directory-toggles" aria-label="Politician filters">
              <button
                type="button"
                aria-pressed={filters.identity === "asian"}
                onClick={() =>
                  updateFilter("identity", filters.identity ? "" : "asian")
                }
              >
                Asian only
              </button>
              <button
                type="button"
                aria-pressed={filters.response === "documented"}
                onClick={() =>
                  updateFilter(
                    "response",
                    filters.response === "documented" ? "" : "documented",
                  )
                }
              >
                Responded only
              </button>
              <button
                type="button"
                aria-pressed={filters.response === "unrecorded"}
                onClick={() =>
                  updateFilter(
                    "response",
                    filters.response === "unrecorded" ? "" : "unrecorded",
                  )
                }
              >
                No Response only
              </button>
            </div>
            <div className="politician-list" aria-label="Politician records">
              {visible.map((person) => {
                const status = responseCardStatus(person.id, data);
                const index = data.indexEvidence?.rules
                  ? calculateLiangIndex(
                      person.id,
                      data,
                      data.indexEvidence.rules,
                    )
                  : null;
                const actions = responseActionSummary(person.id, data.events);
                const timing = status.earliest
                  ? responseTiming(status.earliest, data.meta.deathDate)
                  : null;
                const office =
                  person.offices.find(
                    (office) =>
                      !filters.region || office.region === filters.region,
                  ) ?? person.offices[0];
                const marked = hasAsianTag(person);
                return (
                  <article className="politician-row" key={person.id}>
                    <a
                      className="politician-card"
                      href={`#person=${person.id}`}
                      onClick={(event) => {
                        profileTrigger.current = event.currentTarget;
                      }}
                      aria-labelledby={`card-name-${person.id}`}
                      aria-describedby={`card-status-${person.id} card-timing-${person.id}${marked ? ` card-tag-${person.id}` : ""}${index ? ` card-index-${person.id}` : ""}`}
                    >
                      <div className="person-link">
                        <h3>
                          <span id={`card-name-${person.id}`}>
                            {person.name}
                          </span>
                          {marked && (
                            <>
                              &nbsp;
                              <em
                                className="asian-marker"
                                id={`card-tag-${person.id}`}
                              >
                                Asian
                              </em>
                            </>
                          )}
                        </h3>
                        <span aria-hidden="true">
                          {office.region === "US" ? "US" : office.region}{" "}
                          <ArrowUpRight size={13} />
                        </span>
                      </div>
                      <p className="person-office">{office.title}</p>
                      <div
                        className="person-tags card-action-summary"
                        aria-label="Response status and recorded actions"
                      >
                        <strong
                          id={`card-status-${person.id}`}
                          className={`response-badge ${status.responded ? "responded" : "unrecorded"}`}
                        >
                          {status.label}
                        </strong>
                        {status.responded &&
                          actions.map((action) => (
                            <span key={action.id}>
                              {action.label}
                              {action.commitmentOnly ? " (announced)" : ""}
                            </span>
                          ))}
                      </div>
                      {status.responded ? (
                        <>
                          {timing ? (
                            <div
                              id={`card-timing-${person.id}`}
                              className={`card-response-timing timing-${timing.band}`}
                            >
                              <time
                                dateTime={
                                  status.earliest?.occurredAt ??
                                  timing.date ??
                                  undefined
                                }
                                title={`${timing.dateText}${timing.timeText ? ` · ${timing.timeText}` : ""} · ${timing.precision}. Earliest dated evidence documented here, not a definitive first response.`}
                              >
                                {timing.compactLabel}
                              </time>
                              <LiangIndexBadge
                                index={index}
                                id={`card-index-${person.id}`}
                              />
                            </div>
                          ) : (
                            <div
                              id={`card-timing-${person.id}`}
                              className="card-response-timing timing-unknown"
                            >
                              <span className="response-timing-label">
                                Date unknown
                              </span>
                              <LiangIndexBadge
                                index={index}
                                id={`card-index-${person.id}`}
                              />
                            </div>
                          )}
                        </>
                      ) : (
                        <div
                          id={`card-timing-${person.id}`}
                          className="card-response-timing timing-none"
                          title={status.note}
                        >
                          <span className="response-timing-label">
                            {status.shortNote}
                          </span>
                          <LiangIndexBadge
                            index={index}
                            id={`card-index-${person.id}`}
                          />
                        </div>
                      )}
                    </a>
                  </article>
                );
              })}
              {!visible.length && (
                <div className="empty-list">
                  <Search size={25} />
                  <h3>No matching profiles yet.</h3>
                  <p>This is a coverage gap, not evidence of silence.</p>
                  <button
                    className="button yellow"
                    onClick={() => contribute()}
                  >
                    Add a politician <Plus size={14} />
                  </button>
                </div>
              )}
            </div>
            {mobile && pages > 1 && (
              <nav className="pagination" aria-label="Politician list pages">
                <button
                  aria-label="Previous politicians"
                  disabled={currentPage === 1}
                  onClick={() => setPage(currentPage - 1)}
                >
                  <ChevronLeft size={17} />
                </button>
                <span>
                  Page {currentPage} of {pages}
                </span>
                <button
                  aria-label="Next politicians"
                  disabled={currentPage === pages}
                  onClick={() => setPage(currentPage + 1)}
                >
                  <ChevronRight size={17} />
                </button>
              </nav>
            )}
          </section>

          <section
            className="map-panel"
            id="explore"
            aria-labelledby="map-panel-title"
          >
            <div className="panel-heading">
              <h2 id="map-panel-title">Check your politicians</h2>
              <div className="region-field">
                <label className="sr-only" htmlFor="state-selector">
                  Choose a state or jurisdiction
                </label>
                <select
                  id="state-selector"
                  value={filters.region}
                  onChange={(event) =>
                    updateFilter("region", event.target.value)
                  }
                >
                  <option value="">All states + national</option>
                  <option value="US">National office</option>
                  {regionOptions.map(([id, name]) => (
                    <option value={id} key={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <StateMap
              selected={filters.region}
              counts={counts}
              onSelect={(value) => updateFilter("region", value)}
            />
          </section>
        </main>
        <div className="overview-footer">
          <span>
            {loadError
              ? `Community updates unavailable: ${loadError} Showing the source starter.`
              : `Initial source checks ${formatDate(starterData.meta.researchAsOf)} · Admission is not independent fact-checking.`}
          </span>
          <a href="#contribute">
            Help fill a gap <ArrowDown size={12} />
          </a>
        </div>
      </div>

      <Contributions
        defaultName={contributionName}
        reportId={reportId}
        requestId={contributionRequest}
        data={data}
      />
      <footer className="site-footer">
        <span>
          Liang's politician tracker · Not affiliated with the family or any
          public office.
        </span>
        <a href={REPO} target="_blank" rel="noopener noreferrer">
          Code, data & design on GitHub <ArrowUpRight size={13} />
        </a>
      </footer>

      {selectedPerson && (
        <ProfileDialog
          person={selectedPerson}
          data={data}
          onClose={closeProfile}
          returnFocus={profileTrigger.current}
          onContribute={(name) => contribute(name)}
          onReport={(id) => contribute(selectedPerson.name, id)}
        />
      )}
      {selectedId && !selectedPerson && (
        <div className="toast" role="status">
          That profile is not in this published dataset.{" "}
          <button onClick={closeProfile}>Close</button>
        </div>
      )}
      {modal === "about" && (
        <Modal title="What this record is for" onClose={() => setModal(null)}>
          <div className="about-copy">
            <p>
              Jacky Jie Cai Liang was a father, a chef and a New Yorker. He was
              assaulted on November 25, 2026, and died on December 4.{" "}
              <a
                href={
                  starterData.sources.find((source) => source.id === "ap-dec5")!
                    .url
                }
                target="_blank"
                rel="noopener noreferrer"
              >
                Read the AP reporting <ArrowUpRight size={12} />
              </a>
            </p>
            <h3>Public service, public accountability.</h3>
            <p>
              We respect non-politicians' freedom to remain silent, for whatever
              reason. We do not track non-politician civilians, even
              celebrities. We ask politicians for accountability because public
              service is their responsibility: a civic expectation, not a claim
              of a universal legal duty. No private contact details, harassment,
              ethnic blame or moral leaderboards belong here.
            </p>
            <h3>Missing research is not evidence of silence.</h3>
            <p>
              <strong>Documented response</strong> means a sourced statement,
              action or commitment is recorded.{" "}
              <strong>Not yet researched</strong> means no completed response
              search is documented here.{" "}
              <strong>No public response found</strong> requires a dated search
              scope, queries, checked sources and review window—and is not proof
              no response exists. <strong>Research incomplete</strong> means
              bounded checks were attempted but access or coverage gaps remain;
              it is not a negative finding.
            </p>
            <p>
              Event dates and article publication dates are different. Day-only
              records do not imply midnight. “Earliest documented here” does not
              mean “first response.” Office status is dated. Ancestry needs
              explicit biographical evidence, never a guess from name,
              appearance, party or caucus. Native Hawaiian / Pacific Islander
              identity is distinct from Asian descent.
            </p>
            <p>{starterData.meta.reviewNote}</p>
            <h3>Liang's Index</h3>
            <p>
              This is an editorial documented-record rating, not a finding about
              sincerity, intent or moral worth. Blue Liang dates start at 4,
              yellow at 3 and red at 2. Add 1 for a verified explicit justice,
              accountability or investigation request in any Liang response,
              including later follow-ups. Subtract 1 once for a verified
              personal Milwaukee response from December 11 through the stored
              evidence cutoff only when Liang is yellow, red or unrecorded. Only
              blue is exempt from this deduction; timing-unknown Liang responses
              are not automatically treated as late.
            </p>
            <p>
              Numeric scores stay within 1–5. Milwaukee-only evidence gives a
              provisional 1/5; neither case verified shows No record without a
              number. Undated-only Liang responses have no timing score. An
              asterisk means evidence is incomplete. Open a profile for the
              source-reviewed breakdown and exact cutoff; this is not a 24-hour
              test, a claim that someone never spoke or a comparison of victims'
              worth.
            </p>
            {starterData.meta.xAudit && (
              <p>
                The bounded X audit logged{" "}
                {starterData.meta.xAudit.personIds.length} retained
                source-history profiles and {starterData.meta.xAudit.accounts}{" "}
                source-backed account links, including profiles outside the
                current public list. It completed{" "}
                {starterData.meta.xAudit.fullTimelineReviews} full timeline
                reviews. Specific readable posts are retained, but blocked
                timelines and empty indexed searches are not evidence of
                silence.
              </p>
            )}
            <p>
              {totals.people} profiles and {totals.events} sourced entries are
              currently displayed. This is not exhaustive coverage. Inclusion is
              not evidence of wrongdoing or a different obligation.
            </p>
            <p>
              Forms stay folded until you choose one. No GitHub sign-in is
              needed. Visitors answer only name, position, what happened, when
              and one evidence link. Reports need no reaction date. Moderators
              verify and fill missing metadata before publication. Proposals and
              evidence links enter a nonpublic moderation queue. A shared code
              is checked on the server and gives moderators a short-lived
              session. Only approved datapoints become public. Reports do not
              automatically remove information. Corrections never overwrite an
              admitted record before approval. No IP votes or file uploads.
            </p>
            <p>
              Response formats distinguish social-media statements, re-shares,
              rallies, administrative work, family assistance and policy action.
              Format is not a judgment of sincerity. Existing statements stay
              unclassified unless supported evidence establishes a subtype;
              re-shared words are not automatically the politician's own
              remarks.
            </p>
            <p>
              Card timing uses December 4, 2026 (Liang's death) as the
              calendar-day reference: December 4 is the same day and December 5
              is one day later. Exact timestamps are converted to
              America/New_York. Day-only sources with an unverified timezone are
              labeled “Source date”; no New York midnight is invented. Blue
              means on/before December 4, yellow December 5–6, red December 7 or
              later, and black means no response recorded. This is the earliest
              evidence documented here, not a definitive first response or proof
              that someone never spoke.
            </p>
            <p>
              <a
                href={`${REPO}/blob/main/CONTRIBUTING.md`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Contribution & moderation guide
              </a>{" "}
              ·{" "}
              <a
                href={`${REPO}/blob/main/METHODOLOGY.md`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Full methodology
              </a>
            </p>
            <p className="small-note">
              Portrait supplied for this project by the site owner; source:
              Committee of 100. No Creative Commons license is claimed. Map:
              locally vendored us-atlas 3.0.1 (ISC), based on U.S. Census
              geography. No paid map API, tracking cookies or browser-only
              submission storage.
            </p>
          </div>
        </Modal>
      )}
    </>
  );
}
