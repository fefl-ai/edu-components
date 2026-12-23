import { chromium } from "playwright";
import { preview } from "vite";
import { mkdirSync } from "node:fs";

const out = "docs/hf03";
mkdirSync(out, { recursive: true });
const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.setDefaultTimeout(20000);
  const base = server.resolvedUrls.local[0];
  const open = async (hash) => {
    await page.goto(base + "#" + hash);
    await page.waitForTimeout(2200);
  };
  const rotate = async (canvas) => {
    const box = await canvas.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 230, box.y + box.height / 2 - 60, { steps: 12 });
    await page.mouse.up();
    await page.waitForTimeout(900);
  };

  await open("phy-optics");
  const optics = page.locator("edu-phy-optics");
  await optics.locator("[data-edu-3d] canvas").first().waitFor();
  await page.waitForTimeout(1200);
  await optics.screenshot({ path: `${out}/phy-optics.png` });
  await optics.locator("[data-optics-screen]").evaluate((n) => {
    n.value = "27";
    n.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(800);
  await optics.screenshot({ path: `${out}/phy-optics-defocus.png` });
  await optics.locator("[data-optics-focus]").click();
  await page.waitForTimeout(600);
  await rotate(optics.locator("[data-edu-3d] canvas").first());
  await optics.locator(".stage-3d").screenshot({ path: `${out}/phy-optics-rotated.png` });

  await open("sorter");
  const gantry = page.locator("#preview edu-sorter");
  await gantry.locator("canvas").first().waitFor();
  await page.waitForTimeout(1200);
  await gantry.screenshot({ path: `${out}/sorter.png` });
  await rotate(gantry.locator("canvas").first());
  await gantry.screenshot({ path: `${out}/sorter-rotated.png` });

  await open("knn");
  const board = page.locator("#preview .it-3d-stage");
  await board.locator("canvas").waitFor();
  await page.waitForTimeout(1200);
  await board.screenshot({ path: `${out}/knn.png` });
  await rotate(board.locator("canvas"));
  await board.screenshot({ path: `${out}/knn-rotated.png` });

  console.log("hf03 shots OK");
} finally {
  await browser.close();
  server.httpServer.close();
}
