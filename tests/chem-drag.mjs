import assert from "node:assert/strict";

export async function checkChemDrag(page, lab, name) {
  const target = {
    "chem-mass-conservation": ["onPan", 0.27, 0.58, 1],
    "chem-gas-preparation": ["tube", 0.55, 0.44, 1],
    "chem-filtration": ["rodPaperGap", 0.54, 0.4, -1],
  }[name];
  if (!target) return;
  const [key, x, y, direction] = target;
  const canvas = lab.locator("canvas");
  await canvas.scrollIntoViewIfNeeded();
  await canvas.hover({ position: { x: 12, y: 12 } });
  const box = await canvas.boundingBox();
  const start = await lab.evaluate((e) => e.snapshot());
  // Probe near the projected handle, then perform a real captured drag.
  let point;
  for (let i = 0; i < 35 && !point; i++) {
    const px =
      box.x + box.width * x + (i % 2 === 0 ? 1 : -1) * Math.ceil(i / 2) * 3;
    const py = box.y + box.height * y;
    await page.mouse.move(px, py);
    if (await lab.locator('label[data-active][data-key="' + key + '"]').count())
      point = { px, py };
  }
  assert.ok(point, name + " draggable apparatus");
  const { px, py } = point;
  await page.mouse.down();
  await page.mouse.move(px, py + direction * 115, { steps: 5 });
  const changed = await lab.evaluate((e) => e.snapshot());
  assert.equal(changed.progress, start.progress);
  if (key === "tube") assert.ok(changed.params.tube < 0.6);
  else assert.ok(changed.params[key] > start.params[key]);
  await page.mouse.move(px, py - direction * 25, { steps: 5 });
  await page.mouse.up();
  const restored = await lab.evaluate((e) => e.snapshot());
  if (key === "tube") assert.ok(restored.params.tube >= 0.6);
  else assert.equal(restored.params[key], 0);
  await lab.evaluate((el, state) => {
    el.input = {
      kind: el.localName,
      version: 1,
      id: el.localName,
      data: state.params,
    };
  }, start);
}
