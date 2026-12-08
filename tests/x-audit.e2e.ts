import { expect, test } from "@playwright/test";

test("omitted NY profiles stay out of public search but remain available for direct submissions", async ({
  page,
}) => {
  await page.goto("./");
  const search = page.getByLabel("Search politicians or offices");
  await search.fill("Alec Brook-Krasny");
  await expect(page.locator(".politician-row")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Submit a data point", exact: true })
    .click();
  await page
    .getByRole("combobox", { name: "Politician’s name", exact: true })
    .fill("Alec Brook-Krasny");
  await expect(
    page.getByRole("textbox", { name: "Position or office", exact: true }),
  ).toHaveValue("New York State Assembly Member · District 46");
  await expect(
    page.locator('#known-politicians option[value="Alec Brook-Krasny"]'),
  ).toHaveCount(1);
});

test("the audit's AOC and undated Jayapal responses and Wahab office correction render honestly", async ({
  page,
}) => {
  await page.goto("./");
  const search = page.getByLabel("Search politicians or offices");
  await search.fill("Alexandria Ocasio-Cortez");
  const card = page.locator(".politician-row");
  await expect(card.locator(".response-badge")).toHaveText("Responded");
  await expect(card.locator("time")).toHaveText("3 days after Liang’s death");
  await expect(card.locator(".card-response-timing")).toHaveClass(
    /timing-late/,
  );
  await page
    .getByRole("link", { name: "Alexandria Ocasio-Cortez", exact: true })
    .click();
  await expect(
    page.getByRole("dialog").locator(".timeline-entry time"),
  ).toHaveText("Dec 7, 2026");
  await page.keyboard.press("Escape");
  await search.fill("Pramila Jayapal");
  await expect(card.locator(".response-badge")).toHaveText("Responded");
  await expect(card.locator(".timing-unknown")).toHaveText("Date unknown");
  await expect(card.locator("time")).toHaveCount(0);
  await search.fill("Aisha Wahab");
  await expect(card.locator(".person-office")).toHaveText(
    "U.S. Representative · CA-14",
  );
  await expect(card.locator(".descent-tag")).toHaveText("Identity unverified");
  await page.getByRole("link", { name: "Aisha Wahab", exact: true }).click();
  await page.getByRole("dialog").locator(".office-details summary").click();
  await expect(page.getByRole("dialog")).toContainText("Former office");
  await expect(page.getByRole("dialog")).toContainText(
    "Exact resignation/end date not established",
  );
});
