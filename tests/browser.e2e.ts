import { expect, test, devices, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir } from "node:fs/promises";
import { readFileSync } from "node:fs";
import {
  eventSchema,
  indexEvidenceSchema,
  personSchema,
} from "../src/lib/schema";
import {
  emptyFilters,
  filterPeople,
  hasAsianTag,
  hasDocumentedResponse,
  isInPublicDirectory,
} from "../src/lib/tracker";
import path from "node:path";
const readData = (file: string): unknown =>
  JSON.parse(readFileSync(new URL(`../data/${file}`, import.meta.url), "utf8"));
const starterPeople = personSchema.array().parse(
  ["people.json", "people-extra.json", "people-ny.json"].flatMap((file) => {
    const rows = readData(file);
    if (!Array.isArray(rows)) throw new Error(`Expected an array in ${file}`);
    return rows;
  }),
);
const starterEvents = eventSchema.array().parse(
  ["events.json", "events-ny.json", "events-x.json"].flatMap((file) => {
    const rows = readData(file);
    if (!Array.isArray(rows)) throw new Error(`Expected an array in ${file}`);
    return rows;
  }),
);
const starterContext = {
  events: starterEvents,
  reviews: [],
  indexEvidence: indexEvidenceSchema.parse(readData("index-evidence.json")),
};
const starterCount = starterPeople.filter((person) =>
  isInPublicDirectory(person, starterContext),
).length;
const starterOrdered = filterPeople(
  starterPeople,
  emptyFilters,
  starterContext,
);
const starterNYStatements = starterOrdered.filter(
  (person) =>
    person.offices.some((office) => office.region === "NY") &&
    starterEvents.some(
      (event) =>
        event.personId === person.id &&
        event.sourceIds.length > 0 &&
        (event.publicStatement ?? event.kind === "statement"),
    ),
).length;
const starterUnrecorded = starterPeople.filter(
  (person) =>
    isInPublicDirectory(person, starterContext) &&
    !hasDocumentedResponse(person.id, { events: starterEvents }),
);
async function twoCardGeometry(page: Page) {
  const measured = await page.locator(".politician-panel").evaluate((panel) => {
    const box = (element: Element) => {
      const rect = element.getBoundingClientRect();
      return {
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
        bottom: rect.bottom,
      };
    };
    const list = panel.querySelector<HTMLElement>(".politician-list")!;
    return {
      panel: box(panel),
      list: box(list),
      scrollTop: list.scrollTop,
      viewportHeight: innerHeight,
      cards: [...list.querySelectorAll(".politician-row")]
        .slice(0, 2)
        .map((row) => {
          const status = row.querySelector(".response-badge")!;
          const action = row.querySelector(".card-action-summary > span");
          const timing = row.querySelector(".card-response-timing")!;
          const timingBox = box(timing);
          const hit = document.elementFromPoint(
            timingBox.x + timingBox.width / 2,
            timingBox.y + timingBox.height / 2,
          );
          return {
            name: row.querySelector("h3")!.textContent,
            ...box(row),
            timing: timingBox,
            timingUnoccluded: hit?.closest(".politician-row") === row,
            status: box(status),
            firstAction: action ? box(action) : null,
            nameFont: parseFloat(
              getComputedStyle(row.querySelector("h3")!).fontSize,
            ),
            officeFont: parseFloat(
              getComputedStyle(row.querySelector(".person-office")!).fontSize,
            ),
          };
        }),
    };
  });
  expect(measured.cards).toHaveLength(2);
  expect(measured.scrollTop).toBe(0);
  const bottom = Math.min(measured.list.bottom, measured.viewportHeight);
  expect(measured.panel.bottom - measured.list.bottom).toBeLessThanOrEqual(2);
  for (const card of measured.cards) {
    expect(card.y, card.name ?? "card").toBeGreaterThanOrEqual(measured.list.y);
    expect(card.bottom, card.name ?? "card").toBeLessThanOrEqual(bottom);
    expect(card.timing.bottom, card.name ?? "card").toBeLessThanOrEqual(bottom);
    expect(card.timingUnoccluded, card.name ?? "card").toBe(true);
    expect(card.nameFont).toBeGreaterThanOrEqual(17);
    expect(card.officeFont).toBeGreaterThanOrEqual(13);
    if (card.firstAction)
      expect(Math.abs(card.status.y - card.firstAction.y)).toBeLessThan(1);
  }
  return measured;
}
for (const viewport of [
  { width: 1280, height: 720 },
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
]) {
  test(`desktop first viewport contains purpose, portrait, map and two complete cards at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("./");
    await expect(page.locator(".politician-row")).toHaveCount(starterCount);
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    await expect(page).toHaveTitle("Liang's politician tracker");
    await expect(page.locator("h1")).toHaveText(
      "A public record of politicians’ responses on the murder of Jacky Jie Cai Liang",
    );
    await expect(page.locator(".civic-stance strong")).toHaveText(
      "We ask public officials for accountability because serving the public is their responsibility.",
    );
    await expect(page.locator(".portrait figcaption")).toContainText(
      "In loving memory",
    );
    expect(
      await page
        .locator(".portrait img")
        .evaluate((image) => image.getBoundingClientRect().width),
    ).toBeGreaterThan(150);
    const portrait = page.getByAltText("Portrait of Jacky Jie Cai Liang");
    await expect(portrait).toBeVisible();
    expect(
      await portrait.evaluate(
        (node) =>
          node instanceof HTMLImageElement &&
          node.complete &&
          node.naturalWidth === 798,
      ),
    ).toBe(true);
    await expect(
      page.getByRole("region", { name: "Check your politicians", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("group", {
        name: "Check your politicians by U.S. state",
        exact: true,
      }),
    ).toBeVisible();
    for (const selector of [
      '[data-testid="purpose"]',
      ".index-intro",
      ".portrait",
      ".map-panel",
      ".politician-panel",
      ".politician-row:first-child",
    ]) {
      const box = await page.locator(selector).boundingBox();
      expect(box, selector).not.toBeNull();
      expect(box!.y, selector).toBeGreaterThanOrEqual(0);
      expect(box!.y + box!.height, selector).toBeLessThanOrEqual(
        viewport.height + 1,
      );
    }
    await expect(
      page.getByRole("region", { name: "Liang's Index (1–5)", exact: true }),
    ).toContainText("editorial rating");
    await expect(page.locator(".index-intro")).toContainText("blue is exempt");
    if (process.env.ARTIFACT_DIR) {
      await mkdir(process.env.ARTIFACT_DIR, { recursive: true });
      await page.screenshot({
        path: path.join(
          process.env.ARTIFACT_DIR,
          `tracker-desktop-${viewport.width}.png`,
        ),
      });
    }
    const initial = await twoCardGeometry(page);
    console.log(
      JSON.stringify({
        viewport,
        variant: "default",
        panel: initial.panel,
        list: initial.list,
        cardBottoms: initial.cards.map((card) => card.bottom),
        twoCompleteCards: true,
      }),
    );
    for (const variant of [
      "asian",
      "responded",
      "both",
      "unrecorded",
      "asian-unrecorded",
      "assembly",
    ] as const) {
      const clear = page.getByRole("button", {
        name: "Clear filters",
        exact: true,
      });
      if (await clear.count()) await clear.click();
      if (
        variant === "asian" ||
        variant === "both" ||
        variant === "asian-unrecorded"
      )
        await page
          .getByRole("button", { name: "Asian only", exact: true })
          .click();
      if (variant === "responded" || variant === "both")
        await page
          .getByRole("button", { name: "Responded only", exact: true })
          .click();
      if (variant === "unrecorded" || variant === "asian-unrecorded")
        await page
          .getByRole("button", { name: "No Response only", exact: true })
          .click();
      if (variant === "assembly")
        await page.getByLabel("Search politicians or offices").fill("Assembly");
      const measured = await twoCardGeometry(page);
      console.log(
        JSON.stringify({
          viewport,
          variant,
          panel: measured.panel,
          list: measured.list,
          cardBottoms: measured.cards.map((card) => card.bottom),
          twoCompleteCards: true,
        }),
      );
    }
  });
}
test("requested helper copy is removed without leaving empty panel tracks or About headings", async ({
  page,
}) => {
  await page.goto("./");
  await expect(page.locator(".panel-footnote, .map-footnote")).toHaveCount(0);
  const map = await page.locator(".map-panel").boundingBox();
  const drawing = await page.locator(".map-shell").boundingBox();
  expect(
    map!.y + map!.height - drawing!.y - drawing!.height,
  ).toBeLessThanOrEqual(2);
  await page.getByRole("button", { name: "About", exact: true }).click();
  const dialog = page.getByRole("dialog");
  for (const name of [
    "Sources, dates and identities.",
    "Direct forms, nonpublic review.",
  ]) {
    await expect(
      dialog.getByRole("heading", { name, exact: true }),
    ).toHaveCount(0);
  }
  await expect(dialog).toContainText(
    "Event dates and article publication dates are different",
  );
  await expect(dialog).toContainText("Only approved datapoints become public");
});
test("map zoom, keyboard state alternative, reset, filters and deep-linked source profiles work", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    if (
      response.status() === 404 &&
      response.url().startsWith("http://127.0.0.1:4173")
    )
      errors.push(response.url());
  });
  await page.goto("./");
  const map = page.getByTestId("state-map");
  await expect(map.locator("path[role=button]")).toHaveCount(51);
  await page.getByRole("button", { name: "Zoom in", exact: true }).click();
  await expect
    .poll(async () => Number(await map.getAttribute("data-zoom")))
    .toBeGreaterThan(1);
  await page
    .getByLabel("Choose a state or jurisdiction", { exact: true })
    .selectOption("HI");
  await expect(page.locator(".politician-row")).toHaveCount(2);
  await expect(page.locator(".politician-row")).toContainText([
    "Jill Tokuda",
    "Mazie Hirono",
  ]);
  await page
    .getByRole("button", { name: "Reset map and state selection" })
    .click();
  await expect(map).toHaveAttribute("data-zoom", "1.000");
  await page.getByLabel("Search politicians or offices").fill("Andy Kim");
  await page.getByRole("link", { name: "Andy Kim" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("dialog")).toContainText("Dec 4, 2026");
  await expect(page.getByRole("dialog")).toContainText("Human review pending");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByLabel("Search politicians or offices").fill("");
  await page
    .getByLabel("Choose a state or jurisdiction", { exact: true })
    .selectOption("AK");
  await expect(page.locator(".empty-list")).toContainText(
    "coverage gap, not evidence of silence",
  );
  expect(errors).toEqual([]);
});
for (const width of [360, 390]) {
  test(`mobile order and touch-friendly navigation work at ${width}px`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      ...devices["iPhone 13"],
      viewport: { width, height: 844 },
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    await page.goto("http://127.0.0.1:4173/liang-politician-tracker/");
    await expect(page.locator(".politician-row")).toHaveCount(4);
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    for (const card of (await page.locator(".politician-row").all()).slice(
      0,
      2,
    )) {
      const group = card.locator(".person-tags.card-action-summary");
      const status = await group.locator(".response-badge").boundingBox();
      const firstAction = await group
        .locator(":scope > span")
        .first()
        .boundingBox();
      expect(status).not.toBeNull();
      expect(firstAction).not.toBeNull();
      expect(Math.abs(status!.y - firstAction!.y)).toBeLessThan(1);
      expect(
        await group.evaluate((node) => getComputedStyle(node).flexWrap),
      ).toBe("wrap");
    }
    await expect(
      page.getByRole("heading", {
        name: "Check your politicians",
        exact: true,
      }),
    ).toBeVisible();
    const boxes = await Promise.all(
      [
        '[data-testid="purpose"]',
        ".politician-panel",
        ".map-panel",
        "#contribute",
      ].map((selector) => page.locator(selector).boundingBox()),
    );
    for (const box of boxes) expect(box).not.toBeNull();
    expect(boxes[0]!.y).toBeLessThan(boxes[1]!.y);
    expect(boxes[1]!.y + boxes[1]!.height).toBeLessThanOrEqual(boxes[2]!.y);
    expect(boxes[2]!.y + boxes[2]!.height).toBeLessThanOrEqual(boxes[3]!.y);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await expect(page.locator(".politician-row")).toHaveCount(4);
    const first = await page.locator(".politician-row h3").first().innerText();
    await page.getByRole("button", { name: "Next politicians" }).click();
    expect(
      await page.locator(".politician-row h3").first().innerText(),
    ).not.toBe(first);
    await page
      .getByLabel("Choose a state or jurisdiction", { exact: true })
      .selectOption("CA");
    await page.getByRole("button", { name: "Asian only", exact: true }).click();
    await page
      .getByRole("button", { name: "Responded only", exact: true })
      .click();
    await expect(page.locator(".politician-row")).toHaveCount(4);
    expect(
      await page.locator(".politician-row h3 > span").allTextContents(),
    ).toEqual(["Dave Min", "Derek Tran", "Doris Matsui", "Fiona Ma"]);
    await page.getByRole("button", { name: "Next politicians" }).click();
    await expect(page.locator(".politician-row")).toHaveCount(2);
    await expect(page.locator(".politician-row h3 > span")).toHaveText([
      "Judy Chu",
      "Mark Takano",
    ]);
    if (process.env.ARTIFACT_DIR && width === 390) {
      await page.goto("http://127.0.0.1:4173/liang-politician-tracker/");
      await page.screenshot({
        path: path.join(process.env.ARTIFACT_DIR, "tracker-mobile-390.png"),
        fullPage: true,
      });
    }
    await context.close();
  });
}
test("direct forms need no GitHub account and moderation does not show a public pending pool", async ({
  page,
}) => {
  await page.goto("./#contribute");
  await expect(page.locator("#contribute")).toContainText("No account needed");
  await expect(page.locator(".quick-form")).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Submit a data point", exact: true }),
  ).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator("#visitor-name")).not.toBeFocused();
  await expect(
    page.getByRole("button", { name: /Submit a data point/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Report a specific error/ }),
  ).toBeVisible();
  await expect(page.locator("#pending")).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Moderate", exact: true }),
  ).toHaveAttribute("href", "/liang-politician-tracker/moderate/");
  const scan = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(scan.violations).toEqual([]);
});
test("moderation shell requires the real server session before showing any queue", async ({
  page,
}) => {
  await page.goto("./moderate/");
  await expect(
    page.getByRole("heading", { name: "Moderation", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".moderation-item")).toHaveCount(0);
  await page
    .getByLabel("Moderation code", { exact: true })
    .fill("not-the-moderator-code");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("not correct");
  await expect(page.locator(".moderation-item")).toHaveCount(0);
  await page
    .getByLabel("Moderation code", { exact: true })
    .fill("LOCAL-TEST-ONLY-NOT-A-PRODUCTION-ACCESS-CODE");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Sign out", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.length + sessionStorage.length),
  ).toBe(0);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".moderation-item")).toHaveCount(0);
});
test("a visitor can save a direct form while its content stays out of the public record", async ({
  page,
}) => {
  await page.goto("./#contribute");
  await page
    .getByRole("button", { name: "Submit a data point", exact: true })
    .click();
  await expect(page.locator(".quick-form")).toBeVisible();
  await expect(page.locator(".visitor-question")).toHaveCount(5);
  await page
    .getByRole("combobox", { name: "Politician’s name", exact: true })
    .fill("Andy Kim");
  await expect(
    page.getByRole("textbox", { name: "Position or office", exact: true }),
  ).toHaveValue("U.S. Senator · New Jersey");
  const marker = `https://example.org/nonpublic-browser-fixture-${Date.now()}`;
  await page
    .getByRole("checkbox", {
      name: "Public statement / condolences",
      exact: true,
    })
    .check();
  await page
    .getByRole("textbox", { name: "When?", exact: true })
    .fill("2026-12-05; time unknown");
  await page
    .getByRole("textbox", { name: "Evidence link", exact: true })
    .fill(marker);
  await page
    .getByRole("button", { name: "Send for private review", exact: true })
    .click();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Saved for private moderator review" }),
  ).toBeVisible();
  const published = await (
    await fetch("http://127.0.0.1:8787/v1/public")
  ).text();
  expect(published).not.toContain(marker);
  await page.getByRole("button", { name: /Report a specific error/ }).click();
  await expect(page.locator(".visitor-question")).toHaveCount(4);
  await expect(page.getByLabel("When?", { exact: true })).toHaveCount(0);
});

