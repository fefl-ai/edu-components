// 初中地理包内核与契约测试（HF14 起）。
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { schemas, validateGeographyInput } from "../packages/geography/src/contracts.ts";
import {
  CONTOUR_GRID_SIZE,
  ContourInputError,
  evaluateContour,
} from "../packages/geography/src/contour.ts";
import {
  GraticuleInputError,
  evaluateGraticule,
  minimalLongitudeDifference,
} from "../packages/geography/src/graticule.ts";
import { evaluateSeasons } from "../packages/geography/src/seasons.ts";
import { evaluateClimate } from "../packages/geography/src/climate.ts";
import { evaluateWind } from "../packages/geography/src/wind.ts";
import { evaluatePlate } from "../packages/geography/src/plate.ts";

test("HF15 昼夜季节反例：同一夏至南北半球昼长相反，直立地轴消除季节差", () => {
  const north = evaluateSeasons({ dayOfYear: 172, latitudeDeg: 40, hour: 12, tiltMode: "earth" });
  const south = evaluateSeasons({ dayOfYear: 172, latitudeDeg: -40, hour: 12, tiltMode: "earth" });
  assert.ok(north.daylightHours > 14);
  assert.ok(south.daylightHours < 10);
  assert.ok(north.declinationDeg > 23);
  const upright = evaluateSeasons({ dayOfYear: 172, latitudeDeg: 40, hour: 12, tiltMode: "upright" });
  assert.equal(upright.declinationDeg, 0);
  assert.ok(Math.abs(upright.daylightHours - 12) < 1e-8);
});

test("HF15 太阳高度与契约：小时只改时角，越界和未知字段结构化拒收", () => {
  const noon = evaluateSeasons({ dayOfYear: 80, latitudeDeg: 0, hour: 12, tiltMode: "earth" });
  const midnight = evaluateSeasons({ dayOfYear: 80, latitudeDeg: 0, hour: 0, tiltMode: "earth" });
  assert.ok(Math.abs(noon.solarAltitudeDeg - 90) < 0.1);
  assert.ok(midnight.solarAltitudeDeg < -80);
  assert.equal(noon.declinationDeg, midnight.declinationDeg);
  const input = { version: 1, id: "s", kind: "edu-geo-seasons", config: { mode: "interactive" }, data: { dayOfYear: 172, latitudeDeg: 40, hour: 12, tiltMode: "earth" } };
  assert.equal(validateGeographyInput(input), null);
  assert.equal(validateGeographyInput({ ...input, state: { mode: "demo", frame: 2, params: input.data } }), null);
  assert.ok(validateGeographyInput({ ...input, data: { ...input.data, dayOfYear: 365 } }));
  assert.ok(validateGeographyInput({ ...input, data: { ...input.data, distance: 1 } }));
});

const contourHills = [
  { centerX: 7.5, centerY: 11.5, peakHeightM: 880, width: 4.3 },
  { centerX: 16.5, centerY: 9.5, peakHeightM: 540, width: 3.4 },
];

const contourParams = {
  hills: contourHills,
  contourIntervalM: 100,
  profileStart: [3, 14],
  profileEnd: [20, 7],
};

function contourInput(overrides = {}) {
  return {
    version: 1,
    id: "edu-geo-contour-test",
    kind: "edu-geo-contour",
    config: { mode: "interactive" },
    data: structuredClone(contourParams),
    ...overrides,
  };
}

function graticuleInput(overrides = {}) {
  return {
    version: 1,
    id: "edu-geo-graticule-test",
    kind: "edu-geo-graticule",
    config: { mode: "interactive" },
    data: {
      marker: { latitude: 22, longitude: 179 },
      reference: { latitude: -18, longitude: -179 },
      gridStepDeg: 15,
    },
    ...overrides,
  };
}

test("GEO00 地理包契约边界：未知组件拒收并给出结构化错误", () => {
  assert.equal(typeof schemas, "object");
  const err = validateGeographyInput({
    version: 1,
    id: "geo-probe",
    kind: "edu-geo-unknown",
    config: {},
    data: {},
  });
  assert.ok(err);
  assert.equal(err.code, "KIND");
  assert.equal(err.path, "kind");
  assert.ok(err.hint.length > 0);
  const nullErr = validateGeographyInput(null);
  assert.ok(nullErr);
  assert.equal(nullErr.code, "KIND");
});

