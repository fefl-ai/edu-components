// 发布前干净宿主冒烟：node scripts/host-smoke.mjs
// 对各学科包分别安装 dist tarball，挂载代表组件并确认零运行时错误。
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";

const CASES = [
  { name: "math", subpath: "/section", reg: "registerMathSection", tag: "edu-math-section", three: true, wait: "edu-math-section canvas", json: true },
  { name: "tech", subpath: "/crank", reg: "registerTechCrank", tag: "edu-tech-crank", three: true, wait: "edu-tech-crank canvas", json: true },
  { name: "physics", subpath: "/field", reg: "registerPhysicsField", tag: "edu-phy-field", three: true, wait: "edu-phy-field canvas", json: true },
  { name: "math", subpath: "/cone", reg: "registerMathCone", tag: "edu-math-cone", three: true, wait: "edu-math-cone canvas", json: true },
  { name: "physics", subpath: "/pendulum", reg: "registerPhysicsPendulum", tag: "edu-phy-pendulum", three: true, wait: "edu-phy-pendulum canvas", json: true },
  { name: "tech", subpath: "/gears", reg: "registerTechGears", tag: "edu-tech-gears", three: true, wait: "edu-tech-gears canvas", json: true },
  { name: "math", subpath: "/fraction", reg: "registerMathFraction", tag: "edu-math-fraction", three: false, wait: "edu-math-fraction [data-fraction-status][data-relation=equal]", json: true },
  { name: "physics", subpath: "/lever", reg: "registerPhysicsLever", tag: "edu-phy-lever", three: false, wait: "edu-phy-lever [data-lever-status][data-balanced=true]", json: true },
  { name: "math", subpath: "/transform", reg: "registerMathTransform", tag: "edu-math-transform", three: false, wait: "edu-math-transform [data-transform-area-preserved=true]", json: true },
  { name: "physics", subpath: "/buoyancy", reg: "registerPhysicsBuoyancy", tag: "edu-phy-buoyancy", three: false, wait: "edu-phy-buoyancy [data-buoyancy-metric=buoyant]", json: true },
  { name: "physics", subpath: "/wave", reg: "registerPhysicsWave", tag: "edu-phy-wave", three: false, wait: "edu-phy-wave [data-wave-speed]", json: true },
  { name: "physics", subpath: "/forces", reg: "registerPhysicsForces", tag: "edu-phy-forces", three: true, wait: "edu-phy-forces [data-forces-status]", json: true },
  { name: "science", subpath: "/heat", reg: "registerScienceHeat", tag: "edu-sci-heat", three: false, wait: "edu-sci-heat [data-heat-curve='0:copper']", json: true },
  { name: "science", subpath: "/moon", reg: "registerScienceMoon", tag: "edu-sci-moon", three: true, wait: "edu-sci-moon .numbers", json: true },
  { name: "math", subpath: "/blocks", reg: "registerMathBlocks", tag: "edu-math-blocks", three: true, wait: "edu-math-blocks [data-blocks-status]", json: true },
  { name: "math", subpath: "/cylinder", reg: "registerMathCylinder", tag: "edu-math-cylinder", three: true, wait: "edu-math-cylinder [data-total]", json: true },
  { name: "geography", subpath: "/contour", reg: "registerGeographyContour", tag: "edu-geo-contour", three: true, wait: "edu-geo-contour [data-contour-slope]", json: true },
  { name: "geography", subpath: "/graticule", reg: "registerGeographyGraticule", tag: "edu-geo-graticule", three: true, wait: "edu-geo-graticule [data-graticule-longitude-diff]", json: true },
  { name: "geography", subpath: "/seasons", reg: "registerGeographySeasons", tag: "edu-geo-seasons", three: true, wait: "edu-geo-seasons [data-seasons-daylight]", json: true },
  { name: "science", subpath: "/circuit", reg: "registerScienceCircuit", tag: "edu-sci-circuit", three: false, wait: "edu-sci-circuit [data-sci-circuit-summary]", json: true },
  { name: "science", subpath: "/shadow", reg: "registerScienceShadow", tag: "edu-sci-shadow", three: false, wait: "edu-sci-shadow [data-sci-shadow-summary]", json: true },
  { name: "tech", subpath: "/system", reg: "registerTechSystem", tag: "edu-tech-system", three: false, wait: "edu-tech-system [data-tech-system-summary]", json: true },
  { name: "tech", subpath: "/control", reg: "registerTechControl", tag: "edu-tech-control", three: false, wait: "edu-tech-control [data-tech-control-summary]", json: true },
  { name: "geography", subpath: "/climate", reg: "registerGeographyClimate", tag: "edu-geo-climate", three: false, wait: "edu-geo-climate [data-geo-climate-summary]", json: true },
  { name: "geography", subpath: "/wind", reg: "registerGeographyWind", tag: "edu-geo-wind", three: false, wait: "edu-geo-wind [data-geo-wind-summary]", json: true },
  { name: "geography", subpath: "/plate", reg: "registerGeographyPlate", tag: "edu-geo-plate", three: false, wait: "edu-geo-plate [data-geo-plate-summary]", json: true },
  { name: "science", subpath: "/foodweb", reg: "registerScienceFoodweb", tag: "edu-sci-foodweb", three: false, wait: "edu-sci-foodweb [data-foodweb-path-count]", json: true },
  { name: "math", reg: "registerMath", tag: "edu-math-function", three: false, wait: "edu-math-function svg", json: true },
  { name: "physics", reg: "registerPhysics", tag: "edu-phy-optics", three: true, wait: "edu-phy-optics canvas", json: true },
  { name: "tech", reg: "registerTech", tag: "edu-tech-structure", three: true, wait: "edu-tech-structure canvas", json: true },
  { name: "chemistry", reg: "registerChemistry", tag: "edu-chem-water-electrolysis", three: true, wait: "edu-chem-water-electrolysis canvas", json: false },
];

