import { StageKit, BoxSpec, standard, finishStage, addBox, addRound, addCylinder, addTube, addBoxInstances, addFeet } from "./stage-kit";
export function buildCircuitStage(kit: StageKit) {
  const root = kit.root;
  const surfaceY = 0.34;
  const copper = standard(0xa56e3d, 0.32, 0.86, 0.54);

  const base = addRound(
    kit,
    root,
    kit.mats.graphite,
    3.15,
    0.24,
    2.15,
    0,
    0.12,
    0,
  );
  base.name = "circuit-test-plinth";
  kit.pickMeshes.push(base);

  const deck = addRound(
    kit,
    root,
    kit.mats.deck,
    2.9,
    0.11,
    1.76,
    0,
    0.285,
    0.05,
  );
  deck.name = "circuit-isolation-deck";
  kit.pickMeshes.push(deck);

  addBox(kit, root, kit.mats.black, 3.24, 0.055, 2.22, 0, 0.028, 0);
  addBox(kit, root, kit.mats.steelDark, 2.85, 0.055, 0.11, 0, 0.195, 0.98);
  addBox(kit, root, kit.mats.steelDark, 2.85, 0.055, 0.11, 0, 0.195, -0.98);
  addBox(
    kit,
    root,
    kit.accentSoft,
    1.4,
    0.024,
    0.035,
    0.1,
    0.33,
    0.95,
    0,
    false,
    false,
  );

  for (const x of [-1.21, 1.21]) {
    addBox(kit, root, kit.mats.steel, 0.035, 0.022, 1.48, x, 0.347, 0.05);
  }
  for (const z of [-0.62, 0.66]) {
    addBox(kit, root, kit.mats.steelDark, 2.5, 0.03, 0.055, 0, 0.348, z);
  }
  addFeet(
    kit,
    root,
    [
      [-1.25, -0.82],
      [-1.25, 0.82],
      [1.25, -0.82],
      [1.25, 0.82],
    ],
    0.09,
  );

  addRound(kit, root, kit.mats.graphite, 2.45, 0.68, 0.22, -0.18, 0.68, -0.9);
  addBox(kit, root, kit.mats.steelDark, 2.66, 0.1, 0.28, -0.18, 1.03, -0.9);
  const meterFrame = addBox(
    kit,
    root,
    kit.mats.black,
    0.84,
    0.24,
    0.035,
    -0.65,
    0.79,
    -0.773,
  );
  meterFrame.name = "circuit-meter-window";
  addBox(
    kit,
    root,
    kit.accentSoft,
    0.56,
    0.03,
    0.018,
    -0.65,
    0.79,
    -0.748,
    0,
    false,
    false,
  );
  addBox(
    kit,
    root,
    kit.accent,
    0.11,
    0.09,
    0.018,
    -0.92,
    0.79,
    -0.748,
    0,
    false,
    false,
  );
  for (const x of [0.12, 0.42, 0.72]) {
    addCylinder(
      kit,
      root,
      kit.mats.steel,
      0.055,
      0.045,
      x,
      0.8,
      -0.735,
      Math.PI / 2,
    );
    addBox(kit, root, kit.mats.black, 0.018, 0.09, 0.02, x, 0.8, -0.709);
  }
  for (const x of [-1.24, 1.24]) {
    addBox(kit, root, kit.mats.steelDark, 0.12, 0.36, 0.12, x, 0.52, -0.92);
    addCylinder(kit, root, kit.accentSoft, 0.048, 0.19, x, 0.72, -0.92);
  }

  for (const x of [-1.16, 1.16]) {
    addCylinder(kit, root, kit.mats.steel, 0.06, 0.16, x, 0.42, 0.8);
    addCylinder(kit, root, kit.accent, 0.075, 0.04, x, 0.5, 0.8);
    addCylinder(kit, root, kit.mats.black, 0.025, 0.045, x, 0.535, 0.8);
  }
  addTube(
    kit,
    root,
    kit.mats.rubber,
    [
      [-1.16, 0.53, 0.8],
      [-1.38, 0.4, 0.58],
      [-1.38, 0.38, -0.2],
      [-1.23, 0.53, -0.75],
    ],
    0.028,
  );
  addTube(
    kit,
    root,
    kit.mats.rubber,
    [
      [1.16, 0.53, 0.8],
      [1.4, 0.39, 0.46],
      [1.44, 0.37, -0.08],
      [1.23, 0.45, -0.68],
    ],
    0.028,
  );
  addBox(kit, root, copper, 1.5, 0.035, 0.055, 0, 0.362, 0.76);
  addBox(kit, root, copper, 1.25, 0.035, 0.045, -0.18, 0.362, -0.7);

  addBox(kit, root, kit.mats.steelDark, 0.2, 0.46, 0.82, 1.4, 0.58, 0.04);
  const fins: BoxSpec[] = Array.from({ length: 8 }, (_, index) => [
    1.405,
    0.58,
    -0.27 + index * 0.085,
    0.32,
    0.43,
    0.03,
  ]);
  addBoxInstances(root, kit.box, kit.mats.steel, fins, true, true);
  addBox(
    kit,
    root,
    kit.accentSoft,
    0.025,
    0.35,
    0.68,
    1.525,
    0.57,
    0.04,
    0,
    false,
    false,
  );

  return finishStage(kit, surfaceY);
}

