import { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock3,
  FilePlus2,
  Flag,
  GitPullRequest,
  Link2,
  Send,
} from "lucide-react";
import { communityData } from "../lib/community-data";
import { contributionUrl, formatDate, identityLabels } from "../lib/tracker";
import type { Person } from "../lib/schema";
import type { PublicRecord } from "../../shared/submissions";
import { dataset as starterData } from "../lib/dataset";
import { regions } from "../lib/regions";

const REPO = "https://github.com/andyischaos/liang-politician-tracker";
const issueQueue = `${REPO}/issues?q=is%3Aissue+label%3Apending-review`;

export function Contributions({
  defaultName,
  reportId,
  people,
  records,
}: {
  defaultName: string;
  reportId: string;
  people: Person[];
  records: PublicRecord[];
}) {
  const [personId, setPersonId] = useState("");
  useEffect(() => {
    setPersonId(people.find((person) => person.name === defaultName)?.id ?? "");
  }, [defaultName, people]);
  const person = people.find((item) => item.id === personId);
  function link(kind: "response" | "politician" | "correction") {
    const url = new URL(contributionUrl(kind, person));
    if (person && kind !== "correction") {
      const office = person.offices[0];
      url.searchParams.set("office", office.title);
      url.searchParams.set("region", office.region);
      url.searchParams.set("profile_date", office.asOf);
      const source = starterData.sources.find(
        (item) => item.id === office.sourceIds[0],
      );
      if (source) url.searchParams.set("profile_source", source.url);
      const levels = {
        local: "Local",
        state: "State",
        federal: "Federal / national",
      };
      const statuses = {
        current: "In office",
        former: "Former office",
        candidate: "Campaigning",
        "past-candidate": "Past campaign",
        elected: "Elected, not yet seated",
        unverified: "Not yet verified",
      };
      url.searchParams.set("level", levels[office.level]);
      url.searchParams.set("office_status", statuses[office.status]);
      if (office.campaignYear)
        url.searchParams.set("campaign_year", String(office.campaignYear));
    }
    if (reportId)
      url.searchParams.set(
        kind === "response" ? "replaces" : "datapoint",
        reportId,
      );
    return url.href;
  }
  const [queueKind, setQueueKind] = useState("all");
  const pending = communityData.pending.filter(
    (item) => queueKind === "all" || item.kind === queueKind,
  );
  return (
    <section
      className="contributions-section"
      id="contribute"
      aria-labelledby="contribute-title"
    >
      <div className="section-title">
        <span className="eyebrow">Help build the record</span>
        <h2 id="contribute-title">Have a datapoint? Start here.</h2>
        <p>
          <strong>
            A free GitHub sign-in is required. No coding is needed.
          </strong>{" "}
          These guided forms open on GitHub; review and submit there to save
          your proposal.
        </p>
      </div>
      <div className="contribution-context">
        <label htmlFor="contribution-person">
          About a specific politician? <span>(optional)</span>
        </label>
        <select
          id="contribution-person"
          value={personId}
          onChange={(event) => setPersonId(event.target.value)}
        >
          <option value="">Add someone new / choose later</option>
          {people.map((person) => (
            <option value={person.id} key={person.id}>
              {person.name}
            </option>
          ))}
        </select>
        {reportId && (
          <span className="context-tag">Datapoint selected: {reportId}</span>
        )}
      </div>
      <div className="contribution-cards">
        <article>
          <Send size={23} />
          <h3>Submit a public response</h3>
          <p>
            Politician profile, what they said or did, the date and timezone,
            and public evidence links. Correct an existing datapoint in the same
            form.
          </p>
          <a
            className="button yellow"
            href={link("response")}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open the guided form <ArrowUpRight size={15} />
          </a>
        </article>
        <article>
          <FilePlus2 size={23} />
          <h3>Add a missing politician</h3>
          <p>
            Share a sourced office and jurisdiction. If response research is
            missing, we label it “Not yet researched”—not silence.
          </p>
          <a
            className="button outline"
            href={link("politician")}
            target="_blank"
            rel="noopener noreferrer"
          >
            Propose a profile <ArrowUpRight size={15} />
          </a>
        </article>
        <article>
          <Flag size={23} />
          <h3>Report a specific error</h3>
          <p>
            Point to one incorrect claim and explain the evidence. A report asks
            for review; it does not automatically remove accepted information.
          </p>
          <a
            className="button outline"
            href={link("correction")}
            target="_blank"
            rel="noopener noreferrer"
          >
            Request a correction <ArrowUpRight size={15} />
          </a>
        </article>
      </div>
      <div className="public-notice">
        <Link2 size={18} />
        <p>
          <strong>Submissions and evidence are public.</strong> Use source
          links, not image uploads. Do not include private contact details,
          minors' identities or graphic content. Nothing is admitted
          automatically, and opening a form does not submit it.
        </p>
      </div>

      <div
        className="pending-section"
        id="pending"
        aria-labelledby="pending-title"
      >
        <div className="queue-heading">
          <div>
            <span className="eyebrow">Public proposals, human review</span>
            <h2 id="pending-title">
              Pending pool <span>{communityData.pending.length}</span>
            </h2>
          </div>
          <a
            className="button outline"
            href={issueQueue}
            target="_blank"
            rel="noopener noreferrer"
          >
            View live GitHub queue <ArrowUpRight size={14} />
          </a>
        </div>
        <div className="queue-status">
          <span>Unverified proposals—not established facts.</span>
          <span>
            {communityData.syncedAt
              ? `Snapshot refreshed ${new Date(communityData.syncedAt).toLocaleString()}`
              : "No issue snapshot has been generated yet."}{" "}
            <a href={issueQueue} target="_blank" rel="noopener noreferrer">
              GitHub is the live source.
            </a>
          </span>
        </div>
        <label className="queue-filter">
          Show
          <select
            value={queueKind}
            onChange={(event) => setQueueKind(event.target.value)}
          >
            <option value="all">All proposals</option>
            <option value="response">Responses</option>
            <option value="profile">New profiles</option>
            <option value="correction">Error reports</option>
          </select>
        </label>
        {pending.length ? (
          <div className="pending-grid">
            {pending.map((item) => (
              <article className="pending-card" key={item.issueNumber}>
                <div className="pending-meta">
                  <span>
                    <Clock3 size={13} /> Pending · unverified
                  </span>
                  <a
                    href={item.issueUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    #{item.issueNumber} <ArrowUpRight size={12} />
                  </a>
                </div>
                <h3>
                  {item.proposal?.profile.name ??
                    item.report?.politician ??
                    item.title}
                </h3>
                {item.editedAfterReview && (
                  <p className="review-warning">
                    Edited after review. The previous admitted snapshot is
                    unchanged; this content needs a fresh decision.
                  </p>
                )}
                {item.proposal && (
                  <>
                    <p className="pending-office">
                      {item.proposal.profile.office} ·{" "}
                      {regions[item.proposal.profile.region]}
                    </p>
                    <small>
                      {identityLabels[item.proposal.profile.identityCategory]} ·
                      profile as of {formatDate(item.proposal.profile.asOf)}
                    </small>
                    {item.proposal.reaction ? (
                      <>
                        <h4>{item.proposal.reaction.title}</h4>
                        <p>{item.proposal.reaction.content}</p>
                        <small>
                          {formatDate(item.proposal.reaction.date)}
                          {item.proposal.reaction.time
                            ? ` · ${item.proposal.reaction.time} ${item.proposal.reaction.timeZone}`
                            : " · exact time not established"}
                        </small>
                        <p className="small-note">
                          {item.proposal.reaction.dateNote}
                        </p>
                        <a
                          className="text-link"
                          href={item.proposal.reaction.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Reaction evidence <ArrowUpRight size={12} />
                        </a>
                      </>
                    ) : (
                      <p>No response claim is made by this profile proposal.</p>
                    )}
                    <a
                      className="text-link"
                      href={item.proposal.profile.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Profile source <ArrowUpRight size={12} />
                    </a>
                  </>
                )}
                {item.report && (
                  <>
                    <p>{item.report.details}</p>
                    <small>Review target: {item.report.datapoint}</small>
                    <div className="source-chips">
                      {item.report.sourceUrls.map((url, index) => (
                        <a
                          href={url}
                          key={url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Evidence {index + 1} <ArrowUpRight size={11} />
                        </a>
                      ))}
                    </div>
                  </>
                )}
                {item.errors.length > 0 && (
                  <div className="review-warning">
                    <strong>Needs clarification before admission.</strong>
                    {item.errors.map((error) => (
                      <p key={error}>{error}</p>
                    ))}
                  </div>
                )}
                <a
                  className="pending-link"
                  href={item.issueUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Read the submission & discussion <ArrowRight size={14} />
                </a>
              </article>
            ))}
          </div>
        ) : (
          <div className="queue-empty">
            <Check size={24} />
            <h3>No pending proposals in this snapshot.</h3>
            <p>
              New issues appear after GitHub Actions refreshes the site, usually
              within a few minutes. The live GitHub queue is authoritative while
              a refresh is running.
            </p>
          </div>
        )}
        <details className="review-guide">
          <summary>
            <GitPullRequest size={16} /> How maintainer approval works
          </summary>
          <p>
            On a submission issue, a trusted repository maintainer comments{" "}
            <code>/approve</code> after checking the profile, sources and date
            precision. The workflow verifies their repository permission and
            saves an immutable snapshot of the exact reviewed body. Later edits
            go back to pending without silently changing that snapshot.
          </p>
          <p>
            Use <code>/reject reason</code> for an unsupported proposal,{" "}
            <code>/resolve reason</code> for a completed error report, and{" "}
            <code>/return-to-pending reason</code> for a disputed admitted
            community datapoint. Other accepted information is preserved.{" "}
            <a
              href={`${REPO}/blob/main/CONTRIBUTING.md`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Full review guide <ArrowUpRight size={12} />
            </a>
          </p>
          <p className="small-note">
            {records.filter((record) => record.state === "admitted").length}{" "}
            community datapoints are admitted. The sourced starting records are
            separately identified as initial assisted research, not
            crowd-verified data.
          </p>
        </details>
      </div>
    </section>
  );
}
