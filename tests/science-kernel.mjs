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
import {
  FOODWEB_LIMITS,
  FoodwebInputError,
  changeAfterRemovingEdge,
  changeAfterRemovingSpecies,
  enumerateFoodwebPaths,
  evaluateFoodweb,
  foodSourcesForConsumer,
  evaluateSciCircuit,
  evaluateSciShadow,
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

const FOODWEB_SPECIES = [
  { id: "phytoplankton", label: "浮游植物", role: "producer" },
  { id: "water-grass", label: "水草", role: "producer" },
  { id: "water-flea", label: "水蚤", role: "consumer" },
  { id: "shrimp", label: "小虾", role: "consumer" },
  { id: "small-fish", label: "小鱼", role: "consumer" },
  { id: "turtle", label: "水龟", role: "consumer" },
];

const FOODWEB_EDGES = [
  { prey: "phytoplankton", predator: "water-flea" },
  { prey: "phytoplankton", predator: "shrimp" },
  { prey: "water-flea", predator: "shrimp" },
  { prey: "water-flea", predator: "small-fish" },
  { prey: "shrimp", predator: "small-fish" },
  { prey: "water-grass", predator: "turtle" },
];

const FOODWEB_PARAMS = {
  species: FOODWEB_SPECIES,
  candidateEdges: FOODWEB_EDGES,
  edges: FOODWEB_EDGES,
};

function foodwebWith(overrides) {
  return {
    species: overrides.species ?? FOODWEB_SPECIES,
    candidateEdges: overrides.candidateEdges ?? FOODWEB_EDGES,
    edges: overrides.edges ?? FOODWEB_EDGES,
  };
}

test("SCI07 食物网路径：枚举生产者到消费者的全部无环路径并读取直接食物来源", () => {
  const result = evaluateFoodweb(FOODWEB_PARAMS, "small-fish");
  assert.equal(result.pathCount, 3);
  assert.deepEqual(
    result.paths.map((path) => path.speciesIds),
    [
      ["phytoplankton", "water-flea", "small-fish"],
      ["phytoplankton", "shrimp", "small-fish"],
      ["phytoplankton", "water-flea", "shrimp", "small-fish"],
    ],
  );
  assert.deepEqual(result.paths[2].edgeKeys, [
    "phytoplankton->water-flea",
    "water-flea->shrimp",
    "shrimp->small-fish",
  ]);
  assert.deepEqual(result.foodSourceIds, ["water-flea", "shrimp"]);
  assert.deepEqual(result.producerSourceIds, ["phytoplankton"]);
  assert.equal(result.hasAlternativePaths, true);
  assert.deepEqual(foodSourcesForConsumer(FOODWEB_PARAMS, "small-fish"), [
    "water-flea",
    "shrimp",
  ]);
  assert.equal(enumerateFoodwebPaths(FOODWEB_PARAMS, "small-fish").length, 3);
});

test("SCI08 反例一：移除一条边后捕食者仍有其他食物来源，路径数仍大于 1", () => {
  const removal = changeAfterRemovingEdge(
    FOODWEB_PARAMS,
    "small-fish",
    { prey: "phytoplankton", predator: "shrimp" },
  );
  assert.equal(removal.beforeCount, 3);
  assert.equal(removal.afterCount, 2);
  assert.ok(removal.afterCount > 1);
  assert.equal(removal.lostCount, 1);
  assert.equal(removal.alternativeRemains, true);
  assert.deepEqual(removal.remaining.map((path) => path.speciesIds), [
    ["phytoplankton", "water-flea", "small-fish"],
    ["phytoplankton", "water-flea", "shrimp", "small-fish"],
  ]);
  const edgeRemoved = foodwebWith({
    edges: FOODWEB_EDGES.filter(
      (edge) =>
        !(edge.prey === "phytoplankton" && edge.predator === "shrimp"),
    ),
  });
  assert.deepEqual(foodSourcesForConsumer(edgeRemoved, "small-fish"), [
    "water-flea",
    "shrimp",
  ]);
  assert.equal(evaluateFoodweb(edgeRemoved, "small-fish").pathCount, 2);
});

test("SCI09 反例二：移除依赖生产者后其到消费者的路径全部消失", () => {
  const collapse = changeAfterRemovingSpecies(
    FOODWEB_PARAMS,
    "small-fish",
    "phytoplankton",
  );
  assert.equal(collapse.beforeCount, 3);
  assert.equal(collapse.afterCount, 0);
  assert.equal(collapse.lostCount, 3);
  assert.equal(collapse.alternativeRemains, false);
  assert.deepEqual(collapse.remaining, []);

  assert.equal(
    evaluateFoodweb(FOODWEB_PARAMS, "small-fish", {
      removedSpeciesIds: ["phytoplankton"],
    }).pathCount,
    0,
  );
  assert.deepEqual(
    foodSourcesForConsumer(FOODWEB_PARAMS, "small-fish", ["phytoplankton"]),
    ["water-flea", "shrimp"],
  );
});

test("SCI10 食物网反例三：自边、未知物种、环与越界均结构化拒收", () => {
  const selfParams = foodwebWith({
    candidateEdges: [
      { prey: "water-flea", predator: "water-flea" },
      ...FOODWEB_EDGES,
    ],
    edges: FOODWEB_EDGES,
  });
  assert.throws(
    () => evaluateFoodweb(selfParams, "small-fish"),
    (error) =>
      error instanceof FoodwebInputError &&
      error.code === "INPUT" &&
      error.path === "candidateEdges.0" &&
      /自边/.test(error.message) &&
      error.hint.length > 0,
  );

  const unknownParams = foodwebWith({
    candidateEdges: [
      { prey: "phytoplankton", predator: "ghost" },
      ...FOODWEB_EDGES,
    ],
  });
  assert.throws(
    () => evaluateFoodweb(unknownParams, "small-fish"),
    (error) =>
      error instanceof FoodwebInputError &&
      error.code === "INPUT" &&
      error.path === "candidateEdges.0.predator" &&
      /未知物种/.test(error.message),
  );

  const cycleEdges = [
    { prey: "phytoplankton", predator: "shrimp" },
    { prey: "shrimp", predator: "small-fish" },
    { prey: "small-fish", predator: "shrimp" },
  ];
  const cycleParams = foodwebWith({
    candidateEdges: cycleEdges,
    edges: cycleEdges,
  });
  assert.throws(
    () => evaluateFoodweb(cycleParams, "small-fish"),
    (error) =>
      error instanceof FoodwebInputError &&
      error.code === "INPUT" &&
      error.path === "candidateEdges" &&
      /环/.test(error.message),
  );

  assert.throws(
    () =>
      evaluateFoodweb(
        foodwebWith({ species: FOODWEB_SPECIES.slice(0, 5) }),
        "small-fish",
      ),
    (error) =>
      error instanceof FoodwebInputError &&
      error.code === "RANGE" &&
      error.path === "species",
  );

  assert.throws(
    () =>
      enumerateFoodwebPaths(FOODWEB_PARAMS, "small-fish", {
        maxPathNodes: FOODWEB_LIMITS.maxPathNodes.max + 1,
      }),
    (error) =>
      error instanceof FoodwebInputError &&
      error.code === "RANGE" &&
      error.path === "maxPathNodes",
  );
});

test("SCI11 路径限长：超过 maxPathNodes 的简单链被截断，合法边界内正常返回", () => {
  const chain = {
    species: [
      { id: "p", label: "生产者", role: "producer" },
      { id: "c1", label: "消费者一", role: "consumer" },
      { id: "c2", label: "消费者二", role: "consumer" },
      { id: "c3", label: "消费者三", role: "consumer" },
      { id: "c4", label: "消费者四", role: "consumer" },
      { id: "c5", label: "消费者五", role: "consumer" },
    ],
    candidateEdges: [
      { prey: "p", predator: "c1" },
      { prey: "c1", predator: "c2" },
      { prey: "c2", predator: "c3" },
      { prey: "c3", predator: "c4" },
      { prey: "c4", predator: "c5" },
    ],
    edges: [
      { prey: "p", predator: "c1" },
      { prey: "c1", predator: "c2" },
      { prey: "c2", predator: "c3" },
      { prey: "c3", predator: "c4" },
      { prey: "c4", predator: "c5" },
    ],
  };
  assert.equal(enumerateFoodwebPaths(chain, "c4").length, 1);
  assert.equal(enumerateFoodwebPaths(chain, "c4", { maxPathNodes: 4 }).length, 0);
  assert.equal(enumerateFoodwebPaths(chain, "c4", { maxPathNodes: 5 }).length, 1);
  assert.equal(evaluateFoodweb(chain, "c4").paths[0].nodeCount, 5);
});

test("SCI12 食物网契约：合法信封与状态通过，环、越界状态和未知字段拒收", () => {
  assert.ok(Object.hasOwn(schemas, "edu-sci-foodweb"));
  const valid = {
    version: 1,
    id: "foodweb-1",
    kind: "edu-sci-foodweb",
    config: { mode: "interactive" },
    data: FOODWEB_PARAMS,
  };
  assert.equal(validateScienceInput(valid, "edu-sci-foodweb"), null);
  assert.equal(
    validateScienceInput(
      {
        ...valid,
        state: {
          mode: "demo",
          frame: 2,
          params: FOODWEB_PARAMS,
          targetConsumerId: "small-fish",
          removedSpeciesIds: ["water-flea"],
        },
      },
      "edu-sci-foodweb",
    ),
    null,
  );

  const badCycle = validateScienceInput({
    ...valid,
    data: foodwebWith({
      candidateEdges: [
        ...FOODWEB_EDGES,
        { prey: "small-fish", predator: "shrimp" },
      ],
    }),
  });
  assert.equal(badCycle?.code, "SCHEMA");
  assert.equal(badCycle?.path, "data.candidateEdges");

  const badExtra = validateScienceInput({
    ...valid,
    data: { ...FOODWEB_PARAMS, extraField: 1 },
  });
  assert.equal(badExtra?.code, "SCHEMA");
  assert.equal(badExtra?.path, "data.extraField");

  const badFrame = validateScienceInput({
    ...valid,
    state: {
      mode: "demo",
      frame: 5,
      params: FOODWEB_PARAMS,
      targetConsumerId: "small-fish",
      removedSpeciesIds: [],
    },
  });
  assert.equal(badFrame?.code, "SCHEMA");
  assert.equal(badFrame?.path, "state.frame");

  const badTarget = validateScienceInput({
    ...valid,
    state: {
      mode: "interactive",
      frame: 0,
      params: FOODWEB_PARAMS,
      targetConsumerId: "phytoplankton",
      removedSpeciesIds: [],
    },
  });
  assert.equal(badTarget?.code, "SCHEMA");
  assert.equal(badTarget?.path, "state.targetConsumerId");

  const badRemoved = validateScienceInput({
    ...valid,
    state: {
      mode: "interactive",
      frame: 0,
      params: FOODWEB_PARAMS,
      targetConsumerId: "small-fish",
      removedSpeciesIds: ["ghost"],
    },
  });
  assert.equal(badRemoved?.code, "SCHEMA");
  assert.equal(badRemoved?.path, "state.removedSpeciesIds.0");
});

test("SCI13 简单电路反例：绝缘体不亮、并联支路2断开灯1仍亮、电源短路灯泡不亮并告警", () => {
  const insulator = evaluateSciCircuit({
    topology: "series",
    switchClosed: true,
    branchSwitchClosed: true,
    sample: "rubber",
  });
  assert.equal(insulator.sampleInfo.conductive, false);
  assert.equal(insulator.bulb1Lit, false);
  assert.equal(insulator.bulb2Lit, false);

  const parallelSplit = evaluateSciCircuit({
    topology: "parallel",
    switchClosed: true,
    branchSwitchClosed: false,
    sample: "copper",
  });
  assert.equal(parallelSplit.bulb1Lit, true);
  assert.equal(parallelSplit.bulb2Lit, false);

  const short = evaluateSciCircuit({
    topology: "short",
    switchClosed: true,
    branchSwitchClosed: true,
    sample: "copper",
  });
  assert.equal(short.isShortCircuit, true);
  assert.equal(short.bulb1Lit, false);
  assert.equal(short.bulb2Lit, false);

  assert.equal(
    validateScienceInput({
      version: 1,
      id: "c",
      kind: "edu-sci-circuit",
      config: {},
      data: {
        topology: "series",
        switchClosed: true,
        branchSwitchClosed: true,
        sample: "copper",
      },
    }),
    null,
  );
});

test("SCI14 影长与方位反例：正午高角度影子更短，影子方向始终与光源相反", () => {
  const morning = evaluateSciShadow({
    sunAltitudeDeg: 25,
    sunAzimuth: "east",
    objectHeightCm: 40,
  });
  const noon = evaluateSciShadow({
    sunAltitudeDeg: 80,
    sunAzimuth: "south",
    objectHeightCm: 40,
  });
  assert.equal(morning.shadowDirection, "west");
  assert.equal(noon.shadowDirection, "north");
  assert.ok(noon.shadowLengthCm < morning.shadowLengthCm);

  const err = validateScienceInput({
    version: 1,
    id: "s",
    kind: "edu-sci-shadow",
    config: {},
    data: { sunAltitudeDeg: 95, sunAzimuth: "east", objectHeightCm: 40 },
  });
  assert.ok(err);
  assert.equal(err.path, "data.sunAltitudeDeg");
});

test("月相：朔望、上下弦方向、闭合周期与错误输入", async () => {
  const {evaluateMoon} = await import("../packages/science/src/moon.ts");
  const input = {version:1,id:"luna",kind:"edu-sci-moon",config:{},data:{angleDeg:90}};
  assert.equal(validateScienceInput(input),null);
  for (const angleDeg of [-1,361,Infinity,NaN,"45"]) {
    assert.throws(()=>evaluateMoon(angleDeg),RangeError);
    assert.ok(validateScienceInput({...input,data:{angleDeg}}));
  }
  assert.ok(validateScienceInput({...input,state:{frame:9,mode:"demo",params:input.data}}));
  for(const [angle,lit,name] of [[0,0,"新月"],[90,.5,"上弦月"],[180,1,"满月"],[270,.5,"下弦月"],[360,0,"新月"]]){
    const m=evaluateMoon(angle);
    assert.ok(Math.abs(m.illuminated-lit)<1e-9);
    assert.equal(m.name,name);
  }
  assert.equal(evaluateMoon(90).lightX,1);
  assert.equal(evaluateMoon(270).lightX,-1);
  assert.ok(Math.abs(evaluateMoon(360).days-29.53)<.01);
  for(let i=1;i<=180;i++){
    assert.ok(evaluateMoon(i).illuminated>evaluateMoon(i-1).illuminated);
    assert.ok(Math.abs(evaluateMoon(i).illuminated-evaluateMoon(360-i).illuminated)<1e-9);
  }
});
