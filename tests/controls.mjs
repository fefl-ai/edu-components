import assert from "node:assert/strict";
export async function checkControls(page) {
  const result = await page.evaluate(async () => {
    const el = document.createElement("edu-signal");
    document.body.append(el);
    const input = {
      version: 1,
      id: "delay",
      kind: el.localName,
      config: {},
      data: { rate: 4 },
    };
    el.input = {
      ...input,
      state: { mode: "demo", frame: 2, params: { rate: 4 } },
    };
    el.interval = 20;
    const frames = [];
    let state;
    el.addEventListener("edu:intent", (e) => {
      state = e.detail.payload;
      frames.push(state.frame);
    });
    el.play();
    await new Promise((r) => setTimeout(r, 130));
    el.input = { ...input, state };
    const result = [frames.slice(), el.frame, el.playing];
    el.remove();
    return result;
  });
  assert.deepEqual(result, [[3], 3, false]);
  await page.evaluate(() => {
    for (const kind of ["edu-parameter", "edu-playback"]) {
      const el = document.createElement(kind);
      el.input = {
        version: 1,
        id: kind,
        kind,
        config:
          kind === "edu-parameter"
            ? { min: -1, max: 1, step: 0.5, label: "增益" }
            : {},
        data: kind === "edu-parameter" ? { value: 0 } : { frames: 3 },
      };
      el.interval = 50;
      document.body.prepend(el);
    }
  });
  const p = page.locator("edu-parameter"),
    bar = page.locator("edu-playback");
  const slider = p.getByRole("slider", { name: "增益" });
  await slider.press("ArrowRight");
  assert.equal(await p.evaluate((el) => el.data.value), 0.5);
  await p.getByText("演示", { exact: true }).click();
  assert.ok(await slider.isDisabled());
  await p.getByText("播放", { exact: true }).click();
  await page.waitForFunction(
    () => document.querySelector("edu-parameter").data.value === 1,
  );
  await bar.getByText("演示", { exact: true }).click();
  await bar.getByText("播放", { exact: true }).click();
  await page.waitForFunction(
    () => document.querySelector("edu-playback").frame === 2,
  );
  assert.equal(await bar.evaluate((el) => el.playing), false);
  await bar.evaluate((el) => {
    el.play();
    el.pause();
  });
  await page.waitForTimeout(125);
  assert.equal(await bar.evaluate((el) => el.frame), 0);
  await bar.evaluate((el) => {
    el.play();
    el.remove();
    document.body.prepend(el);
  });
  await page.waitForTimeout(125);
  assert.deepEqual(await bar.evaluate((el) => [el.frame, el.playing]), [
    0,
    false,
  ]);
  await bar.getByText("下一步", { exact: true }).click();
  assert.equal(await bar.evaluate((el) => el.frame), 1);
  assert.deepEqual(
    await p.evaluate((el) => {
      const input = {
        version: 1,
        id: el.localName,
        kind: el.localName,
        config: { min: -0.3, max: 0.3, step: 0.1 },
        data: { value: -0.2 },
      };
      el.input = input;
      const values = [];
      for (const i of [0, 1, 2, 3, 4, 5, 6]) {
        el.seek(i);
        values.push(el.data.value);
      }
      el.reset();
      values.push(el.data.value);
      return values;
    }),
    [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3, -0.2],
  );
  await page.evaluate(() =>
    document
      .querySelectorAll("edu-playback,edu-parameter")
      .forEach((el) => el.remove()),
  );
  console.log(
    "UI01 delayed ack, native keyboard, pause, replay and remount OK",
  );
}
