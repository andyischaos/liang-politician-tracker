import { expect, test, devices } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir } from "node:fs/promises";
import { readFileSync } from "node:fs";
import path from "node:path";
const starterCount = [
  "people.json",
  "people-extra.json",
  "people-ny.json",
].reduce(
  (total, file) =>
    total +
    JSON.parse(
      readFileSync(new URL(`../data/${file}`, import.meta.url), "utf8"),
    ).length,
  0,
);
const documentedCount = new Set(
  ["events.json", "events-ny.json"].flatMap((file) =>
    JSON.parse(
      readFileSync(new URL(`../data/${file}`, import.meta.url), "utf8"),
    ).map((event: { personId: string }) => event.personId),
  ),
).size;

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
]) {
  test(`desktop first viewport contains purpose, portrait, map and populated list at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("./");
    await expect(page.locator(".politician-row")).toHaveCount(starterCount);
    await expect(page).toHaveTitle("Liang's politician tracker");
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
    for (const selector of [
      '[data-testid="purpose"]',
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
    if (process.env.ARTIFACT_DIR) {
      await mkdir(process.env.ARTIFACT_DIR, { recursive: true });
      await page.screenshot({
        path: path.join(
          process.env.ARTIFACT_DIR,
          `tracker-desktop-${viewport.width}.png`,
        ),
      });
    }
  });
}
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
  await expect(page.locator(".politician-row")).toHaveCount(1);
  await expect(page.locator(".politician-row")).toContainText("Mazie Hirono");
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
    await page.getByRole("button", { name: /Open filters/ }).click();
    await page
      .getByRole("dialog")
      .getByRole("combobox", { name: "Office level", exact: true })
      .selectOption("state");
    await page.getByRole("button", { name: "Show 1 politician" }).click();
    await expect(page.locator(".politician-row")).toHaveCount(1);
    await expect(page.locator(".politician-row")).toContainText("Aisha Wahab");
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

test("politician cards show supported short identities, structured actions and fixed timing colors", async ({
  page,
}) => {
  await page.goto("./");
  const search = page.getByLabel("Search politicians or offices");
  await search.fill("Andy Kim");
  let card = page.locator(".politician-row");
  await expect(card.locator(".descent-tag")).toHaveText("Asian");
  await expect(card.locator(".response-badge")).toHaveText("Responded");
  await expect(card.locator(".card-action-summary")).toContainText(
    "Public statement",
  );
  await expect(card.locator("time")).toHaveText("Dec 4, 2026");
  await expect(card).toContainText("Same day as Dec 4");
  expect(
    await card.locator("time").evaluate((time) => getComputedStyle(time).color),
  ).toBe("rgb(23, 71, 162)");
  await search.fill("Donald Trump");
  card = page.locator(".politician-row");
  await expect(card.locator(".descent-tag")).toHaveText("not-Asian");
  await expect(card).toContainText("Official action (announced)");
  await expect(card).toContainText("2 days after Dec 4");
  expect(
    await card.locator("time").evaluate((time) => getComputedStyle(time).color),
  ).toBe("rgb(119, 83, 0)");
  await search.fill("Tammy Duckworth");
  await expect(card.locator(".response-badge")).toHaveText(
    "No response recorded",
  );
  await expect(card).toContainText("Not yet researched");
  await expect(card.locator("time")).toHaveCount(0);
  expect(
    await card
      .locator(".timing-none")
      .evaluate((node) => getComputedStyle(node).color),
  ).toBe("rgb(24, 24, 24)");
  if (process.env.ARTIFACT_DIR) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await search.fill("");
    await page.getByRole("button", { name: /Open filters/ }).click();
    await page
      .getByRole("dialog")
      .getByRole("combobox", { name: "Response research", exact: true })
      .selectOption("documented");
    await page
      .getByRole("button", {
        name: `Show ${documentedCount} politicians`,
        exact: true,
      })
      .click();
    await page.locator(".politician-panel").screenshot({
      path: path.join(process.env.ARTIFACT_DIR, "tracker-response-cards.png"),
    });
  }
});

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
      await context.close();
    });
  }
}