test("politician cards show optional name markers, structured actions and fixed timing colors", async ({
  page,
}) => {
  await page.goto("./");
  const search = page.getByLabel("Search politicians or offices");
  await search.fill("Andy Kim");
  let card = page.locator(".politician-row");
  await expect(card.locator("h3 .asian-marker")).toHaveText("Asian");
  await expect(card.locator(".response-badge")).toHaveText("Responded");
  await expect(card.locator(".card-action-summary")).toContainText(
    "Public statement",
  );
  await expect(card.locator("time")).toHaveText("Same day as Liang’s death");
  await expect(card.locator("time")).toHaveAttribute("title", /Dec 4, 2026/);
  expect(
    await card.locator("time").evaluate((time) => getComputedStyle(time).color),
  ).toBe("rgb(23, 71, 162)");
  await search.fill("Donald Trump");
  card = page.locator(".politician-row");
  await expect(card.locator(".asian-marker, .descent-tag")).toHaveCount(0);
  await expect(card).toContainText("Official action");
  await expect(card).toContainText("2 days after Liang’s death");
  expect(
    await card.locator("time").evaluate((time) => getComputedStyle(time).color),
  ).toBe("rgb(119, 83, 0)");
  await search.fill("Marilyn Strickland");
  await expect(card.locator(".response-badge")).toHaveText(
    "No response recorded",
  );
  await expect(card).toContainText("Research incomplete");
  await expect(card.locator("time")).toHaveCount(0);
  expect(
    await card
      .locator(".timing-none")
      .evaluate((node) => getComputedStyle(node).color),
  ).toBe("rgb(24, 24, 24)");
  if (process.env.ARTIFACT_DIR) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await search.fill("");
    await page
      .getByRole("button", { name: "Responded only", exact: true })
      .click();
    await page.locator(".politician-panel").screenshot({
      path: path.join(process.env.ARTIFACT_DIR, "tracker-response-cards.png"),
    });
  }
});

