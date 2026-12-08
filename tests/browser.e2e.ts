import { expect, test, devices } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir } from "node:fs/promises";
import { readFileSync } from "node:fs";
import path from "node:path";
const starterCount = ["people.json", "people-extra.json"].reduce(
  (total, file) =>
    total +
    JSON.parse(
      readFileSync(new URL(`../data/${file}`, import.meta.url), "utf8"),
    ).length,
  0,
);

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
  await expect(page.locator("#contribute")).toContainText(
    "No GitHub account needed",
  );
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
    .getByRole("combobox", { name: "Politician", exact: true })
    .selectOption("andy-kim");
  const marker = `NONPUBLIC-BROWSER-FIXTURE-${Date.now()}`;
  await page.getByLabel("Short factual title", { exact: true }).fill(marker);
  await page
    .getByLabel("What did they say or do?", { exact: true })
    .fill(
      "This fictional local browser test must stay in the isolated private test queue.",
    );
  await page.getByLabel("Reaction date", { exact: true }).fill("2026-12-05");
  await page
    .getByLabel("How are the date and time supported?", { exact: true })
    .fill(
      "The isolated test fixture establishes only a date, not an exact time.",
    );
  await page
    .getByLabel("Main public evidence URL", { exact: true })
    .fill("https://example.org/browser-fixture");
  await page
    .getByRole("checkbox", { name: /I used public-source evidence/ })
    .check();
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
});
