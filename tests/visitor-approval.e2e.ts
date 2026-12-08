import { expect, test } from "@playwright/test";

test("a missing-politician form can be enriched in moderation and becomes a structured public card", async ({
  page,
}) => {
  const name = `Zz Local-only Review ${Date.now()}`;
  await page.goto("./#contribute");
  await page
    .getByRole("button", { name: "Submit a data point", exact: true })
    .click();
  await page
    .getByRole("combobox", { name: "Politician’s name", exact: true })
    .fill(name);
  await page
    .getByRole("textbox", { name: "Position or office", exact: true })
    .fill("Test-only California representative");
  await page
    .getByRole("checkbox", {
      name: "Personal / substantive social-media statement",
      exact: true,
    })
    .check();
  await page
    .getByRole("textbox", { name: "When?", exact: true })
    .fill("2026-12-07; exact time unknown");
  await page
    .getByRole("textbox", { name: "Evidence link", exact: true })
    .fill("https://example.org/isolated-test-response");
  await page
    .getByRole("button", { name: "Send for private review", exact: true })
    .click();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Saved for private moderator review" }),
  ).toBeVisible();
  await page.goto("./moderate/");
  await page
    .getByLabel("Moderation code", { exact: true })
    .fill("LOCAL-TEST-ONLY-NOT-A-PRODUCTION-ACCESS-CODE");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  const entry = page
    .locator(".moderation-item")
    .filter({ has: page.getByRole("heading", { name, exact: true }) });
  await expect(entry).toBeVisible();
  await expect(
    entry.getByRole("checkbox", { name: "Show Asian tag", exact: true }),
  ).not.toBeChecked();
  await expect(
    entry.getByRole("combobox", {
      name: "Represented state or jurisdiction",
      exact: true,
    }),
  ).toHaveValue("");
  await expect(
    entry.getByLabel("Office information accurate as of", { exact: true }),
  ).toHaveValue("");
  await expect(
    entry.getByRole("checkbox", {
      name: "Personal / substantive social-media statement",
      exact: true,
    }),
  ).toBeChecked();
  await entry
    .getByRole("combobox", {
      name: "Represented state or jurisdiction",
      exact: true,
    })
    .selectOption("CA");
  await entry
    .getByRole("combobox", { name: "Office level", exact: true })
    .selectOption("state");
  await entry
    .getByLabel("Office information accurate as of", { exact: true })
    .fill("2026-12-07");
  await entry
    .getByLabel("Office / profile evidence URL", { exact: true })
    .fill("https://example.org/isolated-test-profile");
  await entry
    .getByLabel("Reason for including the public official", { exact: true })
    .fill(
      "Fictional isolated local end-to-end test of a moderator-verified public office.",
    );
  await entry
    .getByLabel(/Review reason/)
    .fill(
      "An isolated test moderator verified the fixture profile and timing.",
    );
  await entry
    .getByRole("checkbox", { name: /I reviewed the sources, profile metadata/ })
    .check();
  await entry
    .getByRole("button", { name: "Approve and publish", exact: true })
    .click();
  await expect(entry).toHaveCount(0);
  await page.goto("./");
  await page.getByLabel("Search politicians or offices").fill(name);
  const card = page.locator(".politician-row");
  await expect(card).toHaveCount(1);
  await expect(card.locator(".response-badge")).toHaveText("Responded");
  await expect(card.locator(".asian-marker, .descent-tag")).toHaveCount(0);
  await expect(card.locator(".card-action-summary")).toContainText(
    "Personal / substantive post",
  );
  await expect(card.locator(".card-response-timing")).toHaveClass(
    /timing-late/,
  );
  await expect(card).toContainText("3 days after Liang’s death");
  await expect(card.locator("time")).toHaveAttribute("title", /Source date/);
  const admitted = await (
    await fetch("http://127.0.0.1:8787/v1/public")
  ).json();
  expect(
    admitted.records.find(
      (record: { profile: { name: string } }) => record.profile.name === name,
    ).showAsianTag,
  ).toBe(false);
  expect(
    admitted.records.find(
      (record: { profile: { name: string } }) => record.profile.name === name,
    ).reaction.actions,
  ).toEqual(["social-personal"]);
  await page.getByRole("link", { name, exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText(
    "Independent human review not recorded",
  );
});