test("final New York evidence keeps unknown dates, precise local times and incomplete research honest", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("./");
  const search = page.getByLabel("Search politicians or offices");
  await search.fill("Antonio Reynoso");
  const card = page.locator(".politician-row");
  await expect(card.locator(".response-badge")).toHaveText("Responded");
  await expect(card.locator(".timing-unknown")).toContainText("Date unknown");
  await expect(card.locator("time")).toHaveCount(0);
  await page
    .getByRole("link", { name: "Antonio Reynoso", exact: true })
    .click();
  await expect(
    page.getByRole("dialog").locator(".timeline-entry .timing-unknown"),
  ).toHaveText("Date unknown");
  await expect(page.getByRole("dialog")).toContainText(
    "No response delay calculated",
  );
  await expect(
    page.getByRole("dialog").locator(".timeline-entry time"),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");

  await search.fill("Letitia James");
  await expect(card.locator("time")).toHaveText("2 days before Liang’s death");
  await expect(card.locator("time")).toHaveAttribute(
    "title",
    /Dec 2, 2026 · 7:28 PM EST/,
  );
  await page.getByRole("link", { name: "Letitia James", exact: true }).click();
  await expect(
    page
      .getByRole("dialog")
      .locator('time[datetime="2026-12-05T01:29:29.585Z"]'),
  ).toHaveText("Dec 4, 2026 · 8:29 PM EST");
  await page.keyboard.press("Escape");

  await search.fill("Marilyn Strickland");
  await expect(card).toContainText("Research incomplete");
  await page
    .getByRole("link", { name: "Marilyn Strickland", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText(
    "This is not a finding of silence",
  );
  await page.getByRole("dialog").locator(".profile-research summary").click();
  await expect(page.getByRole("dialog")).toContainText(
    "No negative response finding or claim of silence is made",
  );
  await page.keyboard.press("Escape");

  await search.fill("");
  await page
    .getByLabel("Choose a state or jurisdiction", { exact: true })
    .selectOption("NY");
  await expect(
    page
      .getByTestId("state-map")
      .locator('path[aria-label^="Select New York"]'),
  ).toHaveAttribute(
    "aria-label",
    `Select New York, ${starterNYStatements} politicians with a sourced public statement`,
  );
  expect(await page.locator(".politician-row h3").allTextContents()).toEqual(
    expect.arrayContaining([
      "Alexandria Ocasio-Cortez",
      "Andrew Gounardes",
      "Antonio Reynoso",
    ]),
  );
  if (process.env.ARTIFACT_DIR)
    await page.screenshot({
      path: path.join(process.env.ARTIFACT_DIR, "ny-final-new-york-list.png"),
    });
});

test("the visible toggles combine independently, and whole cards open profiles with keyboard focus restored", async ({
  page,
}) => {
  await page.goto("./");
  await expect(page.locator(".directory-toggles button")).toHaveCount(3);
  expect(
    (await page.locator(".politician-row h3").allTextContents()).slice(0, 3),
  ).toEqual(starterOrdered.slice(0, 3).map((person) => person.name));
  const search = page.getByLabel("Search politicians or offices");
  const asian = page.getByRole("button", { name: "Asian only", exact: true });
  const responded = page.getByRole("button", {
    name: "Responded only",
    exact: true,
  });
  await search.fill("Marilyn Strickland");
  await asian.click();
  await expect(page.locator(".politician-row")).toHaveCount(1);
  await responded.click();
  await expect(page.locator(".politician-row")).toHaveCount(0);
  await search.fill("Andy Kim");
  await expect(page.locator(".politician-row")).toHaveCount(1);
  const link = page.getByRole("link", { name: "Andy Kim", exact: true });
  await link.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("dialog")).toContainText("Dec 4, 2026");
  await page.keyboard.press("Escape");
  await expect(link).toBeFocused();
  await page.locator(".politician-card .person-office").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await asian.click();
  await search.fill("Donald Trump");
  await expect(page.locator(".politician-row")).toHaveCount(1);
  await asian.click();
  await expect(page.locator(".politician-row")).toHaveCount(0);
  await expect(responded).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".filter-grid")).toHaveCount(0);
});

