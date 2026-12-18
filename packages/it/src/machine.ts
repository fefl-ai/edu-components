import type { BeltMaterial } from "./contracts";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { station as s, type sortingCycle } from "./sorting";
type State = ReturnType<typeof sortingCycle>;
const steel = 0xb0c9da,
  dark = 0x23374c,
  white = 0xe8f1f5,
  teal = 0x0fb5ad,
  gold = 0xffaf32;
function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
function mesh(
  parent: T.Object3D,
  geometry: T.BufferGeometry,
  color: number,
  x: number,
  y: number,
  z: number,
) {
  const m = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({
      color,
      roughness: 0.43,
      metalness: color === steel ? 0.58 : 0.12,
    }),
  );
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
function box(
  parent: T.Object3D,
  color: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r = 0,
) {
  return mesh(
    parent,
    r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d),
    color,
    x,
    y,
    z,
  );
}
function rod(
  p: T.Object3D,
  c: number,
  x: number,
  y: number,
  z: number,
  r: number,
  length: number,
  axis = "y",
) {
  const m = mesh(p, new T.CylinderGeometry(r, r, length, 24), c, x, y, z);
  if (axis === "z") m.rotation.x = Math.PI / 2;
  if (axis === "x") m.rotation.z = Math.PI / 2;
  return m;
}
function conveyor(scene: T.Scene) {
  const base = group(scene);
  const belt = box(base, 0x314956, 0.87, -0.044, 0, 2.2, 0.088, 0.44, 0.014);
  const marks = Array.from({ length: 22 }, () =>
    box(base, 0x55717b, 0, 0.0001, 0, 0.003, 0.0002, 0.43),
  );
  for (const x of [-0.23, 1.97]) rod(base, dark, x, -0.05, 0, 0.05, 0.46, "z");
  for (const sign of [-1, 1]) {
    box(base, steel, 0.87, -0.054, 0.24 * sign, 2.31, 0.103, 0.035, 0.008);
    box(base, dark, 0.87, -0.052, 0.259 * sign, 2.24, 0.025, 0.003);
    for (const x of [-0.2, 0.4, 1, 1.9])
      rod(base, steel, x, -0.052, 0.263 * sign, 0.009, 0.009, "z");
    for (const x of [-0.1, 1.81]) {
      box(base, steel, x, -0.263, 0.19 * sign, 0.065, 0.33, 0.063);
      box(base, dark, x, -0.263, 0.223 * sign, 0.015, 0.31, 0.003);
      box(base, dark, x, -0.436, 0.19 * sign, 0.11, 0.028, 0.1, 0.009);
    }
    for (let i = 0; i < 12; i++)
      box(
        base,
        i % 2 ? gold : dark,
        1.82 + i * 0.012,
        -0.012,
        0.26 * sign,
        0.012,
        0.018,
        0.003,
      );
  }
  box(base, teal, 1.92, -0.097, 0.326, 0.16, 0.15, 0.12, 0.018);
  rod(base, dark, 1.92, -0.097, 0.401, 0.057, 0.036, "z");
  for (let i = 0; i < 5; i++)
    box(base, steel, 1.89 + i * 0.015, -0.097, 0.421, 0.005, 0.055, 0.003);
  return (position: number, material: Required<BeltMaterial>) => {
    belt.material.color.set(material.color);
    belt.material.roughness = material.roughness;
    belt.material.metalness = material.metalness;
    marks.forEach(
      (m, i) => (m.position.x = -0.21 + i * 0.1 + (position % 0.1)),
    );
  };
}
function detector(scene: T.Scene) {
  const sensor = group(scene);
  for (const sign of [-1, 1]) {
    box(sensor, dark, 0, 0.01, 0.236 * sign, 0.032, 0.15, 0.038);
    box(sensor, gold, 0, 0.079, 0.234 * sign, 0.062, 0.076, 0.06, 0.006);
    rod(sensor, dark, 0, 0.08, 0.2 * sign, 0.022, 0.025, "z");
  }
  const beam = rod(sensor, teal, 0, 0.08, 0, 0.003, 0.385, "z");
  const lamp = rod(sensor, teal, 0, 0.125, 0.234, 0.012, 0.018);
  return (x: number, state: State) => {
    sensor.position.x = x;
    beam.visible = !state.blocked;
    beam.material.emissive.setHex(0x00dec1);
    lamp.material.emissive.setHex(state.blocked ? 0xff3d12 : 0x00c78b);
  };
}
function gantry(scene: T.Scene) {
  const frame = group(scene, s.pick);
  for (const z of [0.34, -0.87]) {
    box(frame, steel, 0, 0.14, z, 0.087, 1.15, 0.078, 0.004);
    box(frame, dark, 0, 0.14, z + 0.04, 0.025, 1.14, 0.004);
    box(frame, teal, 0, 0.553, z, 0.105, 0.15, 0.094, 0.007);
    box(frame, dark, 0, -0.421, z, 0.18, 0.058, 0.16, 0.01);
  }
  box(frame, white, 0, 0.69, -0.265, 0.14, 0.105, 1.34, 0.008);
  for (const sign of [-1, 1])
    box(frame, dark, sign * 0.071, 0.69, -0.265, 0.006, 0.035, 1.3);
  box(frame, teal, 0, 0.69, 0.415, 0.153, 0.118, 0.05, 0.008);
  box(frame, dark, 0, 0.69, -1, 0.13, 0.122, 0.18, 0.012);
  for (const x of [-0.044, 0.044])
    rod(frame, steel, x, 0.749, -0.265, 0.013, 1.23, "z");
  const carriage = group(frame);
  box(carriage, teal, 0, 0.77, 0, 0.205, 0.067, 0.18, 0.009);
  for (const side of [-1, 1])
    box(carriage, teal, side * 0.093, 0.682, 0, 0.03, 0.145, 0.168, 0.005);
  box(carriage, dark, 0, 0.593, 0, 0.216, 0.058, 0.17, 0.007);
  const slide = group(carriage);
  const rails = [-0.068, 0, 0.068].map((x) =>
    rod(carriage, steel, x, 0.4, 0, x ? 0.012 : 0.023, 1),
  );
  box(slide, teal, 0, 0.242, 0, 0.185, 0.048, 0.135, 0.008);
  box(slide, white, 0, 0.19, 0, 0.13, 0.064, 0.204, 0.009);
  box(slide, dark, 0, 0.19, 0.104, 0.078, 0.025, 0.005);
  const pads = [-1, 1].map((sign) => {
    const jaw = group(slide);
    box(jaw, dark, 0, 0.148, sign * 0.014, 0.057, 0.024, 0.04, 0.003);
    box(jaw, steel, 0, 0.09, sign * 0.014, s.pad, 0.114, 0.016, 0.002);
    box(jaw, 0x233643, 0, 0.077, sign * 0.003, s.pad, 0.094, 0.006);
    return jaw;
  });
  return (state: State) => {
    carriage.position.z = state.z;
    slide.position.y = state.lift;
    const span = 0.57 - (state.lift + 0.26);
    rails.forEach((r) => {
      r.position.y = 0.57 - span / 2;
      r.scale.y = span;
    });
    pads.forEach((pad, i) => (pad.position.z = ((i ? 1 : -1) * state.gap) / 2));
  };
}
export function machine(scene: T.Scene) {
  const run = conveyor(scene),
    detect = detector(scene),
    move = gantry(scene);
  const grid = new T.GridHelper(9, 45, 0x485e78, 0x263e53);
  grid.position.y = -0.451;
  scene.add(grid);
  box(scene, dark, s.pick, -0.247, s.bin, 0.32, 0.397, 0.28, 0.012);
  box(scene, teal, s.pick, -0.025, s.bin, 0.45, 0.05, 0.38, 0.014);
  for (const sign of [-1, 1]) {
    box(scene, white, s.pick + sign * 0.213, 0.024, s.bin, 0.024, 0.055, 0.38);
    box(scene, white, s.pick, 0.024, s.bin + sign * 0.18, 0.41, 0.055, 0.02);
  }
  const parcel = group(scene);
  box(parcel, 0xe68a28, 0, s.height / 2, 0, s.length, s.height, s.width, 0.004);
  box(
    parcel,
    0xffcb6b,
    0,
    s.height / 2,
    0,
    0.026,
    s.height + 0.001,
    s.width + 0.001,
  );
  box(parcel, white, 0.035, s.height + 0.001, 0, 0.033, 0.002, 0.077);
  for (let i = 0; i < 7; i++)
    box(
      parcel,
      dark,
      0.035,
      s.height + 0.0025,
      -0.025 + i * 0.008,
      0.022,
      0.001,
      i % 2 ? 0.002 : 0.004,
    );
  return {
    draw(
      state: State,
      sensor: number,
      distance: number,
      material: Required<BeltMaterial>,
    ) {
      run(distance, material);
      detect(sensor, state);
      move(state);
      parcel.position.set(state.x, state.bottom, state.parcelZ);
      parcel.visible = state.visible;
    },
  };
}
