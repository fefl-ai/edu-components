// HF13 实拍：新组件交互/课堂/演示画面，化学 C01/C04/C05 对照与绘制调用采样。
// 用法：node scripts/hf13-shots.mjs（先 pnpm build）
import { chromium } from "playwright";
import { preview } from "vite";
import { mkdirSync, writeFileSync } from "node:fs";
import mathExamples from "../packages/math/examples.json" with { type: "json" };
import physicsExamples from "../packages/physics/examples.json" with { type: "json" };
import scienceExamples from "../packages/science/examples.json" with { type: "json" };

const examples = {
  "math-transform": mathExamples["edu-math-transform"],
  "phy-buoyancy": physicsExamples["edu-phy-buoyancy"],
  "sci-heat": scienceExamples["edu-sci-heat"],
};

const out = "docs/hf13";
mkdirSync(out, { recursive: true });
const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
const browser = await chromium.launch({ channel: "msedge", args: ["--enable-unsafe-swiftshader"] });
const shots = new Map();
const drawSamples = {};
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.setDefaultTimeout(20000);
  page.on("pageerror", (e) => console.log("pageerror:", e.message));
  const base = server.resolvedUrls.local[0];

  // 新 2D 组件：交互、演示末帧、课堂两档。
  for (const name of ["math-transform", "phy-buoyancy", "sci-heat"]) {
    await page.goto(base + "#" + name);
    const lab = page.locator("#preview edu-" + name);
    await lab.waitFor();
    await page.waitForTimeout(400);
    shots.set(`${out}/new-${name}.png`, await lab.screenshot());
    await lab.evaluate((el, example) => {
      el.input = { ...example, config: { mode: "demo" } };
    }, examples[name]);
    await page.waitForTimeout(200);
    await lab.evaluate((el) => el.seek(99));
    await page.waitForTimeout(300);
    shots.set(`${out}/demo-${name}.png`, await lab.screenshot());
    for (const [width, height] of [[1280, 720], [1920, 1080]]) {
      await page.setViewportSize({ width, height });
      await page.goto(base + "#" + name);
      await lab.waitFor();
      await page.locator("#teach").click();
      await page.locator("#lesson-start").click();
      await page.waitForTimeout(400);
      shots.set(`${out}/pc-${name}-${width}.png`, await page.locator("#classroom").screenshot());
      await page.locator("#lesson-close").click();
    }
    await page.setViewportSize({ width: 1280, height: 900 });
    console.log(name, "OK");
  }

  // 化学：默认视角绘制调用采样 + 改后/演示/大屏对照。
  await page.addInitScript(() => {
    window.__drawCalls = 0;
    const wrap = (proto, method) => {
      const original = proto[method];
      if (!original) return;
      proto[method] = function (...args) {
        window.__drawCalls++;
        return original.apply(this, args);
      };
    };
    for (const proto of [WebGL2RenderingContext.prototype, WebGLRenderingContext.prototype]) {
      for (const method of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"]) wrap(proto, method);
      const clear = proto.clear;
      proto.clear = function (mask) {
        if (mask & this.COLOR_BUFFER_BIT) window.__drawCalls = 0;
        return clear.call(this, mask);
      };
    }
  });
  for (const name of ["chem-molecule-diffusion", "chem-mass-conservation", "chem-gas-preparation"]) {
    await page.goto(base + "#" + name);
    await page.reload();
    const lab = page.locator("#preview edu-" + name);
    const canvas = lab.locator("canvas[data-ready]");
    await canvas.waitFor({ timeout: 15000 });
    await page.waitForTimeout(1900);
    drawSamples[name] = await page.evaluate(() => window.__drawCalls);
    shots.set(`${out}/after-${name}.png`, await lab.screenshot());
    await lab.evaluate((el) => el.seek(2));
    await page.waitForTimeout(300);
    shots.set(`${out}/demo-${name}.png`, await lab.screenshot());
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto(base + "#" + name);
    await page.reload();
    await lab.locator("canvas[data-ready]").waitFor({ timeout: 15000 });
    await lab.locator("[data-trial]").nth(1).click();
    await lab.locator("[data-restore]").waitFor({ timeout: 5000 });
    await page.waitForTimeout(600);
    shots.set(`${out}/big-${name}.png`, await lab.screenshot());
    await page.setViewportSize({ width: 1280, height: 900 });
    console.log(name, "OK", drawSamples[name]);
  }
  for (const [path, bytes] of shots) writeFileSync(path, bytes);
  writeFileSync(`${out}/draw-samples.json`, JSON.stringify(drawSamples, null, 2) + "\n");
} finally {
  await browser.close();
  server.httpServer.close();
}