test("the two requested Wu profiles retain their markers with the current sourced response status", async ({
  page,
}) => {
  await page.goto("./");
  const search = page.getByLabel("Search politicians or offices");
  await page.getByRole("button", { name: "Asian only", exact: true }).click();
  for (const { name, office, responded, delay } of [
    {
      name: "Gene Wu",
      office: "Texas State Representative · District 137",
      responded: true,
      delay: "3 days after Liang’s death",
    },
    {
      name: "Michelle Wu",
      office: "Mayor of Boston",
      responded: true,
      delay: "8 days after Liang’s death",
    },
  ]) {
    await search.fill(name);
    const card = page.locator(".politician-row");
    await expect(card).toHaveCount(1);
    await expect(card.locator("h3 .asian-marker")).toHaveText("Asian");
    await expect(card.locator(".person-office")).toHaveText(office);
    await expect(card.locator(".response-badge")).toHaveText(
      responded ? "Responded" : "No response recorded",
    );
    await expect(
      card.locator(".card-response-timing time, .response-timing-label"),
    ).toHaveText(delay);
    await expect(card.locator("time")).toHaveCount(responded ? 1 : 0);
    await page.getByRole("link", { name, exact: true }).click();
    await expect(
      page.getByRole("dialog").locator(".timeline-entry"),
    ).toHaveCount(
      starterEvents.filter(
        (event) =>
          event.personId ===
          starterPeople.find((person) => person.name === name)!.id,
      ).length,
    );
    if (!responded)
      await expect(page.getByRole("dialog")).toContainText(
        "This is not a finding of silence",
      );
    await page.keyboard.press("Escape");
  }
});

