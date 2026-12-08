import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { hasAsianTag } from "../src/lib/tracker";
import { personSchema } from "../src/lib/schema";

const people = personSchema.array().parse(
  ["people.json", "people-extra.json", "people-ny.json"].flatMap((file) => {
    const rows: unknown = JSON.parse(
      readFileSync(new URL(`../data/${file}`, import.meta.url), "utf8"),
    );
    if (!Array.isArray(rows))
      throw new Error(`Expected profile rows in ${file}`);
    return rows;
  }),
);
const marked = people.filter(hasAsianTag);
const samples = [...marked]
  .sort((a, b) => b.name.length - a.name.length || a.id.localeCompare(b.id))
  .slice(0, 3);

for (const width of [390, 1280]) {
  test(`respondent source facts are retained independently of markers at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("./");
    for (const { name, components, tagged } of [
      {
        name: "Chi Ossé",
        components: ["Chinese", "Black", "Haitian-American"],
        tagged: false,
      },
      { name: "Phil Wong", components: ["Chinese heritage"], tagged: true },
    ]) {
      await page.getByLabel("Search politicians or offices").fill(name);
      const card = page.locator(".politician-row");
      await expect(card).toHaveCount(1);
      await expect(card.locator("h3 .asian-marker")).toHaveCount(
        tagged ? 1 : 0,
      );
      await expect(card.locator(".response-badge")).toHaveText("Responded");
      await page.getByRole("link", { name, exact: true }).click();
      await expect(
        page.getByRole("dialog").locator("#profile-name .asian-marker"),
      ).toHaveCount(tagged ? 1 : 0);
      for (const text of components)
        await expect(
          page.getByRole("dialog").locator(".profile-facts"),
        ).toContainText(text);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.keyboard.press("Escape");
      const toggle = page.getByRole("button", {
        name: "Asian only",
        exact: true,
      });
      await toggle.click();
      await expect(card).toHaveCount(tagged ? 1 : 0);
      await toggle.click();
    }
  });
}

for (const width of [360, 390, 1280]) {
  test(`name markers stay inline and agree with the filter at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("./");
    const toggle = page.getByRole("button", {
      name: "Asian only",
      exact: true,
    });
    await toggle.click();
    await expect(page.locator("#list-title span")).toHaveText(
      String(marked.length),
    );
    const search = page.getByLabel("Search politicians or offices");
    for (const person of samples) {
      await search.fill(person.name);
      const card = page.locator(".politician-row");
      await expect(card).toHaveCount(1);
      await expect(card.locator("h3 .asian-marker")).toHaveText("Asian");
      const faces = await page.evaluate(async () =>
        (
          await document.fonts.load(
            'italic 500 12px "DM Sans Variable"',
            "Asian",
          )
        ).map((face) => ({ style: face.style, status: face.status })),
      );
      expect(
        faces.some(
          (face) => face.style === "italic" && face.status === "loaded",
        ),
      ).toBe(true);
      const geometry = await card.evaluate((row) => {
        const heading = row.querySelector("h3")!;
        const name = heading.querySelector("span")!;
        const tag = heading.querySelector("em")!;
        const label = tag.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(name);
        const lines = [...range.getClientRects()];
        const last = lines.at(-1)!;
        const end = row.getBoundingClientRect().right;
        return {
          italic: getComputedStyle(tag).fontStyle,
          quiet:
            parseFloat(getComputedStyle(tag).fontSize) <
            parseFloat(getComputedStyle(heading).fontSize),
          label: {
            left: label.left,
            right: label.right,
            top: label.top,
            bottom: label.bottom,
          },
          last: { right: last.right, top: last.top, bottom: last.bottom },
          cardRight: end,
          noOverflow: document.documentElement.scrollWidth <= innerWidth,
        };
      });
      expect(geometry.italic).toBe("italic");
      expect(geometry.quiet).toBe(true);
      expect(geometry.label.left).toBeGreaterThanOrEqual(geometry.last.right);
      expect(geometry.label.top).toBeLessThan(geometry.last.bottom);
      expect(geometry.label.bottom).toBeGreaterThan(geometry.last.top);
      expect(geometry.label.right).toBeLessThanOrEqual(geometry.cardRight);
      expect(geometry.noOverflow).toBe(true);
      const link = page.getByRole("link", { name: person.name, exact: true });
      await link.focus();
      await page.keyboard.press("Enter");
      await expect(page.getByRole("dialog")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(link).toBeFocused();
    }
    await page.goto("./");
    await expect(page.locator(".descent-tag")).toHaveCount(0);
    expect(
      (await page.locator(".politician-row").allTextContents()).join(" "),
    ).not.toContain("Identity unverified");
    await expect(page.locator("h1")).toHaveText(
      "A public record of politicians’ responses on the murder of Jacky Jie Cai Liang",
    );
    const emphasis = await page.locator(".civic-stance").evaluate((node) => {
      const strong = node.querySelector("strong")!;
      return {
        strong: strong.textContent,
        normalWeight: getComputedStyle(node).fontWeight,
        boldWeight: getComputedStyle(strong).fontWeight,
      };
    });
    expect(emphasis.strong).toBe(
      "We ask public officials for accountability because serving the public is their responsibility.",
    );
    expect(Number(emphasis.boldWeight)).toBeGreaterThan(
      Number(emphasis.normalWeight),
    );
  });
}
