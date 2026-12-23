import { chromium } from "playwright";
import { preview } from "vite";
import { mkdirSync } from "node:fs";

const hashes = process.argv.slice(2);
if (!hashes.length) {
  console.error("usage: node scripts/hf-shots.mjs <hash> [hash...]");
  process.exit(1);
}
const out = "docs/hf-rollout";
mkdirSync(out, { recursive: true });
const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
const browser = await chromium.launch({ channel: "msedge", args: ["--enable-unsafe-swiftshader"] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.setDefaultTimeout(20000);
  const base = server.resolvedUrls.local[0];
  for (const hash of hashes) {
    await page.goto(hash === "museum" ? base : base + "#" + hash);
    await page.waitForTimeout(2400);
    const stage =
      hash === "museum"
        ? page.locator("#museum-home")
        : page.locator("#preview .it-3d-stage, #preview .stage-3d, #preview edu-sorter").first();
    const target = (await stage.count()) ? stage : page.locator("#preview");
    const canvas = target.locator("canvas").first();
    if (!(await canvas.count())) {
      const toggle = page.locator('#preview button', { hasText: "3D 视图" }).first();
      if (await toggle.count()) {
        await toggle.click();
        await page.waitForTimeout(1500);
      }
    }
    await canvas.waitFor();
    await page.waitForTimeout(900);
    await target.screenshot({ path: `${out}/${hash}.png` });
    const box = await canvas.boundingBox();
    if (box) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 + 230, box.y + box.height / 2 - 60, { steps: 12 });
      await page.mouse.up();
      await page.waitForTimeout(900);
      await target.screenshot({ path: `${out}/${hash}-rotated.png` });
    }
    console.log(hash + " OK");
  }
} finally {
  await browser.close();
  server.httpServer.close();
}
