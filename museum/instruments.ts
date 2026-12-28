import * as T from "three";
import { StageKit, BoxSpec, addGlow, finishStage, addBox, addRound, addCylinder, addRod, addTube, addBoxInstances, addFeet } from "./stage-kit";
export function buildOpticsStage(kit: StageKit) {
  const root = kit.root;
  const warm = addGlow(kit, 0xf0ad5d, 0.38, 1.15, 0.34, 0.38);
  const surfaceY = 0.72;

  const top = addRound(kit, root, kit.mats.deck, 9.25, 0.16, 2.2, 0, 0.64, 0);
  top.name = "optics-table-top";
  kit.pickMeshes.push(top);

  addBox(kit, root, kit.mats.black, 8.72, 0.25, 0.09, 0, 0.47, 1.105);
  addBox(kit, root, kit.mats.steelDark, 8.95, 0.045, 0.15, 0, 0.655, 1.08);
  addBox(kit, root, kit.mats.steelDark, 8.95, 0.045, 0.15, 0, 0.655, -1.08);
  addBox(
    kit,
    root,
    warm,
    4.75,
    0.032,
    0.03,
    0.55,
    0.43,
    1.158,
    0,
    false,
    false,
  );
  addBox(
    kit,
    root,
    kit.accentSoft,
    1.05,
    0.026,
    0.03,
    -3.4,
    0.43,
    1.158,
    0,
    false,
    false,
  );

  for (const x of [-3.75, -1.25, 1.25, 3.75]) {
    addBox(kit, root, kit.mats.steelDark, 0.14, 0.55, 1.48, x, 0.34, 0);
    addRod(
      kit,
      root,
      kit.mats.graphite,
      new T.Vector3(x, 0.17, -0.65),
      new T.Vector3(x + Math.sign(x || 1) * 0.46, 0.57, -0.65),
      0.035,
    );
  }
  addBox(kit, root, kit.mats.graphite, 7.95, 0.13, 0.18, 0, 0.28, -0.73);
  addBox(kit, root, kit.mats.graphite, 7.95, 0.13, 0.18, 0, 0.28, 0.73);
  addBox(kit, root, kit.mats.black, 7.5, 0.06, 0.85, 0, 0.17, 0);
  addFeet(
    kit,
    root,
    [
      [-4.12, -0.82],
      [-4.12, 0.82],
      [0, -0.82],
      [0, 0.82],
      [4.12, -0.82],
      [4.12, 0.82],
    ],
    0.16,
  );

  addRound(kit, root, kit.mats.graphite, 0.5, 0.46, 1.55, -4.45, 0.43, 0);
  addRound(kit, root, kit.mats.graphite, 0.44, 0.42, 1.28, 4.45, 0.41, 0);
  const leftVents: BoxSpec[] = Array.from({ length: 6 }, (_, index) => [
    -4.45,
    0.26 + index * 0.065,
    0.786,
    0.3,
    0.024,
    0.012,
  ]);
  addBoxInstances(root, kit.box, kit.mats.black, leftVents);
  addBox(kit, root, kit.mats.steelDark, 6.5, 0.08, 0.16, 0, 0.09, -0.78);
  addTube(
    kit,
    root,
    kit.mats.rubber,
    [
      [-4.2, 0.18, 0],
      [-3.8, 0.11, -0.35],
      [-2.5, 0.1, -0.66],
      [-0.6, 0.1, -0.78],
    ],
    0.035,
  );

  for (const x of [-4.18, 4.18]) {
    addBox(kit, root, kit.mats.steelDark, 0.11, 0.9, 0.11, x, 1.14, -0.92);
    addBox(
      kit,
      root,
      kit.accentSoft,
      0.04,
      0.52,
      0.04,
      x,
      1.11,
      -0.855,
      0,
      false,
      false,
    );
  }
  addBox(kit, root, kit.mats.steelDark, 8.45, 0.1, 0.14, 0, 1.58, -0.92);
  addBox(kit, root, warm, 6.2, 0.035, 0.045, 0, 1.51, -0.845, 0, false, false);
  addBox(kit, root, kit.mats.graphite, 1.5, 0.12, 0.46, -2.5, 1.57, -0.94);
  addBox(kit, root, kit.mats.graphite, 1.05, 0.12, 0.46, 2.75, 1.57, -0.94);

  for (const x of [-4.02, 4.02]) {
    addCylinder(
      kit,
      root,
      kit.mats.steel,
      0.075,
      0.12,
      x,
      0.49,
      1.17,
      Math.PI / 2,
    );
    addCylinder(
      kit,
      root,
      kit.mats.black,
      0.044,
      0.132,
      x,
      0.49,
      1.17,
      Math.PI / 2,
    );
  }

  addBox(kit, root, kit.mats.steel, 0.18, 0.025, 0.18, -3.65, 0.735, 0.82);
  addBox(kit, root, kit.mats.steel, 0.18, 0.025, 0.18, 3.65, 0.735, -0.82);
  return finishStage(kit, surfaceY);
}

