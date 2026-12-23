import { chromium } from "playwright";
import { experiments } from "../packages/chemistry/src/kernels.ts";
import { mkdirSync, writeFileSync } from "node:fs";
const out = "docs/chemistry/previews";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 900 },
  });
  page.on("pageerror", (e) => console.log(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 160));
  });
  const base = process.env.CHEM_URL || "http://localhost:5173/";
  const shots = new Map();
  let i = 0;
  for (const name of Object.keys(experiments)) {
    i++;
    if (process.argv.length > 2 && !process.argv.includes(String(i))) continue;
    await page.goto(base + "#" + name);
    const lab = page.locator("#preview edu-" + name);
    const canvas = lab.locator("canvas[data-ready]");
    await canvas.waitFor({ timeout: 8000 });
    await page.waitForTimeout(300);
    console.log(i, await lab.locator("output").innerText());
    shots.set(out + "/" + name + ".png", await canvas.screenshot());
    shots.set(out + "/" + name + "-panel.png", await lab.screenshot());
    await lab.locator("[data-trial]").nth(1).click();
    await lab.locator("[data-restore]").waitFor({ timeout: 4000 });
    shots.set(out + "/" + name + "-compare.png", await lab.screenshot());
    await lab.locator("[data-restore]").click();
    await lab.evaluate((el) => el.seek(2));
    await page.waitForTimeout(100);
    shots.set(out + "/" + name + "-end.png", await canvas.screenshot());
  }
  for (const [path, bytes] of shots) writeFileSync(path, bytes);
  writeFileSync(
    "packages/chemistry/manifest.json",
    JSON.stringify(
      Object.entries(experiments).map(([name, e]) => ({
        kind: "edu-" + name,
        ...e,
      })),
      null,
      2,
    ) + "\n",
  );
} finally {
  await browser.close();
}
