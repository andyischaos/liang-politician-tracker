import { expect, test } from "@playwright/test";

for (const width of [390, 1280]) {
  test(`new Instagram responses show honest source-date timing at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("./");
    const search = page.getByLabel("Search politicians or offices");
    for (const person of [
      {
        name: "Mazie Hirono",
        date: "Dec 7, 2026",
        delay: "3 days after Liang’s death",
        band: "late",
      },
      {
        name: "Mark Takano",
        date: "Dec 7, 2026",
        delay: "3 days after Liang’s death",
        band: "late",
      },
      {
        name: "Derek Tran",
        date: "Dec 6, 2026",
        delay: "2 days after Liang’s death",
        band: "middle",
      },
    ]) {
      await search.fill(person.name);
      const card = page.locator(".politician-row");
      await expect(card).toHaveCount(1);
      await expect(card.locator(".response-badge")).toHaveText("Responded");
      await expect(card.locator("time")).toHaveText(person.delay);
      await expect(card.locator("time")).toHaveAttribute(
        "title",
        /Source date · time \/ timezone unverified/,
      );
      await expect(card.locator(".card-response-timing")).toHaveClass(
        new RegExp(`timing-${person.band}`),
      );
      await page.getByRole("link", { name: person.name, exact: true }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog.locator(".timeline-entry")).toHaveCount(1);
      await expect(dialog.locator(".timeline-entry time")).toHaveText(
        person.date,
      );
      await expect(dialog.locator(".event-timing-note")).toContainText(
        "time / timezone unverified",
      );
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.keyboard.press("Escape");
    }
    await search.fill("");
    await page
      .getByLabel("Choose a state or jurisdiction", { exact: true })
      .selectOption("HI");
    await expect(
      page.getByRole("button", {
        name: "Select Hawaii, 1 politician with a sourced public statement",
        exact: true,
      }),
    ).toBeVisible();
  });
}