export function buildSorterStage(kit: StageKit) {
  const root = kit.root;
  const hazard = addGlow(kit, 0xe3a13a, 0.24, 0.56, 0.42, 0.28);
  const surfaceY = 0.22;

  const base = addRound(kit, root, kit.mats.graphite, 5.7, 0.2, 3.3, 0, 0.1, 0);
  base.name = "sorter-cell-base";
  kit.pickMeshes.push(base);

  const bed = addRound(
    kit,
    root,
    kit.mats.deck,
    4.55,
    0.08,
    2.34,
    0.72,
    0.18,
    0,
  );
  bed.name = "sorter-equipment-bed";
  kit.pickMeshes.push(bed);

  addBox(kit, root, kit.mats.black, 5.88, 0.055, 3.48, 0, 0.028, 0);
  addBox(kit, root, kit.mats.steelDark, 4.78, 0.055, 0.14, 0.72, 0.15, 1.18);
  addBox(kit, root, kit.mats.steelDark, 4.78, 0.055, 0.14, 0.72, 0.15, -1.18);
  addBox(
    kit,
    root,
    kit.accentSoft,
    1.3,
    0.022,
    0.04,
    1.65,
    0.152,
    1.266,
    0,
    false,
    false,
  );

  const amberStripes: BoxSpec[] = [];
  const darkStripes: BoxSpec[] = [];
  for (let index = 0; index < 14; index++) {
    const x = -2.42 + index * 0.375;
    const spec: BoxSpec = [x, 0.016, 1.88, 0.16, 0.02, 0.34, 0.58];
    if (index % 2 === 0) amberStripes.push(spec);
    else darkStripes.push(spec);
  }
  addBoxInstances(root, kit.box, hazard, amberStripes, false, false);
  addBoxInstances(root, kit.box, kit.mats.rubber, darkStripes, false, false);

  const sideAmber: BoxSpec[] = [];
  const sideDark: BoxSpec[] = [];
  for (let index = 0; index < 8; index++) {
    const z = -1.1 + index * 0.3;
    const spec: BoxSpec = [-3.08, 0.016, z, 0.16, 0.02, 0.32, 0.58];
    if (index % 2 === 0) sideAmber.push(spec);
    else sideDark.push(spec);
  }
  addBoxInstances(root, kit.box, hazard, sideAmber, false, false);
  addBoxInstances(root, kit.box, kit.mats.rubber, sideDark, false, false);

  const railPosts: Array<readonly [number, number, number, number]> = [
    [-2.72, 0.42, -1.52, 0.78],
    [-1.35, 0.42, -1.52, 0.78],
    [0.05, 0.42, -1.52, 0.78],
    [-2.72, 0.42, 0.25, 0.78],
    [-2.72, 0.42, 1.2, 0.78],
  ];
  for (const [x, y, z, height] of railPosts) {
    addCylinder(kit, root, kit.mats.steel, 0.042, height, x, y, z);
    addBox(kit, root, kit.mats.steelDark, 0.15, 0.055, 0.15, x, 0.035, z);
    addCylinder(kit, root, kit.accent, 0.068, 0.055, x, height - 0.01, z);
  }
  addRod(
    kit,
    root,
    kit.mats.steel,
    new T.Vector3(-2.72, 0.77, -1.52),
    new T.Vector3(0.05, 0.77, -1.52),
    0.036,
  );
  addRod(
    kit,
    root,
    kit.mats.steel,
    new T.Vector3(-2.72, 0.48, -1.52),
    new T.Vector3(0.05, 0.48, -1.52),
    0.028,
  );
  addRod(
    kit,
    root,
    hazard,
    new T.Vector3(-2.72, 0.77, -1.52),
    new T.Vector3(-2.72, 0.77, 1.2),
    0.035,
    false,
  );
  addRod(
    kit,
    root,
    kit.mats.steel,
    new T.Vector3(-2.72, 0.47, -1.52),
    new T.Vector3(-2.72, 0.47, 1.2),
    0.027,
  );

  addRound(kit, root, kit.mats.graphite, 0.62, 0.94, 0.58, -2.18, 0.49, 0.76);
  addBox(kit, root, kit.mats.black, 0.5, 0.16, 0.04, -2.18, 0.58, 1.06);
  const console = new T.Group();
  console.position.set(-2.18, 0.96, 0.78);
  console.rotation.x = -0.42;
  root.add(console);
  addRound(kit, console, kit.mats.steelDark, 0.64, 0.1, 0.44, 0, 0, 0);
  addBox(kit, console, kit.mats.black, 0.46, 0.02, 0.27, 0, 0.061, -0.04);
  addBox(
    kit,
    console,
    kit.accentSoft,
    0.32,
    0.014,
    0.035,
    0,
    0.074,
    -0.15,
    0,
    false,
    false,
  );
  addBox(
    kit,
    console,
    kit.accent,
    0.09,
    0.02,
    0.07,
    0.19,
    0.074,
    0.11,
    0,
    false,
    false,
  );
  addBox(kit, console, kit.mats.steel, 0.055, 0.018, 0.055, 0.06, 0.073, 0.11);
  addBox(kit, console, kit.mats.steel, 0.055, 0.018, 0.055, -0.06, 0.073, 0.11);

  addCylinder(kit, root, kit.mats.steelDark, 0.07, 0.25, -2.18, 1.28, 0.57);
  addCylinder(kit, root, kit.accent, 0.09, 0.1, -2.18, 1.45, 0.57);
  addTube(
    kit,
    root,
    kit.mats.rubber,
    [
      [-0.72, 0.23, -1.08],
      [-1.06, 0.15, -1.28],
      [-1.55, 0.12, -1.32],
      [-1.94, 0.16, -1.18],
    ],
    0.045,
  );
  addTube(
    kit,
    root,
    kit.mats.rubber,
    [
      [2.84, 0.22, -0.65],
      [3.0, 0.12, -0.15],
      [2.89, 0.12, 0.45],
      [2.66, 0.19, 0.82],
    ],
    0.036,
  );

  const anchorPlates: BoxSpec[] = [
    [-0.9, 0.225, -0.9, 0.34, 0.025, 0.22],
    [2.38, 0.225, -0.9, 0.34, 0.025, 0.22],
    [-0.9, 0.225, 0.9, 0.34, 0.025, 0.22],
    [2.38, 0.225, 0.9, 0.34, 0.025, 0.22],
  ];
  addBoxInstances(root, kit.box, kit.mats.steelDark, anchorPlates, false, true);
  for (const [x, z] of [
    [-0.9, -0.9],
    [2.38, -0.9],
    [-0.9, 0.9],
    [2.38, 0.9],
  ] as const) {
    addCylinder(kit, root, kit.mats.steel, 0.045, 0.05, x, 0.26, z);
  }

  return finishStage(kit, surfaceY);
}