for (const width of [360, 390, 1280, 1440]) {
  test(`No Response filter toggles, combines, resets and fits at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: width === 1280 ? 720 : 900 });
    await page.route("http://127.0.0.1:8787/v1/public", (route) =>
      route.fulfill({ json: { records: [], suppressedStarterIds: [] } }),
    );
    await page.goto("./");
    const asian = page.getByRole("button", { name: "Asian only", exact: true });
    const responded = page.getByRole("button", {
      name: "Responded only",
      exact: true,
    });
    const missing = page.getByRole("button", {
      name: "No Response only",
      exact: true,
    });
    const search = page.getByLabel("Search politicians or offices");
    const count = page.locator("#list-title span");
    const cards = page.locator(".politician-row");
    await expect(count).toHaveText(String(starterCount));
    for (const button of [asian, responded, missing]) {
      await expect(button).toBeVisible();
      await expect(button).toHaveAttribute("aria-pressed", "false");
      const box = await button.boundingBox();
      const controls = await page.locator(".directory-toggles").boundingBox();
      expect(box!.x).toBeGreaterThanOrEqual(controls!.x);
      expect(box!.x + box!.width).toBeLessThanOrEqual(
        controls!.x + controls!.width,
      );
      expect(box!.y + box!.height).toBeLessThanOrEqual(
        controls!.y + controls!.height,
      );
    }
    if (width <= 760) {
      await page
        .getByRole("button", { name: "Next politicians", exact: true })
        .click();
      await expect(
        page.getByRole("navigation", { name: "Politician list pages" }),
      ).toContainText("Page 2");
    }
    await missing.focus();
    await page.keyboard.press("Space");
    await expect(missing).toHaveAttribute("aria-pressed", "true");
    await expect(responded).toHaveAttribute("aria-pressed", "false");
    await expect(count).toHaveText(String(starterUnrecorded.length));
    await expect(cards.locator(".response-badge")).toHaveText(
      Array(
        Math.min(
          starterUnrecorded.length,
          width <= 760 ? 4 : starterUnrecorded.length,
        ),
      ).fill("No response recorded"),
    );
    await expect(cards.locator("time")).toHaveCount(0);
    expect(
      await page
        .getByTestId("state-map")
        .locator("path[data-statement-count]")
        .evaluateAll((paths) =>
          paths.every(
            (path) => path.getAttribute("data-statement-count") === "0",
          ),
        ),
    ).toBe(true);
    if (width <= 760) {
      await expect(
        page.getByRole("navigation", { name: "Politician list pages" }),
      ).toContainText("Page 1");
      await page
        .getByRole("button", { name: "Next politicians", exact: true })
        .click();
      await expect(
        page.getByRole("navigation", { name: "Politician list pages" }),
      ).toContainText("Page 2");
    }
    await responded.click();
    await expect(responded).toHaveAttribute("aria-pressed", "true");
    await expect(missing).toHaveAttribute("aria-pressed", "false");
    await expect(count).toHaveText(
      String(starterCount - starterUnrecorded.length),
    );
    if (width <= 760)
      await expect(
        page.getByRole("navigation", { name: "Politician list pages" }),
      ).toContainText("Page 1");
    await missing.click();
    if (width <= 760)
      await page
        .getByRole("button", { name: "Next politicians", exact: true })
        .click();
    await asian.click();
    await expect(asian).toHaveAttribute("aria-pressed", "true");
    await expect(missing).toHaveAttribute("aria-pressed", "true");
    await expect(count).toHaveText(
      String(starterUnrecorded.filter(hasAsianTag).length),
    );
    if (width <= 760)
      await expect(
        page.getByRole("navigation", { name: "Politician list pages" }),
      ).toContainText("Page 1");
    await search.fill("Marilyn Strickland");
    await expect(cards).toHaveCount(1);
    await expect(cards.locator(".response-badge")).toHaveText(
      "No response recorded",
    );
    await expect(cards.locator(".card-response-timing")).toHaveClass(
      /timing-none/,
    );
    await expect(cards.locator(".card-action-summary > span")).toHaveCount(0);
    await cards.locator("a.politician-card").focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog");
    await expect(dialog.locator(".timeline-entry")).toHaveCount(0);
    await expect(dialog).toContainText("This is not a finding of silence");
    await page.keyboard.press("Escape");
    await expect(cards.locator("a.politician-card")).toBeFocused();
    await responded.click();
    await expect(cards).toHaveCount(0);
    await expect(asian).toHaveAttribute("aria-pressed", "true");
    await expect(missing).toHaveAttribute("aria-pressed", "false");
    await responded.click();
    await expect(responded).toHaveAttribute("aria-pressed", "false");
    await expect(cards).toHaveCount(1);
    await missing.click();
    await missing.click();
    await expect(missing).toHaveAttribute("aria-pressed", "false");
    await expect(cards).toHaveCount(1);
    await missing.click();
    await page.getByLabel("Choose a state or jurisdiction").selectOption("MA");
    await expect(cards).toHaveCount(0);
    await page
      .getByRole("button", { name: "Clear filters", exact: true })
      .click();
    await expect(search).toHaveValue("");
    await expect(page.getByLabel("Choose a state or jurisdiction")).toHaveValue(
      "",
    );
    for (const button of [asian, responded, missing])
      await expect(button).toHaveAttribute("aria-pressed", "false");
    await expect(count).toHaveText(String(starterCount));
    if (width <= 760)
      await expect(
        page.getByRole("navigation", { name: "Politician list pages" }),
      ).toContainText("Page 1");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}

for (const width of [390, 1280]) {
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    test(`the five-question form fits at ${width}px with motion preference ${reducedMotion}`, async ({
      browser,
    }) => {
      const context = await browser.newContext({
        viewport: { width, height: 900 },
        reducedMotion,
      });
      const page = await context.newPage();
      await page.goto(
        "http://127.0.0.1:4173/liang-politician-tracker/#contribute",
      );
      await expect(page.locator(".quick-form")).toBeHidden();
      const dataPoint = page.getByRole("button", {
        name: "Submit a data point",
        exact: true,
      });
      await dataPoint.click();
      await expect(dataPoint).toHaveAttribute("aria-expanded", "true");
      await expect(page.locator(".visitor-question")).toHaveCount(5);
      expect(
        await page
          .locator(".quick-form-grid")
          .evaluate((node) => getComputedStyle(node).display),
      ).toBe("grid");
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      for (const input of await page
        .locator(".visitor-question > input, .visitor-question > textarea")
        .all()) {
        const bounds = await input.boundingBox();
        const parent = await input.evaluate((node) => {
          const box = node.parentElement!.getBoundingClientRect();
          return { left: box.left, right: box.right };
        });
        expect(bounds!.x).toBeGreaterThanOrEqual(parent.left - 1);
        expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(parent.right + 1);
      }

      if (process.env.ARTIFACT_DIR && reducedMotion === "no-preference") {
        await page.locator("#contribute").screenshot({
          path: path.join(
            process.env.ARTIFACT_DIR,
            width === 390
              ? "tracker-form-mobile.png"
              : "tracker-form-desktop.png",
          ),
        });
      }
      await page
        .getByRole("button", { name: /Report a specific error/ })
        .click();
      await expect(page.locator(".visitor-question")).toHaveCount(4);
      await expect(
        page.getByRole("textbox", { name: "When?", exact: true }),
      ).toHaveCount(0);
      await page
        .getByRole("button", { name: "Close form", exact: true })
        .click();
      await expect(page.locator(".quick-form")).toBeHidden();
      await expect(
        page.getByRole("button", {
          name: "Report a specific error",
          exact: true,
        }),
      ).toBeFocused();
      await context.close();
    });
  }
}
