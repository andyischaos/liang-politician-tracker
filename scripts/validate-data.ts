import { dataset } from "../src/lib/dataset";
import { integrityErrors } from "../src/lib/integrity";
import { summarize } from "../src/lib/tracker";

const errors = integrityErrors(dataset);
if (errors.length) {
  console.error(errors.map((error) => `Data error: ${error}`).join("\n"));
  process.exitCode = 1;
} else {
  console.log("Data integrity OK:", JSON.stringify(summarize(dataset)));
}
