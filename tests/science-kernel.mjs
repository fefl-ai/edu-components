// 小学科学包内核与契约测试（HF13 起）。
import assert from "node:assert/strict";
import { test } from "node:test";
import { schemas, validateScienceInput } from "../packages/science/src/contracts.ts";
import {
  HEAT_DEFAULT_PARAMS,
  HEAT_DEFAULT_TOLERANCE_C,
  HEAT_MATERIALS,
  HeatInputError,
  evaluateHeat,
  isThermalEquilibrium,
  temperatureAt,
  temperatureDifferenceAt,
} from "../packages/science/src/kernels.ts";

test("SCI00 科学包契约边界：未知组件拒收并给出结构化错误", () => {
  assert.equal(typeof schemas, "object");
  const err = validateScienceInput({
    version: 1,
    id: "sci-probe",
    kind: "edu-sci-unknown",
    config: {},
    data: {},
  });
  assert.ok(err);
  assert.equal(err.code, "KIND");
  assert.equal(err.path, "kind");
  assert.ok(err.hint.length > 0);
  const nullErr = validateScienceInput(null);
  assert.ok(nullErr);
  assert.equal(nullErr.code, "KIND");
});

test("SCI01 热传递模型：三材料曲线严格服从指数趋近式且铜快于铝快于玻璃和木", () => {
  const params = {
    ...HEAT_DEFAULT_PARAMS,
    materials: ["copper", "aluminum", "wood"],
    initialTemperatureC: 20,
    environmentTemperatureC: 80,
    durationMin: 30,
    timeMin: 2,
  };
  const result = evaluateHeat(params);
  const expectedCopper =
    80 - (80 - 20) * Math.exp(-HEAT_MATERIALS.copper.k * 2);

  assert.ok(HEAT_MATERIALS.copper.k > HEAT_MATERIALS.aluminum.k);
  assert.ok(HEAT_MATERIALS.aluminum.k > HEAT_MATERIALS.glass.k);
  assert.ok(HEAT_MATERIALS.glass.k > HEAT_MATERIALS.wood.k);
  assert.ok(Math.abs(result.blocks[0].temperatureC - expectedCopper) < 1e-6);
  assert.ok(result.blocks[0].temperatureC > result.blocks[1].temperatureC);
  assert.ok(result.blocks[1].temperatureC > result.blocks[2].temperatureC);
  assert.equal(result.series.length, 61);
  assert.equal(result.series[0].timeMin, 0);
  assert.equal(result.series.at(-1).timeMin, 30);
  assert.ok(Math.abs(result.maxDifferenceC - (result.blocks[0].temperatureC - result.blocks[2].temperatureC)) < 1e-6);
  assert.ok(Math.abs(
    temperatureDifferenceAt(params, "copper", "wood", 2) -
      result.maxDifferenceC,
  ) < 1e-6);
  assert.equal(
    temperatureAt("copper", 20, 80, 2),
    result.blocks[0].temperatureC,
  );
});

test("SCI02 反例一：同一时刻铜比木热，但充分长时间后都趋近环境温度", () => {
  const early = evaluateHeat({
    ...HEAT_DEFAULT_PARAMS,
    materials: ["copper", "aluminum", "wood"],
    timeMin: 1,
  });
  const copper = early.blocks.find((block) => block.material === "copper");
  const wood = early.blocks.find((block) => block.material === "wood");
  assert.ok(copper.temperatureC > wood.temperatureC);

  const lateParams = {
    ...HEAT_DEFAULT_PARAMS,
    materials: ["copper", "aluminum", "wood"],
    durationMin: 30,
    timeMin: 30,
  };
  const late = evaluateHeat(lateParams);
  const lateCopper = late.blocks.find((block) => block.material === "copper");
  const lateWood = late.blocks.find((block) => block.material === "wood");
  assert.ok(Math.abs(lateCopper.temperatureC - 80) < HEAT_DEFAULT_TOLERANCE_C);
  assert.ok(Math.abs(lateWood.temperatureC - 80) < HEAT_DEFAULT_TOLERANCE_C);
  assert.ok(
    Math.abs(lateCopper.temperatureC - lateWood.temperatureC) <
      HEAT_DEFAULT_TOLERANCE_C,
  );
  assert.equal(late.equilibrium.reached, true);
  assert.equal(late.finalTemperatureC, 80);
  assert.equal(isThermalEquilibrium(lateParams, 0.1), true);
  assert.equal(isThermalEquilibrium(lateParams, 0.01), false);
  assert.match(late.predictionReview.conclusion, /最终温度相同/);
});

