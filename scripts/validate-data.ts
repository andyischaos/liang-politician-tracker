import { dataset } from "../src/lib/dataset";
import { integrityErrors } from "../src/lib/integrity";
import { summarize } from "../src/lib/tracker";
import { communityData } from "../src/lib/community-data";
import { exactTime } from "./review-model";
import { regions } from "../src/lib/regions";

const errors = integrityErrors(dataset);
const recordIds = new Set<string>();
const activeIssues = new Set<number>();
for (const record of communityData.records) {
  if (recordIds.has(record.id))
    errors.push(`Duplicate community record ID: ${record.id}`);
  recordIds.add(record.id);
  if (!(record.profile.region in regions))
    errors.push(`${record.id}: unknown jurisdiction`);
  if (record.occurredAt !== exactTime(record))
    errors.push(`${record.id}: timestamp and supplied timezone disagree`);
  if (record.profile.asOf > record.reviewedAt.slice(0, 10))
    errors.push(`${record.id}: future profile date`);
  if (record.state === "admitted") {
    if (activeIssues.has(record.issueNumber))
      errors.push(
        `Issue ${record.issueNumber} has multiple admitted revisions`,
      );
    activeIssues.add(record.issueNumber);
  }
}
for (const id of communityData.replacedStarterEventIds) {
  if (!dataset.events.some((event) => event.id === id))
    errors.push(`Unknown replaced starter event: ${id}`);
}
if (errors.length) {
  console.error(errors.map((error) => `Data error: ${error}`).join("\n"));
  process.exitCode = 1;
} else {
  console.log("Data integrity OK:", JSON.stringify(summarize(dataset)));
}
