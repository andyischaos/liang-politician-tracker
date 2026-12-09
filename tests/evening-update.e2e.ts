import { expect, test } from "@playwright/test";

for (const width of [390, 1280]) {
  test(`evening checkpoint keeps separate hosted-event and publication dates at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route("http://127.0.0.1:8787/v1/public", (route) =>
      route.fulfill({ json: { records: [], suppressedStarterIds: [] } }),
    );
    await page.goto("./");
    const search = page.getByLabel("Search politicians or offices");
    await search.fill("Gene Wu");
    const card = page.locator(".politician-row");
    await expect(card).toHaveCount(1);
    await expect(card.locator(".response-badge")).toHaveText("Responded");
    await expect(card.locator(".asian-marker")).toHaveText("Asian");
    await expect(card.locator("time")).toHaveText("3 days after Liang’s death");
    await expect(card.locator(".card-response-timing")).toHaveClass(
      /timing-late/,
    );
    await expect(
      page
        .getByTestId("state-map")
        .locator('path[aria-label^="Select Texas,"]'),
    ).toHaveAttribute("data-statement-count", "1");
    await card.locator("a.politician-card").click();
    const dialog = page.getByRole("dialog");
    const entries = dialog.locator(".timeline-entry");
    await expect(entries).toHaveCount(2);
    await expect(entries.locator("time")).toHaveText([
      "Dec 7, 2026",
      "Dec 8, 2026",
    ]);
    await expect(entries.first().locator(".statement-note")).toHaveCount(0);
    await expect(entries.nth(1).locator(".statement-note")).toHaveCount(1);
    await expect(entries.nth(1)).toContainText("Re-share / quote-post");
    await expect(entries.first()).toContainText("Chron");
    await page.keyboard.press("Escape");

    await search.fill("Ayanna Pressley");
    await expect(card.locator(".response-badge")).toHaveText("Responded");
    await expect(card.locator(".asian-marker")).toHaveCount(0);
    await expect(card.locator("time")).toHaveText("3 days after Liang’s death");
    await card.locator("a.politician-card").click();
    await expect(entries).toHaveCount(1);
    await expect(entries.locator("time")).toHaveText(
      "Dec 7, 2026 · 9:40 PM EST",
    );
    await expect(entries.locator("time")).toHaveAttribute(
      "datetime",
      "2026-12-08T02:40:41.708Z",
    );
    await page.keyboard.press("Escape");

    await search.fill("Gavin Newsom");
    await expect(card.locator(".response-badge")).toHaveText("Responded");
    await expect(card.locator(".asian-marker")).toHaveCount(0);
    await expect(card.locator("time")).toHaveText("4 days after Liang’s death");
    await card.locator("a.politician-card").click();
    await expect(entries).toHaveCount(1);
    await expect(entries.locator("time")).toHaveText("Dec 8, 2026");
    await dialog.getByText("Evidence & date notes", { exact: true }).click();
    await expect(dialog).toContainText("Attributed news reporting");
    await expect(entries.locator("time")).toHaveAttribute(
      "datetime",
      "2026-12-08",
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}
