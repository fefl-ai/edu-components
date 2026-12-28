import { checkLessons } from "./browser/lessons.mjs";
import { checkClassroom } from "./browser/classroom.mjs";
import { checkOffline } from "./browser/offline.mjs";
import { checkGallery } from "./browser/gallery.mjs";
import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
let browser;
try {
  const channel =
    process.env.EDU_BROWSER_CHANNEL ?? (process.env.CI ? "chromium" : "msedge");
  browser = await chromium.launch({
    ...(channel ? { channel } : {}),
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({
    viewport: { width: 1100, height: 840 },
  });
  // Software WebGL can compile the full chemistry gallery on its first reveal.
  const galleryTimeout = Number(process.env.EDU_GALLERY_TIMEOUT_MS) || 15000;
  page.setDefaultTimeout(galleryTimeout);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const latest = ["math-section", "tech-crank", "phy-field"];
  const newLabs = [...latest, "math-cone", "tech-gears", "phy-pendulum"];
  const open = async (name) => {
    await page.evaluate((id) => (location.hash = id), name);
    await page.locator("edu-" + name).waitFor();
  };
  await checkGallery({
    page,
    open,
    galleryTimeout,
    server,
    browser,
    latest,
    newLabs,
  });
  await checkOffline({ page, open });
  await checkClassroom({ page, open, newLabs });
  await checkLessons({ page });
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  server.httpServer.close();
}