test("SCI03 反例二：提高环境温度三块最终温度同升，换材料不改最终温度", () => {
  const base = {
    ...HEAT_DEFAULT_PARAMS,
    materials: ["copper", "aluminum", "wood"],
    environmentTemperatureC: 80,
    timeMin: 0,
  };
  const warmer = evaluateHeat({
    ...base,
    environmentTemperatureC: 95,
  });
  const baseResult = evaluateHeat(base);
  assert.equal(baseResult.finalTemperatureC, 80);
  assert.equal(warmer.finalTemperatureC, 95);
  assert.ok(warmer.finalTemperatureC > baseResult.finalTemperatureC);
  assert.equal(
    warmer.blocks.every((block) => block.temperatureC <= 95),
    true,
  );

  const swappedMaterials = evaluateHeat({
    ...base,
    materials: ["glass", "aluminum", "copper"],
  });
  assert.equal(swappedMaterials.finalTemperatureC, baseResult.finalTemperatureC);
  assert.equal(
    swappedMaterials.predictionReview.finalTemperatureC,
    baseResult.predictionReview.finalTemperatureC,
  );
});

test("SCI04 反例三：环境温度不高于初温、越界与未知字段均结构化拒收", () => {
  assert.throws(
    () =>
      evaluateHeat({
        ...HEAT_DEFAULT_PARAMS,
        initialTemperatureC: 40,
        environmentTemperatureC: 40,
      }),
    (error) =>
      error instanceof HeatInputError &&
      error.code === "RANGE" &&
      error.path === "environmentTemperatureC" &&
      typeof error.hint === "string" &&
      error.hint.length > 0,
  );

  assert.throws(
    () =>
      evaluateHeat({
        ...HEAT_DEFAULT_PARAMS,
        timeMin: 31,
        durationMin: 30,
      }),
    (error) =>
      error instanceof HeatInputError &&
      error.code === "RANGE" &&
      error.path === "timeMin",
  );

  assert.throws(
    () =>
      evaluateHeat({
        ...HEAT_DEFAULT_PARAMS,
        mystery: true,
      }),
    (error) =>
      error instanceof HeatInputError &&
      error.code === "INPUT" &&
      error.path === "mystery",
  );
});

test("SCI05 热度契约：合法信封、快照与交叉约束通过，未知字段和越界拒收", () => {
  const valid = {
    version: 1,
    id: "heat-1",
    kind: "edu-sci-heat",
    config: { mode: "interactive" },
    data: {
      materials: ["copper", "aluminum", "wood"],
      initialTemperatureC: 20,
      environmentTemperatureC: 80,
      durationMin: 30,
      timeMin: 6,
    },
  };

  assert.ok(Object.hasOwn(schemas, "edu-sci-heat"));
  assert.equal(validateScienceInput(valid, "edu-sci-heat"), null);
  assert.equal(
    validateScienceInput(
      {
        ...valid,
        state: {
          mode: "demo",
          frame: 2,
          params: valid.data,
        },
      },
      "edu-sci-heat",
    ),
    null,
  );

  const badEnvironment = validateScienceInput({
    ...valid,
    data: {
      ...valid.data,
      initialTemperatureC: 40,
      environmentTemperatureC: 40,
    },
  });
  assert.equal(badEnvironment?.code, "SCHEMA");
  assert.equal(badEnvironment?.path, "data.environmentTemperatureC");

  const badTime = validateScienceInput({
    ...valid,
    data: {
      ...valid.data,
      timeMin: 31,
    },
  });
  assert.equal(badTime?.code, "SCHEMA");
  assert.equal(badTime?.path, "data.timeMin");

  const badMaterial = validateScienceInput({
    ...valid,
    data: {
      ...valid.data,
      materials: ["copper", "aluminum", "diamond"],
    },
  });
  assert.equal(badMaterial?.code, "SCHEMA");
  assert.equal(badMaterial?.path, "data.materials.2");

  const badExtra = validateScienceInput({
    ...valid,
    data: {
      ...valid.data,
      extraField: 1,
    },
  });
  assert.equal(badExtra?.code, "SCHEMA");
  assert.equal(badExtra?.path, "data.extraField");
});

test("SCI06 热传递初始同温文案：t=0 不区分最高最低，明确三块同温", () => {
  const result = evaluateHeat({ ...HEAT_DEFAULT_PARAMS, timeMin: 0 });
  assert.equal(result.maxDifferenceC, 0);
  assert.ok(result.summary.includes("三块同温"));
  assert.ok(!result.summary.includes("最高"));
  const later = evaluateHeat({ ...HEAT_DEFAULT_PARAMS, timeMin: 6 });
  assert.ok(later.summary.includes("最高"));
});
