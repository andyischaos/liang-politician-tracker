import { expect, test } from "@playwright/test";

test("the NY evidence keeps source dates accessible without counting attendance as speech", async ({
  page,
}) => {
  await page.goto("./");
  const search = page.getByLabel("Search politicians or offices");
  await search.fill("Julie Menin");
  const card = page.locator(".politician-row");
  await expect(card.locator("time")).toHaveText("Same day as Liang’s death");
  await expect(card.locator("time")).toHaveAttribute("datetime", "2026-12-04");
  await expect(card.locator("time")).toHaveAttribute("title", /Dec 4, 2026/);
  await search.fill("Nicole Malliotakis");
  await expect(card.locator("time")).toHaveText("3 days after Liang’s death");
  await expect(card.locator("time")).toHaveAttribute("datetime", "2026-12-07");
  await expect(card.locator(".card-response-timing")).toHaveClass(
    /timing-late/,
  );
  await page.getByRole("link", { name: /Nicole Malliotakis/ }).click();
  await expect(page.getByRole("dialog")).toContainText(
    "not an opened investigation",
  );
  await page.keyboard.press("Escape");
  await search.fill("John C. Liu");
  await expect(card.locator(".response-badge")).toHaveText("Responded");
  await expect(card.locator(".card-action-summary")).toContainText(
    "Rally / protest",
  );
  await expect(
    page.getByRole("button", {
      name: "Select New York, 0 politicians with a sourced public statement",
      exact: true,
    }),
  ).toBeVisible();
});

for (const width of [360, 390, 1280]) {
  test(`zero-day timing identifies Liang’s death and fits at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("./");
    await page.getByLabel("Search politicians or offices").fill("Andy Kim");
    const card = page.locator(".politician-row");
    const time = card.locator("time");
    await expect(time).toHaveText("Same day as Liang’s death");
    await expect(time).toHaveAttribute("datetime", "2026-12-04");
    await expect(card.locator(".card-response-timing")).toHaveClass(
      /timing-early/,
    );
    const bounds = await time.boundingBox();
    const row = await card.boundingBox();
    expect(bounds!.x).toBeGreaterThanOrEqual(row!.x);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(row!.x + row!.width);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.getByRole("link", { name: "Andy Kim", exact: true }).click();
    await expect(
      page.getByRole("dialog").locator(".event-timing-note"),
    ).toContainText("Same day as Liang’s death");
  });
}
