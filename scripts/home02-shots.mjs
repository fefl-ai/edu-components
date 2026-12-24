import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";

const out = "docs/home-redesign";
const url = process.env.HOME02_URL ?? "http://127.0.0.1:4173/";
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader"],
});

try {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 900 },
    deviceScaleFactor: 1,
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("response", (response) => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });

  await page.goto(url, { waitUntil: "networkidle" });
  await page.locator('#museum-canvas canvas[data-museum-scene="dark-tech"]').waitFor({
    timeout: 15000,
  });
  await page.waitForTimeout(1800);
  assert.equal(await page.locator("[data-exhibit]").count(), 14);
  await page.screenshot({ path: `${out}/implementation-1600.png` });

  await page.locator('[data-hall="geography"]').click();
  await page.waitForTimeout(1400);
  assert.equal(await page.locator("[data-exhibit]").count(), 1);
  assert.equal(await page.locator("#museum-enter").getAttribute("href"), "#geo-graticule");
  await page.screenshot({ path: `${out}/implementation-geography.png` });

  await page.locator("#museum-reset").click();
  await page.waitForTimeout(1400);
  await page.locator("#museum-zoom-in").click();
  await page.waitForTimeout(1100);
  await page.screenshot({ path: `${out}/implementation-zoom.png` });
  await page.locator("#museum-zoom-out").click();
  await page.locator("#museum-fullscreen").click();
  await page.waitForFunction(() => document.fullscreenElement === document.documentElement);
  await page.locator("#museum-fullscreen").click();
  await page.waitForFunction(() => !document.fullscreenElement);

  for (const [width, height] of [[1366, 768], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    await page.locator("#museum-reset").click();
    await page.waitForTimeout(1400);
    await page.screenshot({ path: `${out}/implementation-${width}.png` });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    const layout = await page.evaluate(() => {
      const dock = document.querySelector(".museum-dock").getBoundingClientRect();
      const plaque = document.querySelector(".exhibit-plaque").getBoundingClientRect();
      return {
        dockInside: dock.left >= 0 && dock.right <= innerWidth && dock.bottom <= innerHeight,
        plaqueAboveDock: plaque.bottom <= dock.top + 2,
      };
    });
    assert.deepEqual(layout, { dockInside: true, plaqueAboveDock: true });
  }

  await page.locator('[data-hall="chemistry"]').click();
  assert.equal(await page.locator("[data-exhibit]").count(), 8);
  await page.locator("#museum-next").click();
  const selected = await page.locator('[data-exhibit][aria-current="true"]').getAttribute("data-exhibit");
  await page.locator("#museum-enter").click();
  await page.locator(`edu-${selected}`).waitFor();
  await page.locator("#detail a[href='#gallery']").click();
  await page.locator("#museum-canvas canvas").waitFor({ timeout: 15000 });
  assert.equal(await page.locator("#museum-enter").getAttribute("href"), `#${selected}`);
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ url, errors, screenshots: 5, selected, layout: "1600/1366/1920 passed" }, null, 2));
} finally {
  await browser.close();
}
