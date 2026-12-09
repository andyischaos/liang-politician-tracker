import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("http://127.0.0.1:8787/v1/public", (route) =>
    route.fulfill({
      json: { records: [], suppressedStarterIds: [] },
    }),
  );
});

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

  test(`final expansion preserves unknown dates and shared-document attribution at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("./");
    const search = page.getByLabel("Search politicians or offices");
    for (const person of [
      { name: "Yvette D. Clarke", delay: "1 day after Liang’s death" },
      { name: "Michael Novakhov", delay: "1 day after Liang’s death" },
      { name: "Inna Vernikov", delay: "1 day after Liang’s death" },
      { name: "Ed Flynn", delay: "1 day after Liang’s death" },
      { name: "Erin J. Murphy", delay: "2 days after Liang’s death" },
      { name: "Randy Fine", delay: "Date unknown" },
      { name: "Pat Fallon", delay: "Date unknown" },
    ]) {
      await search.fill(person.name);
      const card = page.locator(".politician-row");
      await expect(card).toHaveCount(1);
      await expect(card.locator(".response-badge")).toHaveText("Responded");
      await expect(card.locator(".card-response-timing")).toContainText(
        person.delay,
      );
      await expect(card.locator(".asian-marker")).toHaveCount(0);
      if (person.delay === "Date unknown")
        await expect(card.locator("time")).toHaveCount(0);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }

    await search.fill("Erin J. Murphy");
    await page
      .getByRole("link", { name: "Erin J. Murphy", exact: true })
      .click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.locator(".timeline-entry")).toHaveCount(3);
    const proposal = dialog.locator(".timeline-entry").filter({
      has: page.getByRole("heading", {
        name: "Co-proposed a resolution honoring Liang",
        exact: true,
      }),
    });
    await expect(proposal.locator(".event-date")).toHaveText("Date unknown");
    await expect(proposal.locator("time")).toHaveCount(0);
    await expect(proposal).toContainText("Announced commitment");
    await expect(proposal).toContainText(
      "One joint draft names Murphy and Flynn",
    );
    await expect(proposal).toContainText("filing and adoption are unresolved");
    await expect(proposal.locator(".statement-note")).toHaveCount(0);
    await page.keyboard.press("Escape");

    await search.fill("Randy Fine");
    await page.getByRole("link", { name: "Randy Fine", exact: true }).click();
    await expect(dialog.locator(".timeline-entry time")).toHaveCount(0);
    await expect(dialog.locator(".event-date")).toHaveText("Date unknown");
    await dialog.getByText("Evidence & date notes", { exact: true }).click();
    await expect(dialog).toContainText("Attributed news reporting");
    await expect(dialog).toContainText("publication time is not event time");
    await page.keyboard.press("Escape");

    await search.fill("");
    await expect(
      page.getByRole("button", {
        name: "Select Massachusetts, 4 politicians with a sourced public statement",
        exact: true,
      }),
    ).toHaveCount(1);
    await expect(
      page.getByRole("button", {
        name: "Select New York, 36 politicians with a sourced public statement",
        exact: true,
      }),
    ).toHaveCount(1);
    await page
      .getByRole("button", { name: "Responded only", exact: true })
      .click();
    for (const name of ["Randy Fine", "Pat Fallon"]) {
      await search.fill(name);
      await expect(page.locator(".politician-row")).toHaveCount(1);
    }
    await page.getByRole("button", { name: "Asian only", exact: true }).click();
    await expect(page.locator(".politician-row")).toHaveCount(0);
  });
}
