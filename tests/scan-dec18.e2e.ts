import { expect, test } from "@playwright/test";

for (const width of [390, 1280]) {
  test(`former funeral participants retain natural office labels and reported caption precision at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route("http://127.0.0.1:8787/v1/public", (route) =>
      route.fulfill({ json: { records: [], suppressedStarterIds: [] } }),
    );
    await page.goto("./#person=rachel-storch");
    const dialog = page.getByRole("dialog");
    await expect(dialog.locator("#profile-name")).toHaveText("Rachel Storch");
    await expect(dialog).toContainText(
      "Missouri State Representative · District 64",
    );
    await expect(dialog).toContainText("Former office");
    await expect(dialog).not.toContainText("Former former");
    await expect(dialog.locator(".timeline-entry")).toHaveCount(1);
    await expect(dialog.locator(".timeline-entry")).toContainText(
      "does not establish funeral-stage remarks",
    );
    await page.goto("./#person=mark-levine");
    await expect(dialog.locator("#profile-name")).toHaveText("Mark Levine");
    const caption = dialog.locator(".timeline-entry").filter({
      has: page.getByRole("heading", {
        name: "Reported funeral attendance, with a caption spelling caveat",
        exact: true,
      }),
    });
    await expect(caption).toContainText("spells his surname Levin");
    await expect(caption.locator(".statement-note")).toHaveCount(0);
    await expect(caption.locator("time")).toHaveText("Dec 18, 2026");
    await expect(caption).not.toContainText("Rally / protest");
  });

  test(`funeral participation keeps neutral memorial labels and personally attributed source distinctions at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route("http://127.0.0.1:8787/v1/public", (route) =>
      route.fulfill({ json: { records: [], suppressedStarterIds: [] } }),
    );
    await page.goto("./#person=julie-menin");
    const dialog = page.getByRole("dialog");
    await expect(dialog.locator("#profile-name")).toHaveText("Julie Menin");
    const attendance = dialog.locator(".timeline-entry").filter({
      has: page.getByRole("heading", {
        name: "Attended the public funeral",
        exact: true,
      }),
    });
    await expect(attendance).toHaveCount(1);
    await expect(attendance.locator("time")).toHaveText("Dec 18, 2026");
    await expect(attendance.locator(".statement-note")).toHaveCount(0);
    await expect(attendance).not.toContainText("Rally / protest");
    await expect(
      attendance.getByRole("link", { name: /VINnews/ }),
    ).toBeVisible();
    await page.goto("./#person=letitia-james");
    await expect(dialog.locator("#profile-name")).toHaveText("Letitia James");
    const remarks = dialog.locator(".timeline-entry").filter({
      has: page.getByRole("heading", {
        name: "Addressed mourners at the public funeral",
        exact: true,
      }),
    });
    await expect(remarks.locator(".statement-note")).toHaveCount(1);
    await expect(remarks.locator("time")).toHaveText("Dec 18, 2026");
    await expect(
      dialog.locator(".liang-index-details .record-heading strong"),
    ).toHaveText("5/5");
    await expect(remarks).toContainText("Intelligencer directly quotes");
    await page.goto("./#person=hillary-clinton");
    await expect(dialog.locator("#profile-name")).toHaveText("Hillary Clinton");
    await expect(dialog.locator(".timeline-entry")).toHaveCount(1);
    await expect(dialog).toContainText("Former office");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}