test("GEO01 等高线契约：合法示例通过，越界与未知字段结构化拒收", () => {
  assert.equal(validateGeographyInput(contourInput(), "edu-geo-contour"), null);

  const unknown = contourInput({
    data: { ...structuredClone(contourParams), extra: true },
  });
  const unknownErr = validateGeographyInput(unknown, "edu-geo-contour");
  assert.ok(unknownErr);
  assert.equal(unknownErr.code, "SCHEMA");
  assert.equal(unknownErr.path, "data.extra");
  assert.match(unknownErr.hint, /删除 data\.extra/);

  const tooMany = contourInput({
    data: {
      ...structuredClone(contourParams),
      hills: [...contourHills, ...contourHills],
    },
  });
  assert.equal(validateGeographyInput(tooMany)?.path, "data.hills");

  const badHeight = contourInput({
    data: {
      ...structuredClone(contourParams),
      hills: [{ ...contourHills[0], peakHeightM: 1200 }],
    },
  });
  const badHeightErr = validateGeographyInput(badHeight);
  assert.ok(badHeightErr);
  assert.equal(badHeightErr.code, "SCHEMA");
  assert.equal(badHeightErr.path, "data.hills.0.peakHeightM");
  assert.deepEqual(badHeightErr.expected, { max: 1000, inclusive: true });

  const badInterval = contourInput({
    data: { ...structuredClone(contourParams), contourIntervalM: 75 },
  });
  assert.equal(validateGeographyInput(badInterval)?.path, "data.contourIntervalM");

  const outsideGrid = contourInput({
    data: { ...structuredClone(contourParams), profileStart: [24, 3] },
  });
  assert.equal(validateGeographyInput(outsideGrid)?.path, "data.profileStart.0");

  const sameEndpoint = contourInput({
    data: {
      ...structuredClone(contourParams),
      profileEnd: [...contourParams.profileStart],
    },
  });
  const sameErr = validateGeographyInput(sameEndpoint);
  assert.ok(sameErr);
  assert.equal(sameErr.path, "data.profileEnd");
});

test("GEO02 等高线内核：24×24 高斯高度场确定性、海拔边界与 marching squares 分层", () => {
  const result = evaluateContour(structuredClone(contourParams));
  const repeat = evaluateContour(structuredClone(contourParams));

  assert.deepEqual(result.heights, repeat.heights);
  assert.equal(result.heights.length, CONTOUR_GRID_SIZE);
  assert.ok(result.heights.every((row) => row.length === CONTOUR_GRID_SIZE));
  assert.ok(
    result.heights.every((row) => row.every((height) => height >= 0 && height <= 1000)),
  );
  assert.deepEqual(result.contourLevels, repeat.contourLevels);
  assert.ok(result.contourLevels.length > 0);
  assert.ok(result.contourLevels.every((line) => line.levelM % 100 === 0));
  assert.ok(result.contourLevels.every((line) => line.segments.length > 0));
  assert.ok(
    result.contourLevels.every((line) =>
      line.segments.every((segment) =>
        [segment.start, segment.end].every(
          ([x, y]) => x >= 0 && x <= 23 && y >= 0 && y <= 23,
        ),
      ),
    ),
  );
  assert.ok(result.contourSegmentCount > 0);
});