export function buildTrussStage(kit: StageKit) {
  const root = kit.root;
  const surfaceY = 0.34;

  const reactionBed = addBox(
    kit,
    root,
    kit.mats.graphite,
    5.9,
    0.22,
    3.0,
    0,
    0.11,
    0,
  );
  reactionBed.name = "truss-reaction-bed";
  kit.pickMeshes.push(reactionBed);

  const testPad = addRound(
    kit,
    root,
    kit.mats.deck,
    4.62,
    0.17,
    1.92,
    0,
    0.255,
    0.08,
  );
  testPad.name = "truss-test-pad";
  kit.pickMeshes.push(testPad);

  addBox(kit, root, kit.mats.black, 6.1, 0.06, 3.2, 0, 0.03, 0);
  addBox(kit, root, kit.mats.steelDark, 4.7, 0.07, 0.13, 0, 0.22, 1.38);
  addBox(kit, root, kit.mats.steelDark, 4.7, 0.07, 0.13, 0, 0.22, -1.38);
  addFeet(
    kit,
    root,
    [
      [-2.55, -1.18],
      [-2.55, 1.18],
      [2.55, -1.18],
      [2.55, 1.18],
    ],
    0.1,
  );

  for (const x of [-2.52, 2.52]) {
    addBox(kit, root, kit.mats.steelDark, 0.32, 2.84, 0.36, x, 1.45, -1.18);
    addBox(kit, root, kit.mats.graphite, 0.76, 0.25, 0.86, x, 0.125, -1.18);
    addBox(
      kit,
      root,
      kit.accentSoft,
      0.045,
      2.2,
      0.045,
      x,
      1.43,
      -0.985,
      0,
      false,
      false,
    );
    addRod(
      kit,
      root,
      kit.mats.steel,
      new T.Vector3(x, 2.65, -1.18),
      new T.Vector3(x - Math.sign(x) * 0.62, 0.3, -1.18),
      0.038,
    );
  }
  addBox(kit, root, kit.mats.steelDark, 5.45, 0.3, 0.42, 0, 2.84, -1.18);
  addBox(kit, root, kit.mats.graphite, 5.05, 0.14, 0.5, 0, 3.04, -1.18);
  addBox(
    kit,
    root,
    kit.accent,
    1.75,
    0.035,
    0.04,
    0.2,
    2.65,
    -0.94,
    0,
    false,
    false,
  );

  const actuator = new T.Group();
  actuator.position.set(0.35, 2.69, -0.98);
  root.add(actuator);
  addCylinder(kit, actuator, kit.mats.black, 0.14, 0.72, 0, -0.36, 0);
  addCylinder(kit, actuator, kit.mats.steel, 0.045, 0.72, 0, -1.03, 0);
  addCylinder(kit, actuator, kit.accent, 0.165, 0.07, 0, -0.73, 0);
  addRound(kit, actuator, kit.mats.steelDark, 0.34, 0.11, 0.34, 0, -1.43, 0);
  addTube(
    kit,
    actuator,
    kit.mats.rubber,
    [
      [0.11, -0.18, 0.04],
      [0.28, -0.22, 0.1],
      [0.31, -0.55, 0.07],
      [0.19, -0.82, 0.03],
    ],
    0.035,
  );

  addRound(kit, root, kit.mats.graphite, 0.8, 0.88, 0.68, 2.02, 0.44, 0.65);
  const vents: BoxSpec[] = Array.from({ length: 5 }, (_, index) => [
    2.02,
    0.26 + index * 0.085,
    1.002,
    0.46,
    0.03,
    0.018,
  ]);
  addBoxInstances(root, kit.box, kit.mats.black, vents);
  addCylinder(
    kit,
    root,
    kit.mats.steel,
    0.095,
    0.035,
    1.8,
    0.72,
    1.004,
    Math.PI / 2,
  );
  addCylinder(
    kit,
    root,
    kit.mats.steel,
    0.095,
    0.035,
    2.22,
    0.72,
    1.004,
    Math.PI / 2,
  );
  addBox(
    kit,
    root,
    kit.accentSoft,
    0.68,
    0.032,
    0.018,
    2.02,
    0.55,
    1.006,
    0,
    false,
    false,
  );

  for (const x of [-1.7, 1.7]) {
    for (const z of [-0.38, 0.5]) {
      addBox(kit, root, kit.mats.steelDark, 0.34, 0.06, 0.3, x, 0.365, z);
      addCylinder(kit, root, kit.mats.steel, 0.055, 0.065, x, 0.405, z);
    }
  }
  addBox(kit, root, kit.mats.steel, 4.75, 0.045, 0.11, 0, 0.23, 1.55);
  const majorTicks: BoxSpec[] = [];
  const minorTicks: BoxSpec[] = [];
  for (let index = 0; index < 17; index++) {
    const x = -2.1 + index * 0.2625;
    const spec: BoxSpec = [
      x,
      0.254,
      1.56,
      index % 4 === 0 ? 0.03 : 0.018,
      0.012,
      index % 4 === 0 ? 0.13 : 0.08,
    ];
    if (index % 4 === 0) majorTicks.push(spec);
    else minorTicks.push(spec);
  }
  addBoxInstances(root, kit.box, kit.accentSoft, majorTicks, false, false);
  addBoxInstances(root, kit.box, kit.mats.steel, minorTicks, false, false);

  return finishStage(kit, surfaceY);
}