export function buildKinematicsStage(kit: StageKit) {
  const root = kit.root;
  const surfaceY = 0.28;

  const base = addRound(
    kit,
    root,
    kit.mats.graphite,
    4.15,
    0.2,
    1.65,
    0,
    0.1,
    0,
  );
  base.name = "kinematics-track-bed";
  kit.pickMeshes.push(base);

  const track = addRound(kit, root, kit.mats.deck, 3.7, 0.1, 0.68, 0, 0.23, 0);
  track.name = "kinematics-track-deck";
  kit.pickMeshes.push(track);

  addBox(kit, root, kit.mats.black, 4.24, 0.05, 1.74, 0, 0.025, 0);
  for (const z of [-0.46, 0.46]) {
    addBox(kit, root, kit.mats.steelDark, 3.92, 0.16, 0.095, 0, 0.24, z);
    addBox(kit, root, kit.mats.steel, 3.78, 0.024, 0.055, 0, 0.33, z);
    addBox(
      kit,
      root,
      kit.accentSoft,
      2.65,
      0.018,
      0.03,
      0,
      0.345,
      z,
      0,
      false,
      false,
    );
  }
  for (const x of [-1.92, 1.92]) {
    addBox(kit, root, kit.mats.steelDark, 0.17, 0.3, 1.14, x, 0.34, 0);
    addBox(
      kit,
      root,
      kit.mats.rubber,
      0.11,
      0.22,
      0.74,
      x - Math.sign(x) * 0.11,
      0.38,
      0,
    );
    addBox(
      kit,
      root,
      kit.accent,
      0.06,
      0.2,
      0.78,
      x - Math.sign(x) * 0.18,
      0.4,
      0,
      0,
      false,
      false,
    );
  }
  addFeet(
    kit,
    root,
    [
      [-1.65, -0.62],
      [-1.65, 0.62],
      [0, -0.62],
      [0, 0.62],
      [1.65, -0.62],
      [1.65, 0.62],
    ],
    0.085,
  );

  addBox(kit, root, kit.mats.steelDark, 3.9, 0.055, 0.12, 0, 0.19, 0.74);
  const majorTicks: BoxSpec[] = [];
  const minorTicks: BoxSpec[] = [];
  for (let index = 0; index < 25; index++) {
    const x = -1.8 + index * 0.15;
    const spec: BoxSpec = [
      x,
      0.228,
      0.748,
      index % 5 === 0 ? 0.03 : 0.016,
      0.012,
      index % 5 === 0 ? 0.13 : 0.075,
    ];
    if (index % 5 === 0) majorTicks.push(spec);
    else minorTicks.push(spec);
  }
  addBoxInstances(root, kit.box, kit.accentSoft, majorTicks, false, false);
  addBoxInstances(root, kit.box, kit.mats.steel, minorTicks, false, false);

  for (const z of [-0.57, 0.57]) {
    addBox(kit, root, kit.mats.steelDark, 0.105, 0.78, 0.105, 1.28, 0.61, z);
    addBox(kit, root, kit.mats.steel, 0.32, 0.07, 0.24, 1.28, 0.19, z);
  }
  addBox(kit, root, kit.mats.steelDark, 0.14, 0.11, 1.35, 1.28, 1.02, 0);
  addBox(kit, root, kit.mats.graphite, 0.28, 0.25, 0.34, 1.28, 0.84, 0);
  addBox(
    kit,
    root,
    kit.accent,
    0.18,
    0.05,
    0.24,
    1.28,
    0.705,
    0,
    0,
    false,
    false,
  );
  addBox(
    kit,
    root,
    kit.accentSoft,
    0.18,
    0.16,
    0.08,
    1.18,
    0.84,
    0.2,
    0,
    false,
    false,
  );

  addRound(kit, root, kit.mats.graphite, 0.58, 0.38, 0.42, -1.28, 0.39, -0.58);
  addBox(kit, root, kit.mats.black, 0.42, 0.16, 0.02, -1.28, 0.41, -0.36);
  addBox(
    kit,
    root,
    kit.accentSoft,
    0.26,
    0.025,
    0.015,
    -1.28,
    0.43,
    -0.345,
    0,
    false,
    false,
  );
  addCylinder(
    kit,
    root,
    kit.mats.steel,
    0.055,
    0.035,
    -1.44,
    0.47,
    -0.36,
    Math.PI / 2,
  );
  addCylinder(
    kit,
    root,
    kit.mats.steel,
    0.055,
    0.035,
    -1.24,
    0.47,
    -0.36,
    Math.PI / 2,
  );

  addBox(kit, root, kit.mats.steelDark, 3.15, 0.06, 0.1, 0, 0.16, -0.68);
  addTube(
    kit,
    root,
    kit.mats.rubber,
    [
      [-1.2, 0.24, -0.58],
      [-0.8, 0.13, -0.72],
      [0.1, 0.11, -0.76],
      [0.86, 0.13, -0.72],
      [1.16, 0.32, -0.63],
    ],
    0.032,
  );

  return finishStage(kit, surfaceY);
}
