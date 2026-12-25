import assert from "node:assert/strict";

const normColor = (c) => {
  const m = String(c).match(/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i);
  if (!m) return String(c).toLowerCase();
  return (
    "#" +
    [m[1], m[2], m[3]]
      .map((n) => Number(n).toString(16).padStart(2, "0"))
      .join("")
  );
};

const material = (color, roughness, metalness) => ({
  color: normColor(color),
  roughness,
  metalness,
});

export async function checkQa(page, open) {
  await open("signal");
  const signal = page.locator("edu-signal");
  const validation = await signal.evaluate(async (el) => {
    const valid = {
      version: 1,
      id: "strict-input",
      kind: "edu-signal",
      config: {},
      data: { hz: 5, rate: 10, shape: 0, bits: 3 },
    };
    let error;
    el.addEventListener(
      "edu:error",
      (event) => (error = event.detail.payload),
      {
        once: true,
      },
    );
    el.input = valid;
    const before = el.snapshot();
    el.input = { ...valid, data: { ...valid.data, unexpected: 1 } };
    await el.updateComplete;
    return { before, after: el.snapshot(), error };
  });
  assert.deepEqual(validation.after, validation.before);
  assert.equal(validation.error.code, "SCHEMA");
  assert.equal(validation.error.path, "data.unexpected");

  await open("sorter");
  const sorter = page.locator("#preview edu-sorter");
  await sorter.locator("canvas").waitFor();
  const cssTheme = await sorter.evaluate((el) => {
    const preview = document.querySelector("#preview");
    preview.classList.add("alt");
    el.refreshTheme();
    const themed = el.beltMaterial();
    preview.classList.remove("alt");
    el.refreshTheme();
    return { themed, restored: el.beltMaterial() };
  });
  assert.deepEqual(
    { ...cssTheme.themed, color: normColor(cssTheme.themed.color) },
    material("#8a4634", 0.43, 0.12),
  );
  assert.deepEqual(
    { ...cssTheme.restored, color: normColor(cssTheme.restored.color) },
    material("#314956", 0.43, 0.12),
  );

  const mounts = await page.evaluate(async () => {
    const preview = document.querySelector("#preview");
    const make = async (index, materials) => {
      const el = document.createElement("edu-sorter");
      el.id = "qa-" + index;
      el.style.setProperty("--edu-mat-belt-color", "#2266aa");
      el.style.setProperty("--edu-mat-belt-roughness", "0.61");
      el.style.setProperty("--edu-mat-belt-metalness", "0.27");
      el.input = {
        version: 1,
        id: "qa-" + index,
        kind: "edu-sorter",
        config: {},
        data: {},
        ...(materials ? { materials } : {}),
      };
      const ready = new Promise((resolve, reject) => {
        el.addEventListener("edu:ready", resolve, { once: true });
        el.addEventListener("edu:error", (event) => reject(event.detail), {
          once: true,
        });
      });
      preview.append(el);
      await ready;
      await el.updateComplete;
      return el;
    };

    const resolved = [];
    const resources = [];
    for (let index = 0; index < 10; index++) {
      const override =
        index === 1
          ? { color: "#dd5522", roughness: 0.73, metalness: 0.33 }
          : undefined;
      const el = await make(index, override ? { belt: override } : undefined);
      resolved.push(el.beltMaterial());

      const canvas = el.shadowRoot.querySelector("canvas");
      el.draw();
      const before = canvas.toDataURL();
      el.style.setProperty(
        "--edu-mat-belt-color",
        index % 2 ? "#22cc88" : "#cc8822",
      );
      el.refreshTheme();
      const after = canvas.toDataURL();
      el.remove();
      await new Promise((resolve) => requestAnimationFrame(resolve));
      resources.push({
        changed: before !== after,
        cleaned:
          el.draw === undefined &&
          el.cleanup === undefined &&
          el.shadowRoot.querySelector("canvas") !== canvas,
      });
    }

    const first = await make("limit-a");
    const second = document.createElement("edu-sorter");
    second.id = "limit-b";
    second.input = {
      version: 1,
      id: "limit-b",
      kind: "edu-sorter",
      config: {},
      data: {},
    };
    const limited = new Promise((resolve) => {
      second.addEventListener(
        "edu:error",
        (event) => resolve(event.detail.payload.message),
        { once: true },
      );
    });
    preview.append(second);
    const limitError = await limited;
    await second.updateComplete;
    const rejected = second.draw === undefined;
    first.remove();
    second.remove();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    return { resolved, resources, limitError, rejected };
  });

  assert.deepEqual(mounts.resolved[0], material("#2266aa", 0.61, 0.27));
  assert.deepEqual(mounts.resolved[1], material("#dd5522", 0.73, 0.33));
  assert.ok(
    mounts.resources.every(
      (item, index) => item.changed === (index !== 1) && item.cleaned,
    ),
    JSON.stringify(mounts.resources),
  );
  assert.match(mounts.limitError, /CONTEXT_LIMIT/);
  assert.equal(mounts.rejected, true);
}