const { file: coreFile } = JSON.parse(readFileSync("dist/core-release.json", "utf8"));
const channel = process.env.EDU_BROWSER_CHANNEL || (process.env.CI ? "chromium" : "msedge");
const browser = await chromium.launch({
  channel,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const c of CASES) {
    const { file } = JSON.parse(readFileSync(`dist/${c.name}-release.json`, "utf8"));
    const root = mkdtempSync(resolve(tmpdir(), `edu-smoke-${c.name}-`));
    const deps = {
      "@cleverfengliang/core": "file:" + coreFile.replaceAll("\\", "/"),
      [`@cleverfengliang/${c.name}`]: "file:" + file.replaceAll("\\", "/"),
    };
    if (c.three) deps.three = "0.180.0";
    writeFileSync(resolve(root, "package.json"), JSON.stringify({
      name: "smoke",
      private: true,
      type: "module",
      dependencies: deps,
      overrides: { "@cleverfengliang/core": "file:" + coreFile.replaceAll("\\", "/") },
    }));
    try {
      execFileSync("npm", ["install", "--ignore-scripts", "--offline"], { cwd: root, stdio: "pipe", shell: true });
    } catch {
      execFileSync("npm", ["install", "--ignore-scripts"], { cwd: root, stdio: "inherit", shell: true });
    }
    const main = c.json
      ? `import {${c.reg}} from '@cleverfengliang/${c.name}${c.subpath ?? ""}';
import manifest from '@cleverfengliang/${c.name}/manifest.json' with {type:'json'};
${c.reg}();
const ex = manifest.components.find((x) => x.tag === '${c.tag}').example;
const el = document.createElement('${c.tag}'); el.input = ex; document.body.append(el);`
      : `import {${c.reg}} from '@cleverfengliang/${c.name}${c.subpath ?? ""}';
${c.reg}();
const el = document.createElement('${c.tag}');
el.input = {version:1,id:'x',kind:'${c.tag}',config:{mode:'interactive'},data:{}};
document.body.append(el);`;
    writeFileSync(resolve(root, "main.js"), main);
    writeFileSync(resolve(root, "index.html"), '<!doctype html><body><script type="module" src="/main.js"></script></body>');
    const server = await createServer({ root, configFile: false, server: { host: "127.0.0.1", port: 0 }, optimizeDeps: { force: true } });
    try {
      await server.listen();
      const page = await browser.newPage();
      page.setDefaultTimeout(15000);
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(server.resolvedUrls.local[0]);
      await page.locator(c.wait).waitFor();
      await page.waitForTimeout(800);
      assert.deepEqual(errors, [], `${c.name} 运行时错误：${errors.join(" | ")}`);
      await page.close();
      console.log(`SMOKE OK ${c.name} (${c.tag})`);
    } finally {
      await server.close();
    }
  }
} finally {
  await browser.close();
}
console.log("all host smokes passed");
