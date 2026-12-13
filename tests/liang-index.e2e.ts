import { expect, test } from "@playwright/test";

for (const width of [390, 1280]) {
  test(`Index uses reviewed evidence, a fixed cutoff and distinct missing/timing states at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route("http://127.0.0.1:8787/v1/public", (route) =>
      route.fulfill({ json: { records: [], suppressedStarterIds: [] } }),
    );
    await page.goto("./");
    const search = page.getByLabel("Search politicians or offices");
    const card = page.locator(".politician-row");
    const dialog = page.getByRole("dialog");
    await search.fill("Elizabeth Warren");
    await expect(card.locator(".liang-index-badge strong")).toHaveText("2/5*");
    await expect(card.locator("time")).toHaveText("8 days after Liang’s death");
    await card.locator("a.politician-card").click();
    const details = dialog.locator(".liang-index-details");
    await expect(details).toContainText("2/5");
    await expect(details).toContainText("+1 points");
    await expect(details).toContainText("−1 points");
    await expect(details).toContainText("not a 24-hour test");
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
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}
