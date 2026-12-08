import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Info,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { dataset as starterData } from "./lib/dataset";
import { communityData } from "./lib/community-data";
import { mergedDataset } from "./lib/community-dataset";
import { regions } from "./lib/regions";
import {
  emptyFilters,
  eventsFor,
  filterPeople,
  formatDate,
  identityLabels,
  officeLabels,
  responseStatus,
  summarize,
  type Filters,
} from "./lib/tracker";
import { StateMap } from "./components/StateMap";
import { ProfileDialog } from "./components/ProfileDialog";
import { Contributions } from "./components/Contributions";

const REPO = "https://github.com/andyischaos/liang-politician-tracker";
const data = mergedDataset(starterData, communityData);
const totals = summarize(data);
const portraitSource =
  "https://www.committee100.org/wp-content/uploads/2026/12/Screenshot-2026-12-05-at-4.19.38-PM-1.png";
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
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [selectedId, setSelectedId] = useState(personHash);
  const [modal, setModal] = useState<"about" | "filters" | null>(null);
  const [contributionName, setContributionName] = useState("");
  const [reportId, setReportId] = useState("");
  const [page, setPage] = useState(1);
  const [mobile, setMobile] = useState(
    () => window.matchMedia("(max-width: 760px)").matches,
  );
  useEffect(() => {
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
    () =>
      filterPeople(data.people, filters, data).sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
    [filters],
  );
  const counts = useMemo(() => {
    const matches = filterPeople(data.people, { ...filters, region: "" }, data);
    const value: Record<string, number> = {};
    for (const person of matches)
      for (const region of new Set(
        person.offices
          .filter(
            (office) =>
              (!filters.level || office.level === filters.level) &&
              (!filters.officeStatus ||
                office.status === filters.officeStatus ||
                (filters.officeStatus === "candidate" &&
                  office.status === "past-candidate")),
          )
          .map((office) => office.region),
      )) {
        value[region] = (value[region] ?? 0) + 1;
      }
    return value;
  }, [filters]);
  const pageSize = 4;
  const pages = Math.max(1, Math.ceil(results.length / pageSize));
  const currentPage = Math.min(page, pages);
  const visible = mobile
    ? results.slice((currentPage - 1) * pageSize, currentPage * pageSize)
    : results;
  const selectedPerson = data.people.find((person) => person.id === selectedId);
  const activeFilters = Object.entries(filters).filter(
    ([key, value]) => key !== "query" && value,
  ).length;
  function contribute(name = "", id = "") {
    setContributionName(name);
    setReportId(id);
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
          <a className="brand" href="#top" aria-label="The Liang Record home">
            <span className="brand-symbol" aria-hidden="true">
              L<span>R</span>
            </span>
            <span>
              THE LIANG <b>RECORD</b>
              <small>PUBLIC SERVICE. PUBLIC ACCOUNTABILITY.</small>
            </span>
          </a>
          <nav aria-label="Main navigation">
            <button className="nav-link" onClick={() => setModal("about")}>
              <Info size={15} />
              <span>About</span>
            </button>
            <a className="nav-link queue-link" href="#pending">
              Pending{" "}
              <span className="count-badge">
                {communityData.pending.length}
              </span>
            </a>
            <a className="button yellow header-submit" href="#contribute">
              <Plus size={16} />
              <span>Submit a datapoint</span>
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
              <a
                href={portraitSource}
                target="_blank"
                rel="noopener noreferrer"
              >
                Photo: Committee of 100
              </a>
            </figcaption>
          </figure>
          <div className="purpose-copy">
            <span className="eyebrow">In memory of Jacky Jie Cai Liang</span>
            <h1>
              A public record of politicians’
              <br className="desktop-break" /> responses. Not assumptions.
            </h1>
            <p>
              Track sourced statements, actions and research gaps after Jacky
              Jie Cai Liang’s death.
            </p>
            <p className="civic-stance">
              <strong>Private people have the freedom to remain silent.</strong>{" "}
              We ask public officials for accountability because serving the
              public is their responsibility.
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
              <button
                className="icon-button"
                aria-label={`Open filters${activeFilters ? `, ${activeFilters} active` : ""}`}
                onClick={() => setModal("filters")}
              >
                <SlidersHorizontal size={17} />
                {activeFilters > 0 && (
                  <span className="filter-count">{activeFilters}</span>
                )}
              </button>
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
            <div className="list-context">
              <span role="status">
                {filters.region
                  ? regions[filters.region]
                  : "All states + national roles"}
              </span>
              {Object.values(filters).some(Boolean) ? (
                <button
                  className="text-link"
                  onClick={() => {
                    setFilters(emptyFilters);
                    setPage(1);
                  }}
                >
                  Clear filters <X size={11} />
                </button>
              ) : (
                <span>Source-linked · not exhaustive</span>
              )}
            </div>
            <div className="politician-list" aria-label="Politician records">
              {visible.map((person) => {
                const status = responseStatus(person.id, data);
                const events = eventsFor(person.id, data.events);
                const office =
                  person.offices.find(
                    (office) =>
                      (!filters.region || office.region === filters.region) &&
                      (!filters.level || office.level === filters.level) &&
                      (!filters.officeStatus ||
                        office.status === filters.officeStatus ||
                        (filters.officeStatus === "candidate" &&
                          office.status === "past-candidate")),
                  ) ?? person.offices[0];
                return (
                  <article className="politician-row" key={person.id}>
                    <a className="person-link" href={`#person=${person.id}`}>
                      <h3>{person.name}</h3>
                      <span>
                        {office.region === "US" ? "US" : office.region}{" "}
                        <ArrowUpRight size={13} />
                      </span>
                    </a>
                    <p className="person-office">{office.title}</p>
                    <div className="person-tags">
                      <span className="descent-tag">
                        {identityLabels[person.identity.category]}
                      </span>
                      <span className={`research-tag ${status}`}>
                        <i />
                        {status === "documented"
                          ? `${events.length} sourced ${events.length === 1 ? "entry" : "entries"}`
                          : status === "not-researched"
                            ? "Not yet researched"
                            : "No response found · reviewed"}
                      </span>
                    </div>
                    <span className="person-asof">
                      {officeLabels[office.status]} · as of{" "}
                      {formatDate(office.asOf)}
                    </span>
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
            <div className="panel-footnote">
              <strong>Missing research ≠ silence.</strong> Open a name for
              evidence and dates.
            </div>
          </section>

          <section
            className="map-panel"
            id="explore"
            aria-labelledby="map-panel-title"
          >
            <div className="panel-heading">
              <h2 id="map-panel-title">Explore the US</h2>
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
            <div className="map-footnote">
              Alaska & Hawaii are insets. DC, national and territorial roles are
              in the selector. Color shows coverage, not a rating.
            </div>
          </section>
        </main>
        <div className="overview-footer">
          <span>
            Source starter checked {formatDate(starterData.meta.researchAsOf)} ·
            Admission is not independent fact-checking.
          </span>
          <a href="#contribute">
            Help fill a gap <ArrowDown size={12} />
          </a>
        </div>
      </div>

      <Contributions
        defaultName={contributionName}
        reportId={reportId}
        people={data.people}
        records={communityData.records}
      />
      <footer className="site-footer">
        <span>
          The Liang Record · Not affiliated with the family or any public
          office.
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
      {modal === "filters" && (
        <Modal title="Filter the record" onClose={() => setModal(null)}>
          <div className="filter-grid">
            <label>
              Office level
              <select
                value={filters.level}
                onChange={(event) => updateFilter("level", event.target.value)}
              >
                <option value="">All levels</option>
                <option value="federal">Federal / national</option>
                <option value="state">State</option>
                <option value="local">Local</option>
              </select>
            </label>
            <label>
              Office status
              <select
                value={filters.officeStatus}
                onChange={(event) =>
                  updateFilter("officeStatus", event.target.value)
                }
              >
                <option value="">All statuses</option>
                <option value="current">In office (dated)</option>
                <option value="former">Former office</option>
                <option value="candidate">Active or past campaigns</option>
                <option value="elected">Elected, not seated</option>
                <option value="unverified">Office needs update</option>
              </select>
            </label>
            <label>
              Documented descent
              <select
                value={filters.identity}
                onChange={(event) =>
                  updateFilter("identity", event.target.value)
                }
              >
                <option value="">All backgrounds</option>
                <option value="asian">Asian descent, including mixed</option>
                <option value="nhpi">Native Hawaiian / Pacific Islander</option>
                <option value="non-asian">Non-Asian, documented</option>
                <option value="unverified">Not yet verified</option>
              </select>
            </label>
            <label>
              Response research
              <select
                value={filters.response}
                onChange={(event) =>
                  updateFilter("response", event.target.value)
                }
              >
                <option value="">All research states</option>
                <option value="documented">Documented response</option>
                <option value="not-researched">Not yet researched</option>
                <option value="no-response-found">
                  No response found after review
                </option>
              </select>
            </label>
          </div>
          <p className="small-note">
            Ancestry never changes an official's responsibility. Missing
            ancestry is not classified as non-Asian.
          </p>
          <button className="button yellow full" onClick={() => setModal(null)}>
            Show {results.length}{" "}
            {results.length === 1 ? "politician" : "politicians"}{" "}
            <ArrowRight size={15} />
          </button>
        </Modal>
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
              reason. We do not track private people, celebrities or relatives.
              We ask politicians for accountability because public service is
              their responsibility: a civic expectation, not a claim of a
              universal legal duty. No private contact details, harassment,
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
              no response exists.
            </p>
            <h3>Sources, dates and identities.</h3>
            <p>
              Event dates and article publication dates are different. Day-only
              records do not imply midnight. “Earliest documented here” does not
              mean “first response.” Office status is dated. Ancestry needs
              explicit biographical evidence, never a guess from name,
              appearance, party or caucus. Native Hawaiian / Pacific Islander
              identity is distinct from Asian descent.
            </p>
            <p>{starterData.meta.reviewNote}</p>
            <p>
              {totals.people} profiles and {totals.events} sourced entries are
              currently displayed. This is intentionally a small start, not
              exhaustive coverage; people can be included for public
              jurisdiction, leadership or a documented response. Inclusion is
              not evidence of wrongdoing or a different obligation.
            </p>
            <h3>Simple, public human review.</h3>
            <p>
              Contributors use guided GitHub Issue Forms. A free GitHub sign-in
              is required, not coding. Proposals enter the public pending pool.
              Only trusted maintainers can admit exact, reviewed content. Later
              issue edits require fresh review and cannot silently rewrite
              admitted records. Error reports do not automatically remove
              information. No IP voting, image uploads or separate backend.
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
