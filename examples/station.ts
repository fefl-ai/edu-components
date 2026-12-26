import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { buildDisplayShip } from "./orbiter";

export const stationPitch = 3.5;
// Local +Z is the visiting vehicle axis. Port and starboard labs run along X.
// Group origins stay independent of the mesh centres for the exploded view.
function assemblies(low: boolean) {
  const bins = Array.from({ length: 9 }, () => [] as T.BufferGeometry[]);
  const pearl = 0xf6f0e3,
    steel = 0x99a4a1,
    ink = 0x293337,
    trim = 0x37bba6,
    cells = 0x104749;
  const sides = low ? 12 : 36;
  type P = [number, number, number];
  let id = 0;
  function add(
    shape: T.BufferGeometry,
    c: number,
    x: number,
    y: number,
    z: number,
  ) {
    const g = shape.index ? shape.toNonIndexed() : shape;
    g.translate(x, y, z);
    const cols = new Float32Array(g.attributes.position.count * 3),
      color = new T.Color(c);
    for (let i = 0; i < cols.length; i += 3) color.toArray(cols, i);
    g.setAttribute("color", new T.BufferAttribute(cols, 3));
    bins[id].push(g);
  }
  const cube = new T.BoxGeometry().toNonIndexed();
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: number,
  ) {
    add(cube.clone().scale(w, h, d), c, x, y, z);
  }
  function rod(a: P, b: P, r: number, c: number, n = low ? 5 : 8) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b),
      delta = end.clone().sub(start),
      mid = start.lerp(end, 0.5);
    const g = new T.CylinderGeometry(r, r, delta.length(), n);
    g.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        delta.normalize(),
      ),
    );
    add(g, c, mid.x, mid.y, mid.z);
  }
  function axle(x: number, l: number, r: number, c: number) {
    rod([x - l / 2, 0, 0], [x + l / 2, 0, 0], r, c, sides);
  }
  function keel(z: number, l: number, r: number, c: number) {
    rod([0, 0, z - l / 2], [0, 0, z + l / 2], r, c, sides);
  }
  function joint(p: P, r: number, c: number) {
    add(new T.SphereGeometry(r, low ? 10 : 24, low ? 7 : 16), c, ...p);
  }
  for (const s of [-1, 1]) {
    // Airlock, pressure vessel, and twin rotary wings on each laboratory.
    const index = s < 0 ? 0 : 6;
    id = index + (s < 0 ? 2 : 0);
    axle(-1.91 * s, 1.62, 0.42, steel);
    axle(-0.5 * s, 3.22, 0.71, pearl);
    for (const x of [-2.15, -1.88, -0.98, 0.14, 1.06]) {
      axle(x * s, 0.075, 0.727, ink);
      axle((x + 0.065) * s, 0.045, 0.733, steel);
    }
    axle(-1.66 * s, 0.2, 0.72, s < 0 ? 0x179a88 : 0x23bda5);
    for (const a of [-1, 1]) {
      box(-0.48 * s, 0.69 * a, 0, 2.08, 0.13, 0.59, steel);
      for (let j = 0; j < 6; j++)
        box((j * 0.34 - 1.34) * s, 0.76 * a, 0, 0.31, 0.05, 0.56, pearl);
      rod([-1.55 * s, 0.5 * a, 0.57], [0.9 * s, 0.5 * a, 0.57], 0.033, trim);
      for (let j = 0; j < 3; j++) {
        const x = (j * 0.73 - 1.16) * s;
        box(x, 0, a * 0.71, 0.56, 0.44, 0.12, steel);
        box(x, 0, a * 0.79, 0.5, 0.37, 0.052, pearl);
        if (!low)
          for (let f = 0; f < 8; f++)
            box(x - 0.2 + f * 0.057, 0, a * 0.82, 0.012, 0.29, 0.018, steel);
      }
    }
    if (!low)
      for (let j = 0; j < 16; j++) {
        const a = (j * Math.PI) / 8,
          y = Math.sin(a) * 0.714,
          z = Math.cos(a) * 0.714;
        rod([-2.08 * s, y, z], [s, y, z], 0.009, steel);
        for (const x of [-1.8, -0.87, 0.24, 0.89])
          box(x * s, y, z, 0.063, 0.048, 0.048, trim);
      }
    // External payload rack, handrails and diagonal braces on the lab shell.
    for (const a of [-1, 1]) {
      rod([-1.87 * s, 0.69, a * 0.51], [0.96 * s, 0.69, a * 0.51], 0.024, trim);
      for (let k = 0; k < 5; k++) {
        const x = (-1.87 + k * 0.7) * s;
        rod([x, 0.69, a * 0.51], [x, 0.47, a * 0.48], 0.026, steel);
        if (k < 4 && !low)
          rod([x, 0.69, a * 0.51], [x + 0.7 * s, 0.47, a * 0.48], 0.016, ink);
      }
    }
    if (!low) {
      rod([-2.51 * s, 0, 0], [-2.72 * s, 0, 0], 0.465, ink, sides);
      rod([-2.71 * s, 0, 0], [-2.75 * s, 0, 0], 0.37, steel, sides);
      rod([-2.74 * s, 0, 0], [-2.77 * s, 0, 0], 0.28, cells, sides);
      for (const a of [-1, 1]) {
        box(0.61 * s, 0.87, a * 0.16, 0.24, 0.21, 0.18, ink);
        box(0.61 * s, 0.99, a * 0.16, 0.18, 0.03, 0.14, trim);
      }
    }
    id = index + 1;
    axle(1.67 * s, 1.06, 0.56, pearl);
    for (const x of [1.22, 1.99, 2.18]) axle(x * s, 0.095, 0.598, steel);
    for (const [r, c, z] of [
      [0.417, ink, 0.47],
      [0.38, steel, 0.53],
      [0.315, pearl, 0.59],
      [0.206, ink, 0.65],
      [0.17, cells, 0.67],
    ]) {
      rod([1.62 * s, 0, z], [1.62 * s, 0, z + 0.054], r, c, sides);
    }
    for (const t of [-1, 1]) {
      box(1.64 * s, 0.55 * t, 0, 0.6, 0.16, 0.36, trim);
      if (!low)
        for (let k = 0; k < 4; k++)
          box((1.4 + 0.15 * k) * s, 0.65 * t, 0, 0.11, 0.1, 0.34, steel);
    }
    id = index + (s < 0 ? 0 : 2);
    axle(2.54 * s, 0.72, 0.265, ink);
    axle(2.55 * s, 0.46, 0.34, trim);
    for (const t of [-1, 1]) {
      rod([2.55 * s, 0, 0], [2.55 * s, 0, 0.94 * t], 0.1, steel);
      for (const a of [-1, 1])
        rod(
          [2.55 * s, 0, 0.5 * t],
          [2.55 * s + 0.83 * a, 0, 0.92 * t],
          0.031,
          steel,
        );
      for (let j = 0; j < 5; j++) {
        const z = t * (1.34 + j * 0.905),
          x = 2.55 * s;
        box(x, 0, z, 1.79, 0.066, 0.884, ink);
        if (low) {
          box(x, 0, z, 1.71, 0.08, 0.82, j % 2 ? cells : 0x1c5d5a);
          for (const u of [-0.6, -0.3, 0.3, 0.6])
            box(x + u, 0, z, 0.014, 0.09, 0.82, steel);
        } else
          for (let col = 0; col < 12; col++)
            for (let row = 0; row < 6; row++)
              box(
                x - 0.78 + col * 0.142,
                0,
                z - 0.34 + row * 0.136,
                0.135,
                0.076,
                0.13,
                [0x134745, 0x226761, 0x133637][(col + row * j) % 3],
              );
        for (const a of [-1, 1]) {
          box(x + 0.886 * a, 0, z, 0.024, 0.106, 0.9, steel);
          box(x, 0, z + a * 0.43, 1.8, 0.11, 0.021, steel);
          if (!low)
            rod(
              [x - 0.88, 0.066, z + 0.41 * a],
              [x + 0.88, 0.066, z - 0.41 * a],
              0.009,
              pearl,
            );
        }
        box(x, 0, z, 0.03, 0.1, 0.89, trim);
      }
    }
  }
  // Central node, axial habitation section and the external articulated arm.
  id = 3;
  joint([0, 0, 0], 0.86, pearl);
  axle(0, 1.76, 0.52, steel);
  keel(0, 1.86, 0.5, steel);
  for (const s of [-1, 1]) {
    rod([0, s * 0.64, 0], [0, s * 0.89, 0], 0.48, ink, sides);
    rod([0, s * 0.88, 0], [0, s * 0.95, 0], 0.383, steel, sides);
    rod([0, s * 0.94, 0], [0, s * 0.97, 0], 0.32, 0x103c3b, sides);
  }
  // Concentric hatch seals and capture dogs face every docking axis.
  for (const axis of [
    new T.Vector3(1, 0, 0),
    new T.Vector3(0, 0, 1),
    new T.Vector3(0, 1, 0),
  ]) {
    for (const sign of [-1, 1]) {
      const q = new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 0, 1),
        axis.clone().multiplyScalar(sign),
      );
      const center = axis.clone().multiplyScalar(sign * 0.895);
      add(
        new T.TorusGeometry(0.466, 0.046, 6, low ? 12 : 36).applyQuaternion(q),
        steel,
        ...center.toArray(),
      );
      if (low) continue;
      for (const [r, z, c] of [
        [0.397, 0.92, ink],
        [0.337, 0.933, steel],
        [0.26, 0.955, 0x203b39],
      ]) {
        const point = axis.clone().multiplyScalar(sign * z);
        add(
          new T.CylinderGeometry(r, r, 0.032, 32)
            .rotateX(Math.PI / 2)
            .applyQuaternion(q),
          c,
          ...point.toArray(),
        );
      }
      for (let k = 0; k < 8; k++) {
        const point = new T.Vector3(
          0.442 * Math.cos((k * Math.PI) / 4),
          0.442 * Math.sin((k * Math.PI) / 4),
          0.954,
        ).applyQuaternion(q);
        add(
          cube.clone().scale(0.07, 0.07, 0.078).applyQuaternion(q),
          k % 2 ? trim : ink,
          ...point.toArray(),
        );
      }
    }
  }
  id = 4;
  keel(-2.03, 2.34, 0.685, pearl);
  keel(-3.92, 1.84, 0.856, pearl);
  keel(-5.1, 0.58, 0.68, steel);
  for (const z of [-1.02, -1.29, -2.67, -3.18, -4.41, -4.8, -5.31])
    keel(z, 0.105, z < -3 && z > -5 ? 0.88 : 0.711, ink);
  keel(-3.43, 0.28, 0.88, 0x178c7f);
  for (const s of [-1, 1]) {
    box(s * 0.73, 0, -3.8, 0.36, 0.86, 1.57, trim);
    for (let j = 0; j < 6; j++)
      box(s * 0.769, 0.46, -3.15 - j * 0.25, 0.38, 0.084, 0.215, pearl);
    rod([s * 0.46, 0.57, -1], [s * 0.46, 0.57, -4.76], 0.044, steel);
    for (let j = 0; j < 3; j++)
      box(s * 0.29, 0.67, -1.42 - j * 0.5, 0.396, 0.158, 0.406, steel);
    for (const a of [-1, 1]) {
      rod([s * 0.26, a * 0.26, -5.28], [s * 0.26, a * 0.26, -5.66], 0.135, ink);
    }
  }
  // Mast, feed horn and shallow parabolic communication dish.
  rod([-0.61, 0.4, -3.66], [-1.48, 1.24, -3.66], 0.087, steel);
  const dish = new T.LatheGeometry(
    [
      new T.Vector2(0.001, 0),
      new T.Vector2(0.23, 0.04),
      new T.Vector2(0.44, 0.135),
      new T.Vector2(0.61, 0.27),
    ],
    low ? 12 : 36,
  );
  add(dish.rotateX(0.74), pearl, -1.48, 1.24, -3.66);
  for (const s of [-1, 1]) {
    rod([-1.48 + 0.565 * s, 1.42, -3.49], [-1.48, 1.72, -3.19], 0.021, steel);
    rod([s * 0.82, 0.46, -4.42], [s * 1.05, 1.2, -4.42], 0.024, trim);
    joint([s * 1.05, 1.2, -4.42], 0.052, ink);
  }
  joint([-1.48, 1.72, -3.19], 0.086, trim);
  if (!low) {
    for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 8;
      rod(
        [0.58 * Math.cos(a), 0.58 * Math.sin(a), -0.87],
        [0.58 * Math.cos(a), 0.58 * Math.sin(a), -0.98],
        0.044,
        trim,
      );
    }
    keel(-0.85, 0.045, 0.485, ink);
    keel(-0.81, 0.047, 0.399, steel);
    keel(-0.78, 0.031, 0.335, 0x223b39);
  }
  id = 5;
  const points: P[] = [
    [0.52, 0.48, -3.68],
    [1.15, 1.18, -3.68],
    [2.98, 1.68, -2.44],
    [3.52, 1.41, -0.66],
    [3.41, 1.03, -0.29],
  ];
  points.forEach((p, i) => {
    joint(p, 0.197, ink);
    const [x, y, z] = p;
    rod([x, y, z + 0.08], [x, y, z + 0.182], 0.164, steel, low ? 8 : 20);
    rod([x, y, z + 0.18], [x, y, z + 0.21], 0.102, trim, low ? 8 : 20);
    if (!low) {
      rod([x, y, z + 0.21], [x, y, z + 0.22], 0.063, ink);
      if (i) {
        const from = new T.Vector3(...points[i - 1]);
        for (const t of [0.19, 0.76]) {
          const a = from.clone().lerp(new T.Vector3(...p), t);
          const b = from.clone().lerp(new T.Vector3(...p), t + 0.044);
          rod(a.toArray(), b.toArray(), 0.125, steel, 16);
        }
      }
    }
    if (i) {
      rod(points[i - 1], p, 0.105, pearl);
      if (!low)
        rod(
          [points[i - 1][0], points[i - 1][1] + 0.11, points[i - 1][2]],
          [p[0], p[1] + 0.11, p[2]],
          0.021,
          trim,
        );
    }
  });
  return bins.map((list) => mergeGeometries(list));
}

function visitor() {
  const ship = buildDisplayShip();
  ship.geometry
    .scale(0.53, 0.53, 0.53)
    .rotateX(Math.PI / 2)
    .rotateY(-Math.PI / 2)
    .translate(0, 0, 2.5);
  return ship;
}

export function displayStation() {
  const ship = visitor();
  const parts = assemblies(true);
  parts.forEach((g, i) =>
    g.translate((Math.floor(i / 3) - 1) * stationPitch, 0, 0),
  );
  ship.geometry = mergeGeometries([...parts, ship.geometry]);
  return ship;
}

export function buildStation() {
  const groups = Array.from({ length: 3 }, () => new T.Group());
  assemblies(false).forEach((geometry, i) => {
    const mesh = new T.Mesh(
      geometry,
      new T.MeshStandardMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        metalness: 0.23,
        roughness: 0.46,
      }),
    );
    mesh.userData.index = i;
    groups[Math.floor(i / 3)].add(mesh);
  });
  return { groups, ship: visitor() };
}
