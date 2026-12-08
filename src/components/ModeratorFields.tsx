import type { ChangeEvent } from "react";
import { responseActions } from "../../shared/response-actions";
import { regions } from "../lib/regions";
import { hasAsianTag, identityLabels, officeLabels } from "../lib/tracker";
import type { ApprovalDraft } from "../lib/moderation-draft";
import type { Dataset } from "../lib/schema";

export function ModeratorFields({
  draft,
  data,
  onChange,
}: {
  draft: ApprovalDraft;
  data: Dataset;
  onChange: (draft: ApprovalDraft) => void;
}) {
  function field(key: keyof ApprovalDraft) {
    return {
      value: String(draft[key]),
      onChange: (
        event: ChangeEvent<
          HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
        >,
      ) => onChange({ ...draft, [key]: event.target.value }),
    };
  }
  return (
    <div className="moderator-enrichment">
      <h3>Moderator-only verification</h3>
      <p className="small-note">
        The visitor is not asked for these details. Verify missing metadata from
        sources; blank dates, state and ancestry are never fabricated to publish
        a form.
      </p>
      <label>
        Match a published politician, or create a new profile
        <select
          value={draft.politicianId}
          onChange={(event) => {
            const person = data.people.find(
              (person) => person.id === event.target.value,
            );
            const office = person?.offices[0];
            onChange(
              person && office
                ? {
                    ...draft,
                    politicianId: person.id,
                    showAsianTag: hasAsianTag(person),
                    name: person.name,
                    office: office.title,
                    region: office.region,
                    level: office.level,
                    officeStatus: office.status,
                    asOf: office.asOf,
                    sourceUrl:
                      data.sources.find(
                        (source) => source.id === office.sourceIds[0],
                      )?.url ?? "",
                    identityCategory: person.identity.category,
                    heritage: person.identity.heritage,
                    identitySourceUrl:
                      data.sources.find(
                        (source) => source.id === person.identity.sourceIds[0],
                      )?.url ?? "",
                    inclusion: person.inclusion,
                  }
                : {
                    ...draft,
                    politicianId: event.target.value,
                    showAsianTag: false,
                  },
            );
          }}
        >
          <option value="">New politician—verify the profile below</option>
          {data.people.map((person) => (
            <option value={person.id} key={person.id}>
              {person.name}
            </option>
          ))}
        </select>
      </label>
      <label className="checkbox-field">
        <input
          type="checkbox"
          checked={draft.showAsianTag}
          onChange={(event) =>
            onChange({ ...draft, showAsianTag: event.target.checked })
          }
        />
        Show Asian tag
      </label>
      <div className="moderator-field-grid">
        <label>
          Verified public name
          <input {...field("name")} />
        </label>
        <label>
          Verified position
          <input {...field("office")} />
        </label>
        <label>
          Represented state or jurisdiction
          <select {...field("region")}>
            <option value="">Verify and choose a jurisdiction</option>
            <option value="US">National office</option>
            {Object.entries(regions)
              .filter(([id]) => id !== "US")
              .map(([id, name]) => (
                <option value={id} key={id}>
                  {name}
                </option>
              ))}
          </select>
        </label>
        <label>
          Office level
          <select {...field("level")}>
            <option value="">Verify and choose an office level</option>
            <option value="federal">Federal / national</option>
            <option value="state">State</option>
            <option value="local">Local</option>
          </select>
        </label>
        <label>
          Office status
          <select {...field("officeStatus")}>
            {Object.entries(officeLabels).map(([id, name]) => (
              <option value={id} key={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Office information accurate as of
          <input type="date" {...field("asOf")} />
        </label>
        <label>
          Office / profile evidence URL
          <input type="url" {...field("sourceUrl")} />
        </label>
        {["candidate", "past-candidate"].includes(draft.officeStatus) && (
          <label>
            Campaign election year
            <input type="number" {...field("campaignYear")} />
          </label>
        )}
        <label>
          Verified ancestry classification
          <select {...field("identityCategory")}>
            {Object.entries(identityLabels).map(([id, label]) => (
              <option value={id} key={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Documented heritage
          <input {...field("heritage")} />
        </label>
        <label>
          Ancestry evidence URL (required for a supported label)
          <input type="url" {...field("identitySourceUrl")} />
        </label>
        <label className="moderator-wide">
          Reason for including the public official
          <textarea rows={2} {...field("inclusion")} />
        </label>
      </div>
      <label className="checkbox-field">
        <input
          type="checkbox"
          checked={draft.profileOnly}
          onChange={(event) =>
            onChange({ ...draft, profileOnly: event.target.checked })
          }
        />
        Publish profile information only—no response claim.
      </label>
      {!draft.profileOnly && (
        <>
          <fieldset className="moderator-action-fields">
            <legend>Source-supported response categories</legend>
            <p className="small-note">
              Describe observable format, not sincerity or motive. Keep “Public
              statement / condolences” when the subtype is unclassified. A
              re-share needs evidence of this politician's own re-share; quoted
              text is not automatically their original statement.
            </p>
            <div className="action-choice-grid">
              {responseActions.map((action) => (
                <label key={action.id}>
                  <input
                    type="checkbox"
                    checked={draft.actions.includes(action.id)}
                    onChange={(event) =>
                      onChange({
                        ...draft,
                        actions: event.target.checked
                          ? [...draft.actions, action.id]
                          : draft.actions.filter((id) => id !== action.id),
                      })
                    }
                  />
                  {action.label}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="moderator-field-grid">
            <label>
              Statement, completed action or commitment?
              <select {...field("kind")}>
                <option value="">Verify the evidence and choose</option>
                <option value="statement">Public statement</option>
                <option value="action">Documented action</option>
                <option value="commitment">
                  Announced commitment—not completed
                </option>
              </select>
            </label>
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={draft.publicStatement}
                onChange={(event) =>
                  onChange({ ...draft, publicStatement: event.target.checked })
                }
              />
              The cited evidence includes explicit public remarks (counts on the
              spoken-up map).
            </label>
            <label className="moderator-wide">
              Published response title
              <input {...field("title")} />
            </label>
            <label className="moderator-wide">
              Published factual detail
              <textarea rows={3} {...field("content")} />
            </label>
            <label>
              Verified reaction date
              <input type="date" {...field("date")} />
            </label>
            <label>
              Day-only date basis
              <select {...field("dateBasis")}>
                <option value="source-date">
                  Source calendar date; New York date not established
                </option>
                <option value="new-york">
                  Verified New York calendar date
                </option>
              </select>
            </label>
            <label>
              Verified exact time (leave blank if unknown)
              <input type="time" {...field("time")} />
            </label>
            <label>
              Source timezone (required only for exact time)
              <input placeholder="America/New_York" {...field("timeZone")} />
            </label>
            <label className="moderator-wide">
              Date and precision notes
              <textarea rows={2} {...field("dateNote")} />
            </label>
            <label className="moderator-wide">
              Verified reaction evidence URL
              <input type="url" {...field("reactionSource")} />
            </label>
            <label className="moderator-wide">
              Correct one admitted reaction, if applicable
              <select {...field("replacesId")}>
                <option value="">
                  New reaction—leave existing information unchanged
                </option>
                {data.events
                  .filter((event) => event.personId === draft.politicianId)
                  .map((event) => (
                    <option
                      value={event.communityId ?? event.id}
                      key={event.id}
                    >
                      {event.title}
                    </option>
                  ))}
              </select>
            </label>
          </div>
        </>
      )}
    </div>
  );
}