test("GEO03 等高线反例：等高距改变时端点高程与真实坡度严格不变，线密不等于坡陡", () => {
  const fine = evaluateContour({ ...structuredClone(contourParams), contourIntervalM: 50 });
  const medium = evaluateContour({ ...structuredClone(contourParams), contourIntervalM: 100 });
  const coarse = evaluateContour({ ...structuredClone(contourParams), contourIntervalM: 200 });

  assert.equal(fine.profile.samples[0].elevationM, fine.heights[14][3]);
  assert.equal(fine.profile.samples.at(-1).elevationM, fine.heights[7][20]);
  assert.equal(fine.profile.samples[0].t, 0);
  assert.equal(fine.profile.samples.at(-1).t, 1);

  for (const key of [
    "startElevationM",
    "endElevationM",
    "riseM",
    "horizontalDistanceM",
    "slopeRatio",
    "slopePercent",
    "angleDeg",
  ]) {
    assert.equal(fine.profile[key], medium.profile[key], `${key} 100/50 不一致`);
    assert.equal(medium.profile[key], coarse.profile[key], `${key} 200/100 不一致`);
  }

  assert.ok(
    Math.abs(
      fine.profile.slopeRatio -
        fine.profile.riseM / fine.profile.horizontalDistanceM,
    ) < 1e-12,
  );
  assert.ok(
    Math.abs(fine.profile.slopePercent - fine.profile.slopeRatio * 100) < 1e-12,
  );
  assert.ok(fine.contourSegmentCount > coarse.contourSegmentCount);
});

test("GEO04 等高线内核直调：越界参数抛出结构化 ContourInputError", () => {
  assert.throws(
    () =>
      evaluateContour({
        ...structuredClone(contourParams),
        hills: [...contourHills, ...contourHills],
      }),
    (error) =>
      error instanceof ContourInputError &&
      error.eduError.code === "RANGE" &&
      error.eduError.path === "hills",
  );
  assert.throws(
    () =>
      evaluateContour({
        ...structuredClone(contourParams),
        profileEnd: [24, 7],
      }),
    (error) =>
      error instanceof ContourInputError &&
      error.eduError.code === "RANGE" &&
      error.eduError.path === "profileEnd.0",
  );
});

test("GEO05 经纬网契约：合法示例通过，越界、非法网格与未知字段结构化拒收", () => {
  assert.equal(validateGeographyInput(graticuleInput(), "edu-geo-graticule"), null);

  const unknown = graticuleInput({
    data: {
      ...graticuleInput().data,
      extra: true,
    },
  });
  const unknownErr = validateGeographyInput(unknown, "edu-geo-graticule");
  assert.ok(unknownErr);
  assert.equal(unknownErr.code, "SCHEMA");
  assert.equal(unknownErr.path, "data.extra");

  const badLat = graticuleInput({
    data: {
      ...graticuleInput().data,
      marker: { latitude: 91, longitude: 0 },
    },
  });
  assert.equal(validateGeographyInput(badLat)?.path, "data.marker.latitude");

  const badLon = graticuleInput({
    data: {
      ...graticuleInput().data,
      reference: { latitude: 0, longitude: -181 },
    },
  });
  assert.equal(validateGeographyInput(badLon)?.path, "data.reference.longitude");

  const badStep = graticuleInput({
    data: { ...graticuleInput().data, gridStepDeg: 10 },
  });
  assert.equal(validateGeographyInput(badStep)?.path, "data.gridStepDeg");
});

test("GEO06 经纬网内核：经纬度、半球与东西/南北方向读数", () => {
  const east = evaluateGraticule({
    marker: { latitude: 40, longitude: 116 },
    reference: { latitude: 35, longitude: 130 },
    gridStepDeg: 15,
  });

  assert.equal(east.marker.latitudeReading, "北纬 40°");
  assert.equal(east.marker.longitudeReading, "东经 116°");
  assert.equal(east.marker.northSouthHemisphere, "north");
  assert.equal(east.marker.eastWestHemisphere, "east");
  assert.equal(east.marker.hemisphereLabel, "北半球 · 东半球");
  assert.equal(east.sameNorthSouthHemisphere, true);
  assert.equal(east.sameEastWestHemisphere, true);
  assert.equal(east.sameHemisphere, true);

  const southwest = evaluateGraticule({
    marker: { latitude: -33.5, longitude: -70.5 },
    reference: { latitude: 20, longitude: 10 },
  });
  assert.equal(southwest.marker.latitudeReading, "南纬 33.5°");
  assert.equal(southwest.marker.longitudeReading, "西经 70.5°");
  assert.equal(southwest.marker.northSouthHemisphere, "south");
  assert.equal(southwest.marker.eastWestHemisphere, "west");
  assert.equal(southwest.sameHemisphere, false);
});

