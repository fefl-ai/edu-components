import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";

const out = "docs/hf15";
const base = process.env.HF15_URL ?? "http://127.0.0.1:4173";
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: "msedge", args: ["--enable-unsafe-swiftshader"] });

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  const open = async (name) => {
    await page.goto(`${base}/#${name}`, { waitUntil: "networkidle" });
    const panel = page.locator(`edu-${name}`);
    await panel.waitFor({ timeout: 15000 });
    await page.waitForTimeout(500);
    return panel;
  };
  const range = async (panel, selector, value) => {
    await panel.locator(selector).evaluate((element, next) => {
      element.value = String(next);
      element.dispatchEvent(new Event("input", { bubbles: true }));
    }, value);
    await panel.evaluate((element) => element.updateComplete);
  };

  const recursion = await open("recursion");
  await recursion.evaluate((element) => { element.seek(4); });
  await recursion.screenshot({ path: `${out}/recursion-mid.png` });
  await recursion.locator('[data-recursion-algorithm="fibonacci"]').click();
  await recursion.evaluate((element) => { element.seek(1000); });
  await recursion.screenshot({ path: `${out}/recursion-fibonacci.png` });

  const wave = await open("phy-wave");
  await wave.locator("[data-wave-superpose]").check();
  await wave.screenshot({ path: `${out}/wave-inphase.png` });
  await range(wave, '[data-wave-control="phaseDifferenceDeg"]', 180);
  await wave.screenshot({ path: `${out}/wave-opposite.png` });

  const forces = await open("phy-forces");
  await forces.screenshot({ path: `${out}/forces-3d.png` });
  await forces.locator('[data-forces-preset="critical"]').click();
  await range(forces, '[data-forces-control="angleDeg"]', 35);
  await forces.screenshot({ path: `${out}/forces-sliding.png` });
  await forces.locator('[data-forces-view="2d"]').click();
  await forces.screenshot({ path: `${out}/forces-2d.png` });

  const seasons = await open("geo-seasons");
  await seasons.screenshot({ path: `${out}/seasons-3d.png` });
  await seasons.locator('[data-seasons-tilt="upright"]').click();
  await seasons.screenshot({ path: `${out}/seasons-upright.png` });
  await seasons.locator('[data-seasons-view="2d"]').click();
  await seasons.screenshot({ path: `${out}/seasons-2d.png` });

  for (const name of ["phy-forces", "geo-seasons"]) {
    const panel = page.locator(`edu-${name}`);
    const canvas = panel.locator("canvas").first();
    if (await canvas.count()) {
      const box = await canvas.boundingBox();
      assert.ok(box && box.width > 100 && box.height > 100, `${name} canvas must be visible`);
    }
  }
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ screenshots: 9, errors, url: base }, null, 2));
} finally {
  await browser.close();
}
