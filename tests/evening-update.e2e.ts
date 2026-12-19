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
    await expect(entries).toHaveCount(5);
    await expect(entries.locator("time")).toHaveText([
      "Dec 7, 2026",
      "Dec 8, 2026 · 6:39 PM EST",
      "Dec 8, 2026",
      "Dec 10, 2026 · 5:35 PM EST",
      "Dec 12, 2026",
    ]);
    await expect(entries.first().locator(".statement-note")).toHaveCount(0);
    const recap = entries.filter({
      has: page.locator('time[datetime="2026-12-08"]'),
    });
    await expect(recap.locator(".statement-note")).toHaveCount(1);
    await expect(recap).toContainText("Re-share / quote-post");
    await expect(entries.first()).toContainText("Chron");
    await page.keyboard.press("Escape");

    await search.fill("Ayanna Pressley");
    await expect(card.locator(".response-badge")).toHaveText("Responded");
    await expect(card.locator(".asian-marker")).toHaveCount(0);
    await expect(card.locator("time")).toHaveText("3 days after Liang’s death");
    await card.locator("a.politician-card").click();
    await expect(entries).toHaveCount(1);
    await expect(entries.locator("time")).toHaveText(
      "Dec 7, 2026 · 9:34 PM EST",
    );
    await expect(entries.locator("time")).toHaveAttribute(
      "datetime",
      "2026-12-08T02:34:06.000Z",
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
    await expect(dialog).toContainText("Primary source read");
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

  test(`second evening checkpoint keeps recovered dates, reported attendance and elected office honest at ${width}px`, async ({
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
    await search.fill("Pramila Jayapal");
    await expect(card.locator("time")).toHaveText("3 days after Liang’s death");
    await card.locator("a.politician-card").click();
    await expect(dialog.locator(".timeline-entry")).toHaveCount(1);
    await dialog.getByText("Evidence & date notes", { exact: true }).click();
    await expect(dialog).toContainText("Primary source read");
    await expect(dialog.locator(".timeline-entry time")).toHaveAttribute(
      "datetime",
      "2026-12-07",
    );
    await page.keyboard.press("Escape");

    await search.fill("Bernie Moreno");
    await expect(card).toHaveCount(1);
    await expect(card.locator(".asian-marker")).toHaveCount(0);
    await expect(card.locator("time")).toHaveText("4 days after Liang’s death");
    await search.fill("Sean Teare");
    await expect(card.locator(".response-badge")).toHaveText("Responded");
    await expect(
      page
        .getByTestId("state-map")
        .locator('path[aria-label^="Select Texas,"]'),
    ).toHaveAttribute("data-statement-count", "0");
    await card.locator("a.politician-card").click();
    await expect(dialog.locator(".timeline-entry")).toHaveCount(1);
    await expect(dialog.locator(".statement-note")).toHaveCount(0);
    await expect(dialog).toContainText("One national virtual town hall");
    await page.keyboard.press("Escape");

    await search.fill("Brad Lander");
    await expect(card.locator(".person-office")).toHaveText(
      "U.S. Representative-elect · NY-10",
    );
    await expect(card.locator("time")).toHaveText("Same day as Liang’s death");
    await card.locator("a.politician-card").click();
    await expect(dialog.locator(".timeline-entry")).toHaveCount(3);
    await expect(dialog.locator(".timeline-entry time")).toHaveText([
      "Dec 4, 2026 · 5:03 PM EST",
      "Dec 5, 2026 · 5:05 PM EST",
    ]);
    await expect(dialog.locator(".event-date.timing-unknown")).toHaveText(
      "Date unknown",
    );
    await dialog.locator(".office-details summary").click();
    await expect(dialog.locator(".office-details")).toContainText(
      "Elected, not yet seated",
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.keyboard.press("Escape");

    await search.fill("Mercedes Narcisse");
    await expect(card.locator("time")).toHaveText("1 day after Liang’s death");
    await expect(card.locator(".asian-marker")).toHaveCount(0);
  });

  test(`national checkpoint preserves crosspost, office and date precision at ${width}px`, async ({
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
    const cases = [
      {
        name: "Dave Min",
        marked: true,
        delay: 4,
        date: "2026-12-08",
        time: "Dec 8, 2026",
      },
      {
        name: "Fiona Ma",
        marked: true,
        delay: 4,
        date: "2026-12-08T22:36:59.475Z",
        time: "Dec 8, 2026 · 5:36 PM EST",
      },
      {
        name: "Katherine Clark",
        marked: false,
        delay: 3,
        date: "2026-12-07T14:44:35.306Z",
        time: "Dec 7, 2026 · 9:44 AM EST",
      },
      {
        name: "William Tong",
        marked: false,
        delay: 1,
        date: "2026-12-05",
        time: "Dec 5, 2026",
      },
      {
        name: "Yassamin Ansari",
        marked: false,
        delay: 4,
        date: "2026-12-08",
        time: "Dec 8, 2026",
      },
      {
        name: "Rob Bonta",
        marked: false,
        delay: 4,
        date: "2026-12-08T23:19:17.533Z",
        time: "Dec 8, 2026 · 6:19 PM EST",
      },
    ];
    for (const item of cases) {
      await search.fill(item.name);
      await expect(card).toHaveCount(1);
      await expect(card.locator(".response-badge")).toHaveText("Responded");
      await expect(card.locator(".asian-marker")).toHaveCount(
        item.marked ? 1 : 0,
      );
      await expect(card.locator("time")).toHaveText(
        `${item.delay} ${item.delay === 1 ? "day" : "days"} after Liang’s death`,
      );
      await expect(card.locator(".card-response-timing")).toHaveClass(
        item.delay === 1 ? /timing-middle/ : /timing-late/,
      );
      await card.locator("a.politician-card").click();
      const entries = dialog.locator(".timeline-entry").filter({
        has: page.locator(`time[datetime="${item.date}"]`),
      });
      await expect(entries).toHaveCount(1);
      await expect(entries.locator("time")).toHaveText(item.time);
      await expect(entries.locator("time")).toHaveAttribute(
        "datetime",
        item.date,
      );
      if (item.name === "Fiona Ma") {
        await expect(
          entries.locator('a[href*="instagram.com/fionamacpa/p/"]').first(),
        ).toBeVisible();
        await dialog.locator(".office-details summary").click();
        await expect(dialog.locator(".office-details")).toContainText(
          "California State Treasurer",
        );
        await expect(dialog.locator(".office-details")).toContainText(
          "Elected, not yet seated",
        );
      }
      if (item.name === "Yassamin Ansari")
        await expect(entries).toContainText("not enacted funding");
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.keyboard.press("Escape");
    }
  });

  test(`congressional checkpoint distinguishes participation, oral remarks and joint writing at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route("http://127.0.0.1:8787/v1/public", (route) =>
      route.fulfill({ json: { records: [], suppressedStarterIds: [] } }),
    );
    await page.goto("./#person=adriano-espaillat");
    const dialog = page.getByRole("dialog");
    await expect(dialog.locator("#profile-name")).toHaveText(
      "Adriano Espaillat",
    );
    await expect(dialog.locator(".profile-top")).toContainText(
      "U.S. Representative · NY-13",
    );
    await expect(dialog.locator("#profile-name .asian-marker")).toHaveCount(0);
    const entries = dialog.locator(".timeline-entry");
    await expect(entries).toHaveCount(2);
    await expect(entries.locator("time")).toHaveText([
      "Dec 8, 2026",
      "Dec 8, 2026",
    ]);
    for (const time of await entries.locator("time").all())
      await expect(time).toHaveAttribute("datetime", "2026-12-08");
    const participation = entries.filter({
      has: page.getByRole("heading", {
        name: "Joined the House moment of silence for Liang",
        exact: true,
      }),
    });
    await expect(participation.locator(".statement-note")).toHaveCount(0);
    await expect(participation).toContainText("7:14:41 PM EST");
    await expect(participation).toContainText(
      "not an exhaustive attendee roll",
    );
    const written = entries.filter({
      has: page.getByRole("heading", {
        name: "Co-issued a joint statement seeking justice and prevention",
        exact: true,
      }),
    });
    await expect(written.locator(".statement-note")).toHaveCount(1);
    await expect(written).toContainText("One joint written statement");
    await expect(written).toContainText("not three independent publications");
    await page.keyboard.press("Escape");
    const search = page.getByLabel("Search politicians or offices");
    const card = page.locator(".politician-row");
    await search.fill("Adriano Espaillat");
    await expect(card).toHaveCount(1);
    await expect(card.locator(".response-badge")).toHaveText("Responded");
    await expect(card.locator("time")).toHaveText("4 days after Liang’s death");
    await expect(
      page
        .getByTestId("state-map")
        .locator('path[aria-label^="Select New York,"]'),
    ).toHaveAttribute("data-statement-count", "1");
    await search.fill("Grace Meng");
    await expect(card.locator("time")).toHaveText(
      "3 days before Liang’s death",
    );
    await card.locator("a.politician-card").click();
    await expect(entries).toHaveCount(13);
    const oral = entries.filter({
      has: page.getByRole("heading", {
        name: "Led the House tribute and delivered remarks",
        exact: true,
      }),
    });
    await expect(oral.locator(".statement-note")).toHaveCount(1);
    await expect(oral).toContainText("as-delivered transcript");
    await expect(oral.locator("time")).toHaveAttribute(
      "datetime",
      "2026-12-08",
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });

  test(`archive addendum restores sourced responses without invented statement dates at ${width}px`, async ({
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
        name: "Tammy Duckworth",
        marked: true,
        state: "Illinois",
        delay: "1 day after Liang’s death",
        date: "2026-12-05T14:17:42.000Z",
      },
      {
        name: "Kirsten Gillibrand",
        marked: false,
        state: "New York",
        delay: "Same day as Liang’s death",
        date: "2026-12-04T21:22:07.000Z",
      },
    ]) {
      await search.fill(person.name);
      await expect(card).toHaveCount(1);
      await expect(card.locator(".response-badge")).toHaveText("Responded");
      await expect(card.locator(".asian-marker")).toHaveCount(
        person.marked ? 1 : 0,
      );
      await expect(card.locator("time")).toHaveText(person.delay);
      await expect(
        page
          .getByTestId("state-map")
          .locator(`path[aria-label^="Select ${person.state},"]`),
      ).toHaveAttribute("data-statement-count", "1");
      await card.locator("a.politician-card").click();
      const entries = dialog.locator(".timeline-entry");
      await expect(entries).toHaveCount(1);
      await expect(entries.locator("time")).toHaveAttribute(
        "datetime",
        person.date,
      );
      await expect(
        entries.locator(
          'a[href="https://bsky.app/profile/capac.house.gov/post/3n3zw5j74jc2r"]',
        ),
      ).toHaveCount(1);
      await entries.getByText("Evidence & date notes", { exact: true }).click();
      await expect(entries).toContainText("Primary source read");
      await expect(entries).toContainText(
        "Earlier archive/reported sources remain",
      );
      await page.keyboard.press("Escape");
    }
    await search.fill("Grace Meng");
    await expect(card.locator("time")).toHaveText(
      "3 days before Liang’s death",
    );
    await card.locator("a.politician-card").click();
    await expect(dialog.locator(".timeline-entry")).toHaveCount(13);
    const caption = dialog.locator(".timeline-entry").filter({
      has: page.getByRole("heading", {
        name: "Renewed a call for a federal response and prevention funding",
        exact: true,
      }),
    });
    await expect(caption).toHaveCount(1);
    await expect(caption.locator("time")).toHaveText(
      "Dec 8, 2026 · 8:57 PM EST",
    );
    await expect(caption.locator("time")).toHaveAttribute(
      "datetime",
      "2026-12-09T01:57:35.809Z",
    );
    await expect(caption).toContainText("not enacted appropriations");
    await expect(
      caption.locator('a[href*="DgtbsHku4Ml"]').first(),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}
