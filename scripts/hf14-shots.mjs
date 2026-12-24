// HF14 实拍：积木三视图、等高线剖面、经纬网、食物网的交互/演示/课堂画面。
// 用法：node scripts/hf14-shots.mjs（先 pnpm build）
import { chromium } from "playwright";
import { preview } from "vite";
import { mkdirSync, writeFileSync } from "node:fs";
import mathExamples from "../packages/math/examples.json" with { type: "json" };
import geographyExamples from "../packages/geography/examples.json" with { type: "json" };
import scienceExamples from "../packages/science/examples.json" with { type: "json" };

const components = [
  { name: "math-blocks", example: mathExamples["edu-math-blocks"], three: true },
  { name: "geo-contour", example: geographyExamples["edu-geo-contour"], three: true },
  { name: "geo-graticule", example: geographyExamples["edu-geo-graticule"], three: true },
  { name: "sci-foodweb", example: scienceExamples["edu-sci-foodweb"], three: false },
];

const out = "docs/hf14";
mkdirSync(out, { recursive: true });
const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
const browser = await chromium.launch({ channel: "msedge", args: ["--enable-unsafe-swiftshader"] });
const shots = new Map();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.setDefaultTimeout(25000);
  page.on("pageerror", (e) => console.log("pageerror:", e.message));
  const base = server.resolvedUrls.local[0];
  for (const { name, example, three } of components) {
    await page.goto(base + "#" + name);
    await page.reload();
    const lab = page.locator("#preview edu-" + name);
    await lab.waitFor();
    if (three) {
      await lab.locator("canvas").first().waitFor({ timeout: 20000 });
      await page.waitForTimeout(1200);
    } else {
      await page.waitForTimeout(400);
    }
    shots.set(`${out}/new-${name}.png`, await lab.screenshot());
    await lab.evaluate((el, ex) => {
      el.input = { ...ex, config: { mode: "demo" } };
    }, example);
    await page.waitForTimeout(300);
    await lab.evaluate((el) => el.seek(99));
    await page.waitForTimeout(500);
    shots.set(`${out}/demo-${name}.png`, await lab.screenshot());
    for (const [width, height] of [[1280, 720], [1920, 1080]]) {
      await page.setViewportSize({ width, height });
      await page.goto(base + "#" + name);
      await page.reload();
      await lab.waitFor();
      if (three) await lab.locator("canvas").first().waitFor({ timeout: 20000 });
      await page.locator("#teach").click();
      await page.locator("#lesson-start").click();
      await page.waitForTimeout(700);
      shots.set(`${out}/pc-${name}-${width}.png`, await page.locator("#classroom").screenshot());
      await page.locator("#lesson-close").click();
    }
    await page.setViewportSize({ width: 1280, height: 900 });
    console.log(name, "OK");
  }
  for (const [path, bytes] of shots) writeFileSync(path, bytes);
} finally {
  await browser.close();
  server.httpServer.close();
}
