import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { indexEvidenceSchema } from "../src/lib/schema";

const indexEvidence = indexEvidenceSchema.parse(
  JSON.parse(
    readFileSync(
      new URL("../data/index-evidence.json", import.meta.url),
      "utf8",
    ),
  ),
);

const currentCutoffLabel = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
}).format(new Date(indexEvidence.rules!.cutoff));

for (const width of [390, 1280]) {
  test(`supplemental personal comparisons preserve an unknown response day at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route("http://127.0.0.1:8787/v1/public", (route) =>
      route.fulfill({ json: { records: [], suppressedStarterIds: [] } }),
    );
    await page.goto("./#person=mary-sheffield");
    const dialog = page.getByRole("dialog");
    const details = dialog.locator(".liang-index-details");
    await expect(details.locator(".record-heading strong")).toHaveText("1/5");
    await expect(dialog.locator(".timeline-entry")).toHaveCount(0);
    await expect(details).toContainText("Documented by Dec 13, 2026");
    await expect(details).toContainText("Exact response day and time unknown");
    await expect(details).toContainText(
      "Separate police patrol statements are not credited to her",
    );
    await expect(details).toContainText(indexEvidence.note!);
    await page.keyboard.press("Escape");
    await page.getByLabel("Search politicians or offices").fill("Parker");
    const card = page.locator(".politician-row");
    await expect(card.locator(".response-badge")).toHaveText(
      "No response recorded",
    );
    await expect(card.locator(".liang-index-badge strong")).toHaveText("1/5*");
    await card.locator("a.politician-card").click();
    await expect(dialog.locator(".timeline-entry")).toHaveCount(0);
    await expect(details).toContainText("6:00 PM CST");
    await expect(details).toContainText(currentCutoffLabel);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}

for (const width of [390, 1280]) {
  test(`native follow-ups retain source precision and mayoral authorship at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route("http://127.0.0.1:8787/v1/public", (route) =>
      route.fulfill({ json: { records: [], suppressedStarterIds: [] } }),
    );
    await page.goto("./#person=katie-wilson");
    const dialog = page.getByRole("dialog");
    await expect(dialog.locator(".timeline-entry")).toHaveCount(1);
    await expect(dialog.locator(".timeline-entry")).toContainText(
      "do not establish her attendance",
    );
    await expect(
      dialog.locator(".liang-index-details .record-heading strong"),
    ).toHaveText("2/5");
    await expect(dialog.locator(".liang-index-details")).toContainText(
      "+1 point",
    );
    await expect(dialog.locator(".liang-index-details")).toContainText(
      "−1 point",
    );
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    const search = page.getByLabel("Search politicians or offices");
    await search.fill("Karen Bass");
    await page.locator("a.politician-card").click();
    await expect(dialog.locator("#profile-name")).toHaveText("Karen Bass");
    await expect(dialog).toContainText("Former office");
    await expect(dialog.locator(".timeline-entry")).toHaveCount(0);
    await expect(
      dialog.locator(".liang-index-details .record-heading strong"),
    ).toHaveText("1/5");
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await search.fill("Nithya Raman");
    await expect(page.locator(".liang-index-badge strong")).toHaveText(
      "No record",
    );
    await page.locator("a.politician-card").click();
    await expect(dialog.locator("#profile-name")).toHaveText("Nithya Raman");
    await expect(dialog.locator(".timeline-entry")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await search.fill("Michelle Wu");
    await expect(page.locator(".politician-row h3")).toContainText(
      "Michelle Wu",
    );
    await expect(page.locator(".liang-index-badge strong")).toHaveText("2/5");
    await page.locator("a.politician-card").click();
    await expect(dialog.locator("#profile-name")).toContainText("Michelle Wu");
    await expect(dialog.locator(".timeline-entry")).toHaveCount(1);
    await expect(dialog.locator(".timeline-entry")).toContainText(
      "not a specific prosecutorial demand",
    );
    await expect(dialog.locator(".liang-index-details")).toContainText(
      "NBC Boston directly quotes Wu",
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}

for (const width of [390, 1280]) {
  test(`SF legislation distinguishes a vote from sponsorship and preserves both introduction contexts at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route("http://127.0.0.1:8787/v1/public", (route) =>
      route.fulfill({ json: { records: [], suppressedStarterIds: [] } }),
    );
    await page.goto("./#person=connie-chan");
    const dialog = page.getByRole("dialog");
    await expect(dialog.locator(".timeline-entry")).toHaveCount(1);
    await expect(dialog.locator(".timeline-entry .statement-note")).toHaveCount(
      0,
    );
    await expect(
      dialog.locator(".liang-index-details .record-heading strong"),
    ).toHaveText("2/5");
    await expect(dialog.locator(".liang-index-details")).toContainText(
      "0 points",
    );
    await expect(dialog).toContainText(
      "later mayoral approval is not established",
    );
    await page.keyboard.press("Escape");
    await page.getByLabel("Search politicians or offices").fill("Matt Dorsey");
    const card = page.locator(".politician-row");
    await expect(card.locator(".liang-index-badge strong")).toHaveText("3/5*");
    await card.locator("a.politician-card").click();
    await expect(dialog.locator(".timeline-entry")).toHaveCount(2);
    await expect(dialog.locator(".timeline-entry .statement-note")).toHaveCount(
      0,
    );
    await expect(dialog.locator(".liang-index-details")).toContainText(
      "+1 point",
    );
    await page.goto("./#person=alan-wong");
    await expect(dialog.locator(".timeline-entry")).toHaveCount(3);
    const introduction = dialog.locator(".timeline-entry").filter({
      has: page.getByRole("heading", {
        name: "Proposed a Liang memorial resolution and requested support",
        exact: true,
      }),
    });
    await expect(introduction.locator(":scope > p.small-note")).toHaveCount(2);
    await expect(introduction).toContainText(
      "Wong's existing introduction/remarks record is retained, not duplicated",
    );
    await expect(
      introduction.locator('a[href$="53729/captions.vtt"]').first(),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}

for (const width of [390, 1280]) {
  test(`Index uses reviewed evidence, a fixed cutoff and distinct missing/timing states at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route("http://127.0.0.1:8787/v1/public", (route) =>
      route.fulfill({ json: { records: [], suppressedStarterIds: [] } }),
    );
    await page.goto("./");
    const intro = page.getByRole("region", {
      name: "Liang's Index (1–5)",
      exact: true,
    });
    await expect(intro).toBeVisible();
    await expect(intro).toContainText("earliest documented response timing");
    await expect(intro).toContainText("blue is exempt");
    await page
      .getByRole("button", {
        name: "Liang's Index rules and sources",
        exact: true,
      })
      .click();
    await expect(page.getByRole("dialog")).toContainText("Only blue is exempt");
    await page.keyboard.press("Escape");
    const search = page.getByLabel("Search politicians or offices");
    const card = page.locator(".politician-row");
    const dialog = page.getByRole("dialog");
    await search.fill("Elizabeth Warren");
    await expect(card.locator(".liang-index-badge strong")).toHaveText("2/5*");
    await expect(card.locator("time")).toHaveText("8 days after Liang’s death");
    await card.locator("a.politician-card").click();
    const details = dialog.locator(".liang-index-details");
    await expect(details).toContainText("2/5");
    await expect(details).toContainText("+1 point");
    await expect(details).toContainText("−1 point");
    await expect(details).toContainText("not a 24-hour test");
    await expect(details).toContainText("Only blue is exempt");
    await expect(details).toContainText("Evidence cutoff:");
    await expect(details).toContainText("editorial assessment");
    await expect(dialog.locator(".timeline-entry")).toHaveCount(1);
    await expect(dialog.locator(".timeline-entry")).not.toContainText(
      "Addressed the Milwaukee shooting",
    );
    await details
      .getByText("Source-reviewed content support", { exact: true })
      .click();
    await expect(details).toContainText("bring about justice for Jacky");
    await page.keyboard.press("Escape");

    await search.fill("Katherine Clark");
    await expect(card.locator(".liang-index-badge strong")).toHaveText("2/5");
    await expect(card.locator("time")).toHaveText("3 days after Liang’s death");
    await card.locator("a.politician-card").click();
    await expect(dialog.locator(".timeline-entry")).toHaveCount(2);
    await expect(dialog.locator(".liang-index-details")).toContainText(
      "11:03 PM CST",
    );
    await page.keyboard.press("Escape");

    await search.fill("Marilyn Strickland");
    await expect(card.locator(".response-badge")).toHaveText(
      "No response recorded",
    );
    await expect(card.locator(".liang-index-badge strong")).toHaveText(
      "No record",
    );
    await card.locator("a.politician-card").click();
    await expect(dialog.locator(".liang-index-details")).toContainText(
      "No response recorded for either case as of",
    );
    await expect(dialog.locator(".timeline-entry")).toHaveCount(0);
    await page.keyboard.press("Escape");

    await search.fill("Antonio Reynoso");
    await expect(card.locator(".response-badge")).toHaveText("Responded");
    await expect(card.locator(".response-timing-label")).toHaveText(
      "Date unknown",
    );
    await expect(card.locator(".liang-index-badge strong")).toHaveText("—");
    await card.locator("a.politician-card").click();
    await expect(dialog.locator(".liang-index-details")).toContainText(
      "Not enough evidence",
    );
    await expect(dialog.locator(".liang-index-details")).toContainText(
      "not classified as slow or absent",
    );
    await page.keyboard.press("Escape");

    await search.fill("Michelle Wu");
    await expect(card.locator(".response-badge")).toHaveText("Responded");
    await card.locator("a.politician-card").click();
    await expect(dialog.locator(".timeline-entry")).toHaveCount(1);
    await dialog.getByText("Correction history", { exact: true }).click();
    await expect(dialog).toContainText(
      "The announcement itself is not disputed",
    );
    await page.keyboard.press("Escape");
    await search.fill("Alexandria Ocasio-Cortez");
    await expect(card.locator(".liang-index-badge strong")).toHaveText("1/5");
    await card.locator("a.politician-card").click();
    await expect(dialog.locator(".liang-index-details")).toContainText(
      "0 points",
    );
    await expect(dialog.locator(".liang-index-details")).toContainText(
      "−1 point",
    );
    await expect(dialog.locator(".liang-index-details")).toContainText(
      "Only blue is exempt",
    );
    await page.keyboard.press("Escape");
    await search.fill("Karen Bass");
    await expect(card.locator(".response-badge")).toHaveText(
      "No response recorded",
    );
    await expect(card.locator(".liang-index-badge strong")).toHaveText("1/5*");
    await expect(card.locator("time")).toHaveCount(0);
    await card.locator("a.politician-card").click();
    await expect(dialog.locator(".timeline-entry")).toHaveCount(0);
    await expect(dialog.locator(".liang-index-details")).toContainText(
      "Milwaukee response verified; no Liang response recorded as of",
    );
    await page.keyboard.press("Escape");
    await search.fill("Kathy Hochul");
    await expect(card.locator(".liang-index-badge strong")).toHaveText("5/5");
    await card.locator("a.politician-card").click();
    await expect(dialog.locator(".liang-index-details")).toContainText(
      "No deduction",
    );
    await expect(dialog.locator(".liang-index-details")).toContainText(
      "Milwaukee",
    );
    await page.keyboard.press("Escape");
    await search.fill("Tammy Duckworth");
    await expect(card.locator(".liang-index-badge strong")).toHaveText("2/5");
    await card.locator("a.politician-card").click();
    await expect(dialog.locator(".liang-index-details")).toContainText(
      "−1 point",
    );
    await expect(dialog.locator(".timeline-entry time")).toHaveAttribute(
      "datetime",
      "2026-12-05T14:17:42.000Z",
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}

for (const width of [360, 390]) {
  test(`front-page Index explanation stays between purpose and list at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("./");
    const positions = await page.evaluate(() =>
      [
        '[data-testid="purpose"]',
        ".index-intro",
        ".politician-panel",
        ".map-panel",
        "#contribute",
      ].map((selector) => {
        const box = document.querySelector(selector)!.getBoundingClientRect();
        return {
          selector,
          top: box.top + scrollY,
          bottom: box.bottom + scrollY,
        };
      }),
    );
    for (let index = 1; index < positions.length; index++)
      expect(positions[index - 1].bottom).toBeLessThanOrEqual(
        positions[index].top,
      );
    for (const name of ["Submit a data point", "Report a specific error"])
      await expect(
        page.getByRole("button", { name, exact: true }),
      ).toHaveAttribute("aria-expanded", "false");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}

for (const width of [390, 1280]) {
  test(`Boston incoming officials retain elected status and attendance-only Index evidence at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route("http://127.0.0.1:8787/v1/public", (route) =>
      route.fulfill({ json: { records: [], suppressedStarterIds: [] } }),
    );
    await page.goto("./");
    const search = page.getByLabel("Search politicians or offices");
    for (const person of [
      { name: "Dan Koh", district: "MA-06", slug: "Dan-Koh", earlier: true },
      {
        name: "Leila Bhatti Migliorelli",
        district: "32nd Middlesex",
        slug: "Leila-Bhatti-Migliorelli",
        earlier: false,
      },
      {
        name: "Ravi Simon",
        district: "13th Middlesex",
        slug: "Ravi-Simon",
        earlier: false,
      },
    ]) {
      await search.fill(person.name);
      const card = page.locator(".politician-row");
      await expect(card).toHaveCount(1);
      await expect(card.locator(".response-badge")).toHaveText("Responded");
      await expect(card.locator(".person-office")).toContainText(
        person.district,
      );
      await expect(card.locator(".liang-index-badge strong")).toHaveText(
        person.earlier ? "3/5*" : "2/5*",
      );
      await expect(card.locator("time")).toHaveText(
        person.earlier
          ? "3 days after Liang’s death"
          : "8 days after Liang’s death",
      );
      await card.locator("a.politician-card").click();
      const dialog = page.getByRole("dialog");
      await expect(dialog.locator(".timeline-entry")).toHaveCount(
        person.earlier ? 2 : 1,
      );
      const attendance = dialog.locator(".timeline-entry").filter({
        has: page.getByRole("heading", {
          name: "Attended the completed Boston memorial vigil",
          exact: true,
        }),
      });
      await expect(attendance.locator("time")).toHaveAttribute(
        "datetime",
        "2026-12-12",
      );
      await expect(attendance.locator(".statement-note")).toHaveCount(0);
      await dialog.locator(".office-details summary").click();
      await expect(dialog.locator(".office-record")).toContainText(
        "Elected, not yet seated",
      );
      await expect(
        dialog.locator(
          `.office-record a[href="https://electionstats.state.ma.us/candidates/view/${person.slug}"]`,
        ),
      ).toHaveCount(1);
      await expect(dialog.locator(".liang-index-details")).toContainText(
        person.earlier ? "+1 point" : "+0 points",
      );
      await expect(dialog.locator(".liang-index-details")).toContainText(
        "No deduction",
      );
      await expect(dialog.locator(".liang-index-details")).toContainText(
        "*Provisional",
      );
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.keyboard.press("Escape");
      expect(
        await page
          .getByTestId("state-map")
          .locator("path[data-statement-count]")
          .evaluateAll(
            (paths, maximum) =>
              paths.every(
                (path) =>
                  Number(path.getAttribute("data-statement-count")) <= maximum,
              ),
            person.earlier ? 1 : 0,
          ),
      ).toBe(true);
    }
  });
}
