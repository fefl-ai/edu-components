import assert from "node:assert/strict";
import { test } from "node:test";
import {
  INQUIRY_GUIDES,
  guidesForComponent,
  inquiryGuide,
  isTrackedInquiryComponent,
  normalizeVisited,
  parseVisited,
  progressFor,
  serializeVisited,
} from "../inquiry-guides.ts";

test("STUDIO01 探究导览覆盖跨学科问题链与可验证步骤", () => {
  assert.equal(INQUIRY_GUIDES.length, 5);
  assert.equal(new Set(INQUIRY_GUIDES.map((guide) => guide.id)).size, 5);
  assert.ok(
    INQUIRY_GUIDES.filter((guide) => guide.subjects.length >= 2).length >= 4,
  );
  for (const guide of INQUIRY_GUIDES) {
    assert.ok(guide.question.endsWith("？"), `${guide.id} question`);
    assert.ok(guide.summary.length >= 20, `${guide.id} summary`);
    assert.ok(guide.takeaway.length >= 20, `${guide.id} takeaway`);
    assert.ok(guide.steps.length >= 3, `${guide.id} steps`);
    const components = guide.steps.map((step) => step.component);
    assert.equal(new Set(components).size, components.length, guide.id);
    for (const step of guide.steps) {
      assert.ok(step.title.length >= 6, `${guide.id}/${step.component} title`);
      assert.ok(step.action.length >= 15, `${guide.id}/${step.component} action`);
      assert.ok(
        step.evidence.length >= 15,
        `${guide.id}/${step.component} evidence`,
      );
    }
  }
});

test("STUDIO01 探究导览建立组件反查与月相关联", () => {
  assert.equal(inquiryGuide("earth-light")?.title, "阳光、昼夜与月相");
  assert.equal(inquiryGuide("missing"), undefined);
  assert.deepEqual(
    guidesForComponent("sci-moon").map((guide) => guide.id),
    ["earth-light"],
  );
  assert.deepEqual(
    guidesForComponent("phy-circuit").map((guide) => guide.id),
    ["circuit-feedback"],
  );
  assert.deepEqual(guidesForComponent("sorter"), []);
  assert.equal(isTrackedInquiryComponent("sci-moon"), true);
  assert.equal(isTrackedInquiryComponent("sorter"), false);
});

test("STUDIO01 探究进度仅记录路径组件并可从本机数据恢复", () => {
  assert.deepEqual(parseVisited(null), new Set());
  assert.deepEqual(parseVisited("{bad json"), new Set());
  assert.deepEqual(parseVisited('{"visited":["sci-moon"]}'), new Set());
  assert.deepEqual(
    parseVisited('["sci-moon","unknown","signal","sci-moon"]'),
    new Set(["sci-moon", "signal"]),
  );
  const encoded = serializeVisited([
    "signal",
    "unknown",
    "sci-moon",
    "signal",
  ]);
  assert.equal(encoded, '["sci-moon","signal"]');
  assert.deepEqual(
    normalizeVisited(["geo-seasons", "sorter", "geo-seasons"]),
    new Set(["geo-seasons"]),
  );
  const first = INQUIRY_GUIDES[0];
  assert.deepEqual(
    progressFor(first, new Set(["geo-seasons", "sci-moon"])),
    { completed: 2, total: 3, percent: 67 },
  );
  assert.deepEqual(progressFor(first, new Set()), {
    completed: 0,
    total: 3,
    percent: 0,
  });
});
