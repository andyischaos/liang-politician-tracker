import { expect, test } from "@playwright/test";

for (const width of [390, 1280]) {
  test(`final rescan keeps earlier SF evidence, released holds and reported future roles distinct at ${width}px`, async ({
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
    await search.fill("Chyanne Chen");
    await expect(card.locator("time")).toHaveText("1 day after Liang’s death");
    await expect(card.locator(".card-response-timing")).toHaveClass(
      /timing-middle/,
    );
    await card.locator("a.politician-card").click();
    await expect(dialog.locator(".timeline-entry time")).toHaveText([
      "Dec 5, 2026",
      "Dec 8, 2026",
      "Dec 12, 2026",
      "Dec 15, 2026",
    ]);
    await page.keyboard.press("Escape");
    await search.fill("Joyce Xie");
    await expect(card).toHaveCount(1);
    await expect(card.locator(".person-office")).toContainText(
      "Assemblymember-elect",
    );
    await expect(card.locator(".asian-marker")).toHaveCount(0);
    await card.locator("a.politician-card").click();
    await expect(dialog.locator(".timeline-entry")).toHaveCount(2);
    await expect(dialog.locator(".timeline-entry .statement-note")).toHaveCount(
      1,
    );
    await expect(dialog.locator(".timeline-entry time")).toHaveText([
      "Dec 5, 2026",
      "Dec 8, 2026 · 3:24 PM EST",
    ]);
    await page.keyboard.press("Escape");
    await search.fill("Michelle Wu");
    await expect(card.locator(".response-badge")).toHaveText("Responded");
    await expect(card.locator("time")).toHaveText("8 days after Liang’s death");
    await expect(
      page
        .getByTestId("state-map")
        .locator('path[aria-label^="Select Massachusetts,"]'),
    ).toHaveAttribute("data-statement-count", "1");
    await card.locator("a.politician-card").click();
    await expect(dialog.locator(".timeline-entry")).toHaveCount(1);
    await expect(dialog.locator(".timeline-entry .statement-note")).toHaveCount(
      1,
    );
    await dialog.getByText("Correction history", { exact: true }).click();
    await expect(dialog).toContainText(
      "does not establish a personal statement",
    );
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

for (const width of [390, 1280]) {
  test(`third rescan restores local officials and enriches copies without duplicate events at ${width}px`, async ({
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
    await search.fill("Simcha Eichenstein");
    await expect(card).toHaveCount(1);
    await expect(card.locator(".asian-marker")).toHaveCount(0);
    await expect(card.locator("time")).toHaveText("1 day after Liang’s death");
    await expect(card.locator(".card-response-timing")).toHaveClass(
      /timing-middle/,
    );
    await card.locator("a.politician-card").click();
    await expect(dialog.locator(".timeline-entry time")).toHaveText(
      "Dec 5, 2026 · 8:33 PM EST",
    );
    await page.keyboard.press("Escape");
    await search.fill("Simcha Felder");
    await expect(card.locator(".person-office")).toHaveText(
      "New York City Council Member · District 44",
    );
    await expect(card.locator("time")).toHaveText("3 days after Liang’s death");
    await card.locator("a.politician-card").click();
    await expect(dialog.locator(".timeline-entry time")).toHaveText(
      "Dec 7, 2026 · 1:24 PM EST",
    );
    await page.keyboard.press("Escape");
    await search.fill("Dave Min");
    await card.locator("a.politician-card").click();
    await expect(dialog.locator(".timeline-entry")).toHaveCount(2);
    await expect(dialog.locator(".timeline-entry time")).toHaveText([
      "Dec 8, 2026",
      "Dec 12, 2026",
    ]);
    await dialog
      .locator(".timeline-entry")
      .first()
      .getByText("Evidence & date notes", { exact: true })
      .click();
    await expect(dialog).toContainText("7:21:51 PM New York");
    await expect(dialog).toContainText("remain unknown");
    await page.keyboard.press("Escape");
    await search.fill("Doris Matsui");
    await expect(card.locator("time")).toHaveText("4 days after Liang’s death");
    await card.locator("a.politician-card").click();
    await expect(dialog.locator(".timeline-entry")).toHaveCount(3);
    await expect(dialog.locator(".timeline-entry time")).toHaveText([
      "Dec 8, 2026",
      "Dec 9, 2026 · 8:10 PM EST",
      "Dec 18, 2026 · 2:02 PM EST",
    ]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}

for (const width of [390, 1280]) {
  test(`December 10 partial rescan keeps attendance, later posts and completed forum distinct at ${width}px`, async ({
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
    await search.fill("Doris Matsui");
    await expect(card).toHaveCount(1);
    await expect(card.locator(".response-badge")).toHaveText("Responded");
    await expect(card.locator("time")).toHaveText("4 days after Liang’s death");
    await card.locator("a.politician-card").click();
    await expect(dialog.locator(".timeline-entry")).toHaveCount(3);
    await expect(dialog.locator(".timeline-entry time")).toHaveText([
      "Dec 8, 2026",
      "Dec 9, 2026 · 8:10 PM EST",
      "Dec 18, 2026 · 2:02 PM EST",
    ]);
    await expect(
      dialog.locator(".timeline-entry").first().locator(".statement-note"),
    ).toHaveCount(0);
    await expect(
      dialog.locator(".timeline-entry").nth(1).locator(".statement-note"),
    ).toHaveCount(1);
    await page.keyboard.press("Escape");

    await search.fill("Shri Thanedar");
    await expect(card).toHaveCount(1);
    await expect(card.locator(".asian-marker")).toHaveCount(0);
    await expect(card.locator(".person-office")).toHaveText(
      "U.S. Representative · MI-13",
    );
    await expect(card.locator("time")).toHaveText("6 days after Liang’s death");
    await card.locator("a.politician-card").click();
    await expect(dialog.locator(".timeline-entry")).toHaveCount(1);
    await expect(dialog.locator(".timeline-entry time")).toHaveText(
      "Dec 10, 2026 · 4:11 PM EST",
    );
    await page.keyboard.press("Escape");

    await search.fill("Larry He");
    await expect(card.locator("time")).toHaveText(
      "3 days before Liang’s death",
    );
    await card.locator("a.politician-card").click();
    await expect(dialog.locator(".profile-top")).toContainText("Senator-elect");
    const forum = dialog.locator(".timeline-entry").filter({
      has: page.getByRole("heading", {
        name: "Addressed safety concerns at the completed Brooklyn town hall",
        exact: true,
      }),
    });
    await expect(forum).toHaveCount(1);
    await expect(forum.locator("time")).toHaveText("Dec 9, 2026");
    await expect(forum).toContainText(
      "One completed December 9 Brooklyn safety town hall",
    );
    await expect(forum.locator(".card-action-summary")).not.toContainText(
      "Official action",
    );
    await page.keyboard.press("Escape");

    await search.fill("Linda Lee");
    await card.locator("a.politician-card").click();
    const quote = dialog.locator(".timeline-entry").filter({
      has: page.getByRole("heading", {
        name: "Supported safety resources and culturally accessible services",
        exact: true,
      }),
    });
    await expect(quote).toHaveCount(1);
    await expect(quote).toContainText("three separately attributed statements");
    await expect(quote).toContainText("not a single jointly signed statement");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}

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
  await expect(card.locator("time")).toHaveAttribute(
    "datetime",
    /^2026-12-07(?:T|$)/,
  );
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
      name: "Select New York, 1 politician with a sourced public statement",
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
      page.getByRole("dialog").locator(".event-timing-note").first(),
    ).toContainText("Same day as Liang’s death");
  });
}

for (const width of [390, 1280]) {
  test(`all distinct followups remain visible while cards use the earliest recorded date at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route("http://127.0.0.1:8787/v1/public", (route) =>
      route.fulfill({ json: { records: [], suppressedStarterIds: [] } }),
    );
    await page.goto("./");
    const search = page.getByLabel("Search politicians or offices");
    await search.fill("Grace Meng");
    const card = page.locator(".politician-row");
    await expect(card).toHaveCount(1);
    await expect(card.locator("time")).toHaveText(
      "3 days before Liang’s death",
    );
    await expect(card.locator("time")).toHaveAttribute(
      "datetime",
      "2026-12-01T17:43:57.853Z",
    );
    await expect(card.locator(".card-response-timing")).toHaveClass(
      /timing-early/,
    );
    await page.getByRole("link", { name: "Grace Meng", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.locator(".timeline-entry")).toHaveCount(13);
    await expect(dialog.locator(".timeline-entry time")).toHaveText([
      "Dec 1, 2026 · 12:43 PM EST",
      "Dec 4, 2026 · 7:31 PM EST",
      "Dec 5, 2026",
      "Dec 6, 2026 · 2:39 PM EST",
      "Dec 8, 2026 · 8:57 PM EST",
      "Dec 8, 2026",
      "Dec 8, 2026",
      "Dec 10, 2026 · 11:32 AM EST",
      "Dec 12, 2026",
      "Dec 12, 2026",
      "Dec 13, 2026 · 6:08 PM EST",
      "Dec 14, 2026 · 9:55 AM EST",
      "Dec 18, 2026",
    ]);
    await expect(dialog.locator(".event-timing-note").nth(1)).toContainText(
      "Same day as Liang’s death",
    );
    await page.keyboard.press("Escape");

    await search.fill("Larry He");
    await expect(card.locator("time")).toHaveText(
      "3 days before Liang’s death",
    );
    await page.getByRole("link", { name: "Larry He", exact: true }).click();
    await expect(dialog.locator(".timeline-entry")).toHaveCount(6);
    await expect(dialog).toContainText(
      "Mourned Liang and demanded accountability and safety resources",
    );
    await expect(dialog.locator(".profile-top")).toContainText("Senator-elect");
    await page.keyboard.press("Escape");

    await search.fill("Nicole Malliotakis");
    await page
      .getByRole("link", { name: "Nicole Malliotakis", exact: true })
      .click();
    await expect(dialog.locator(".timeline-entry")).toHaveCount(5);
    const column = dialog.locator(".timeline-entry").filter({
      has: page.getByRole("heading", {
        name: "Published an authored column calling for federal review",
        exact: true,
      }),
    });
    await expect(column.locator("time")).toHaveText(
      "Dec 7, 2026 · 12:46 PM EST",
    );
    await expect(column.locator("time")).toHaveAttribute(
      "datetime",
      "2026-12-07T12:46-05:00",
    );
    await expect(column.locator(".event-timing-note")).toContainText(
      "minute precision",
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });

  test(`the current directory preserves older dates, full followups and pure re-share attribution at ${width}px`, async ({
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
    for (const person of [
      {
        query: "Susan Zhuang",
        delay: "4 days before Liang’s death",
        date: "Nov 30, 2026",
        entries: 18,
      },
      {
        query: "Hakeem Jeffries",
        delay: "3 days before Liang’s death",
        date: "Dec 1, 2026",
        entries: 4,
      },
      {
        query: "Jumaane",
        delay: "1 day before Liang’s death",
        date: "Dec 3, 2026 · 12:23 PM EST",
        entries: 7,
      },
    ]) {
      await search.fill(person.query);
      await expect(card).toHaveCount(1);
      await expect(card.locator("time")).toHaveText(person.delay);
      await expect(card.locator(".card-response-timing")).toHaveClass(
        /timing-early/,
      );
      await card.locator("a.politician-card").click();
      await expect(dialog.locator(".timeline-entry")).toHaveCount(
        person.entries,
      );
      await expect(dialog.locator(".timeline-entry time").first()).toHaveText(
        person.date,
      );
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.keyboard.press("Escape");
    }

    await search.fill("Grace Meng");
    await card.locator("a.politician-card").click();
    const repost = dialog.locator(".timeline-entry").filter({
      has: page.getByRole("heading", {
        name: "Re-shared CAPAC's case-specific public-safety post",
        exact: true,
      }),
    });
    await expect(repost.locator("time")).toHaveAttribute(
      "datetime",
      "2026-12-06T19:39:15.601Z",
    );
    await expect(repost.locator(".statement-note")).toHaveCount(0);
    await expect(repost).toContainText("no new authored Meng wording");
    await page.keyboard.press("Escape");

    await search.fill("Mark Levine");
    await expect(card.locator(".card-action-summary")).toContainText(
      "Public statement",
    );
    await expect(
      page
        .getByTestId("state-map")
        .locator('path[aria-label^="Select New York,"]'),
    ).toHaveAttribute("data-statement-count", "1");
    await card.locator("a.politician-card").click();
    await expect(dialog.locator(".timeline-entry")).toHaveCount(2);
    await expect(dialog).toContainText("no podium speech");
    await page.keyboard.press("Escape");

    await search.fill("Susan Zhuang");
    await card.locator("a.politician-card").click();
    const planned = dialog.locator(".timeline-entry").filter({
      has: page.getByRole("heading", {
        name: "Jointly advertised a forthcoming public-safety forum",
        exact: true,
      }),
    });
    await expect(planned).toContainText("Announced commitment");
    await expect(planned).toContainText("scheduled for December 9 at 7 PM");
    await expect(planned.locator("time")).toHaveText("Dec 7, 2026");
    await expect(planned.locator(".statement-note")).toHaveCount(0);
  });
}