test("GEO07 经纬网反例：179°E 与 179°W 最小经度差为 2° 而非 358°", () => {
  assert.equal(minimalLongitudeDifference(179, -179), 2);
  assert.equal(minimalLongitudeDifference(180, -180), 0);
  assert.equal(minimalLongitudeDifference(-170, 170), 20);

  const anti = evaluateGraticule({
    marker: { latitude: 20, longitude: 179 },
    reference: { latitude: 20, longitude: -179 },
  });
  assert.equal(anti.directLongitudeDifferenceDeg, 358);
  assert.equal(anti.longitudeDifferenceDeg, 2);
  assert.equal(anti.longitudeWrapped, true);
  assert.equal(anti.marker.longitudeDirection, "east");
  assert.equal(anti.reference.longitudeDirection, "west");
  assert.equal(anti.marker.eastWestHemisphere, "west");
  assert.equal(anti.reference.eastWestHemisphere, "west");
  assert.equal(anti.sameNorthSouthHemisphere, true);
  assert.equal(anti.sameEastWestHemisphere, true);
  assert.equal(anti.sameHemisphere, true);

  const dateline = evaluateGraticule({
    marker: { latitude: 0, longitude: 180 },
    reference: { latitude: 0, longitude: -180 },
  });
  assert.equal(dateline.longitudeDifferenceDeg, 0);
  assert.equal(dateline.marker.latitudeReading, "赤道");
  assert.equal(dateline.marker.longitudeReading, "180°经线");
  assert.equal(dateline.marker.northSouthHemisphere, "equator");
  assert.equal(dateline.sameHemisphere, false);
});

test("GEO08 经纬网内核直调：越界参数抛出结构化 GraticuleInputError", () => {
  assert.throws(
    () =>
      evaluateGraticule({
        marker: { latitude: 91, longitude: 0 },
        reference: { latitude: 0, longitude: 0 },
      }),
    (error) =>
      error instanceof GraticuleInputError &&
      error.eduError.code === "RANGE" &&
      error.eduError.path === "marker.latitude",
  );
  assert.throws(
    () =>
      evaluateGraticule({
        marker: { latitude: 0, longitude: 0 },
        reference: { latitude: 0, longitude: -181 },
      }),
    (error) =>
      error instanceof GraticuleInputError &&
      error.eduError.code === "RANGE" &&
      error.eduError.path === "reference.longitude",
  );
});

test("GEO09 地理包最小示例：六件 examples.json 输入均通过对应严格契约", () => {
  const examples = JSON.parse(
    readFileSync(
      new URL("../packages/geography/examples.json", import.meta.url),
      "utf8",
    ),
  );
  assert.deepEqual(Object.keys(examples).sort(), [
    "edu-geo-climate",
    "edu-geo-contour",
    "edu-geo-graticule",
    "edu-geo-plate",
    "edu-geo-seasons",
    "edu-geo-wind",
  ]);
  for (const [kind, input] of Object.entries(examples)) {
    assert.equal(validateGeographyInput(input, kind), null, `${kind} 示例无效`);
  }
});

test("GEO04 气候图反例：南半球地中海气候 7 月低温且多雨，热带沙漠年降水低于 200 mm", () => {
  const medNorth = evaluateClimate({
    preset: "mediterranean-north",
    tempOffsetC: 0,
    rainScale: 1,
  });
  const medSouth = evaluateClimate({
    preset: "mediterranean-south",
    tempOffsetC: 0,
    rainScale: 1,
  });
  assert.equal(medNorth.hemisphere, "north");
  assert.equal(medSouth.hemisphere, "south");
  assert.ok(medSouth.rainsMm[6] > medSouth.rainsMm[0]);

  const desert = evaluateClimate({
    preset: "tropical-desert",
    tempOffsetC: 0,
    rainScale: 1,
  });
  assert.ok(desert.annualRainMm < 200);
});

