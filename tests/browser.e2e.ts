import { expect, test, devices } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir } from "node:fs/promises";
import path from "node:path";

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
]) {
  test(`desktop first viewport contains purpose, portrait, map and populated list at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("./");
    await expect(page.locator(".politician-row")).toHaveCount(20);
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
test("guided contributions disclose GitHub sign-in and link to real forms; the queue never fakes saved state", async ({
  page,
}) => {
  await page.goto("./#contribute");
  await expect(page.locator("#contribute")).toContainText(
    "A free GitHub sign-in is required. No coding is needed.",
  );
  for (const [label, template] of [
    ["Open the guided form", "response.yml"],
    ["Propose a profile", "politician.yml"],
    ["Request a correction", "correction.yml"],
  ]) {
    const href = await page
      .getByRole("link", { name: label, exact: true })
      .getAttribute("href");
    const url = new URL(href!);
    expect(url.origin).toBe("https://github.com");
    expect(url.searchParams.get("template")).toBe(template);
  }
  await expect(page.locator("#pending")).toContainText(
    "GitHub is the live source",
  );
  const scan = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(scan.violations).toEqual([]);
});