test("GEO05 季风与地形雨反例：夏季海洋高压吹向陆地低压，迎风坡降水显著多于背风坡", () => {
  const summer = evaluateWind({
    season: "summer",
    hemisphere: "north",
    mountainHeightM: 2000,
  });
  const winter = evaluateWind({
    season: "winter",
    hemisphere: "south",
    mountainHeightM: 2000,
  });
  assert.ok(summer.seaPressureHpa > summer.landPressureHpa);
  assert.ok(winter.landPressureHpa > winter.seaPressureHpa);
  assert.ok(summer.windwardRainMm > summer.leewardRainMm * 2);
  assert.equal(summer.coriolisLabel, "向右偏转");
  assert.equal(winter.coriolisLabel, "向左偏转");
});

test("GEO06 板块运动反例：张裂形成裂谷新海而非山脉，板块内部稳定位移为 0", () => {
  const conv = evaluatePlate({
    boundaryType: "convergent",
    rateCmPerYear: 5,
    millionYears: 20,
  });
  const div = evaluatePlate({
    boundaryType: "divergent",
    rateCmPerYear: 4,
    millionYears: 20,
  });
  const interior = evaluatePlate({
    boundaryType: "interior",
    rateCmPerYear: 5,
    millionYears: 20,
  });
  assert.equal(conv.displacementKm, 1000);
  assert.equal(div.displacementKm, 800);
  assert.ok(div.landformLabel.includes("裂谷"));
  assert.equal(interior.displacementKm, 0);
  assert.equal(
    validateGeographyInput({
      version: 1,
      id: "p",
      kind: "edu-geo-plate",
      config: {},
      data: { boundaryType: "divergent", rateCmPerYear: 4, millionYears: 20 },
    }),
    null,
  );
});

test("沙盘剖切幕上下边界来自同一条 A–B 采样，反向后首尾对调", async()=>{
  const {evaluateContour,CONTOUR_DEFAULT_PARAMS,profileCurtain}=await import("../packages/geography/src/contour.ts");
  for(const reverse of [false,true]){
    const {profileStart,profileEnd}=CONTOUR_DEFAULT_PARAMS;
    const {profile}=evaluateContour({...CONTOUR_DEFAULT_PARAMS,...(reverse?{profileStart:profileEnd,profileEnd:profileStart}:{})});
    const edges=profileCurtain(profile);
    assert.equal(edges.length,profile.samples.length*2);
    profile.samples.forEach(({x,y,elevationM},i)=>{
      assert.deepEqual(edges[i*2],[x,y,elevationM]);
      assert.deepEqual(edges[i*2+1],[x,y,0]);
    });
  }
});
test("3D 地轴与日地连线夹角推得的赤纬与面板相同",async()=>{
  const {orbitAngle,solarDeclinationDeg}=await import("../packages/geography/src/seasons.ts");
  for(let day=0;day<365;day++){
    const dec=Math.asin(Math.sin(23.44*Math.PI/180)*Math.cos(orbitAngle(day)))*180/Math.PI;
    assert.ok(Math.abs(dec-solarDeclinationDeg(day,"earth"))<1e-7);
  }
});

test("直立地轴在极点按太阳中心地平线约定报告零昼长",async()=>{
  const {evaluateSeasons}=await import("../packages/geography/src/seasons.ts");
  for(const latitudeDeg of [-90,90]){
    const result=evaluateSeasons({dayOfYear:172,latitudeDeg,hour:12,tiltMode:"upright"});
    assert.equal(result.solarAltitudeDeg,0);
    assert.equal(result.daylightHours,0);
    assert.equal(result.sunriseHour,null);
    assert.equal(result.sunsetHour,null);
    assert.equal(result.polarDay,false);
    assert.equal(result.polarNight,false);
    assert.equal(result.seasonLabel,"极点太阳中心位于地平线");
    assert.match(result.summary,/太阳中心高于地平线才计入白昼/);
  }
  const midLatitude=evaluateSeasons({dayOfYear:172,latitudeDeg:40,hour:12,tiltMode:"upright"});
  assert.equal(midLatitude.daylightHours,12);
  assert.equal(midLatitude.sunriseHour,6);
  assert.equal(midLatitude.sunsetHour,18);
});
