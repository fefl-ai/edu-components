import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Each rigid assembly is batched once. Local X runs from docking port to engines.
export function buildDisplayShip() {
  const bins = makeGeometry(true);
  return new T.Mesh(
    mergeGeometries(
      bins.flatMap((list, i) =>
        list.map((g) => g.translate((Math.floor(i / 3) - 1) * 1.83, 0, 0)),
      ),
    ),
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.47,
      metalness: 0.24,
      side: T.DoubleSide,
    }),
  );
}
function makeGeometry(preview: boolean) {
  const white = 0xf6f0e3,
    steel = 0x8e9e9c,
    dark = 0x293337,
    trim = 0x2db7a2,
    cells = 0x174e50;

  const bins = Array.from({ length: 9 }, () => [] as T.BufferGeometry[]);
  let id = 0;
  function add(
    source: T.BufferGeometry,
    c: number,
    x: number,
    y = 0,
    z = 0,
    angle = 0,
  ) {
    const g = source.index ? source.toNonIndexed() : source;
    g.rotateX(angle).translate(x, y, z);
    const col = new T.Color(c),
      colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) col.toArray(colors, i);
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    bins[id].push(g);
  }
  function tube(
    x: number,
    len: number,
    r: number,
    c: number,
    end = r,
    y = 0,
    z = 0,
    open = false,
  ) {
    add(
      new T.CylinderGeometry(end, r, len, preview ? 16 : 64, 1, open).rotateZ(
        -Math.PI / 2,
      ),
      c,
      x,
      y,
      z,
    );
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: number,
    a = 0,
  ) {
    add(new T.BoxGeometry(w, h, d), c, x, y, z, a);
  }
  function belt(x: number, r: number, n: number, c: number, w = 0.08) {
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n;
      box(x, r * Math.cos(a), r * Math.sin(a), w, 0.032, 0.045, c, a);
    }
  }
  type Point = [number, number, number];
  function pipe(from: Point, to: Point, r = 0.014, c = steel) {
    const a = new T.Vector3(...from),
      b = new T.Vector3(...to);
    const axis = b.clone().sub(a),
      mid = a.lerp(b, 0.5);
    const shape = new T.CylinderGeometry(r, r, axis.length(), preview ? 5 : 8);
    shape.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        axis.normalize(),
      ),
    );
    add(shape, c, mid.x, mid.y, mid.z);
  }
  function port(x: number, r: number) {
    for (const [i, c] of [dark, steel, white, dark, 0x0e3638].entries()) {
      const radius = 0.246 - i * 0.024;
      add(
        new T.CylinderGeometry(
          radius,
          radius,
          0.035,
          preview ? 16 : 48,
        ).rotateX(Math.PI / 2),
        c,
        x,
        0,
        r + 0.021 * i,
      );
    }
    if (preview) return;
    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI) / 6;
      add(
        new T.CylinderGeometry(0.012, 0.012, 0.014, 6).rotateX(Math.PI / 2),
        dark,
        x + 0.21 * Math.cos(a),
        0.21 * Math.sin(a),
        r + 0.05,
      );
    }
    for (let j = 0; j < 3; j++)
      box(
        x - 0.07 + j * 0.034,
        0.06,
        0.102 + r,
        0.022,
        0.055 - j * 0.009,
        0.004,
        0x69beb3,
      );
  }
  function hatch(x: number, r: number, w: number, h: number) {
    for (const [i, c] of [dark, steel, white].entries()) {
      const shape = new RoundedBoxGeometry(
        w - i * 0.032,
        h - i * 0.032,
        0.053,
        1,
        0.024,
      );
      if (id === 3) shape.rotateY(-0.245);
      add(shape, c, x, 0, r + i * 0.018);
    }
    if (preview) return;
    for (const s of [-1, 1]) {
      const y = s * (h / 2 - 0.09);
      pipe([x - 0.08, y, r + 0.08], [x + 0.08, y, r + 0.12], 0.015, dark);
      for (const dx of [-0.08, 0.08])
        box(x + dx, y, r + 0.063 + dx * 0.25, 0.028, 0.04, 0.09, steel);
      box(x + w / 2, s * 0.13, r + 0.09, 0.085, 0.033, 0.072, dark);
    }
  }
  // Quilted blanket: puffed rectangular cells and dark stitching along seams.
  function blanket(x: number) {
    if (preview) {
      tube(x, 0.74, 0.814, white);
      return;
    }
    const g = new T.CylinderGeometry(0.812, 0.812, 0.74, 144, 24, true).rotateZ(
      -Math.PI / 2,
    );
    const pos = g.attributes.position,
      uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const puff = Math.abs(
        Math.sin(uv.getX(i) * Math.PI * 18) *
          Math.sin(uv.getY(i) * Math.PI * 3),
      );
      const f = 1 + 0.034 * puff + 0.004 * Math.sin(i * 22);
      pos.setXYZ(i, pos.getX(i), pos.getY(i) * f, pos.getZ(i) * f);
    }
    g.computeVertexNormals();
    add(g, 0xede6d7, x);
    tube(x, 0.736, 0.81, steel);
    for (const dx of [-0.123, 0.123]) tube(x + dx, 0.006, 0.817, 0x8e8175);
  }
  function coupling(x: number, r: number) {
    if (preview) return;
    tube(x, 0.018, r, dark);
    tube(x - 0.012, 0.02, r * 0.88, steel);
    tube(x - 0.025, 0.014, r * 0.66, dark);
    tube(x - 0.036, 0.018, r * 0.56, 0x515e60);
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      tube(
        x - 0.031,
        0.034,
        0.022,
        i % 4 ? white : trim,
        0.022,
        r * 0.78 * Math.cos(a),
        r * 0.78 * Math.sin(a),
      );
    }
    for (const s of [-1, 1])
      pipe(
        [x - 0.073, s * r * 0.21, -r * 0.22],
        [x - 0.073, s * r * 0.21, r * 0.22],
        0.018,
      );
  }
  // Stepped docking tunnel and radial capture latches
  tube(-0.79, 0.23, 0.57, steel, 0.73);
  for (const [x, r, c] of [
    [-0.94, 0.54, dark],
    [-0.99, 0.49, steel],
    [-1.07, 0.42, dark],
  ]) {
    tube(x, 0.17, r, c, r, 0, 0, true);
    add(
      new T.TorusGeometry(r, 0.027, 6, preview ? 16 : 48).rotateY(Math.PI / 2),
      steel,
      x - 0.085,
    );
  }
  tube(-0.926, 0.04, 0.42, 0x121a1c);
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI * i) / 3,
      y = Math.cos(a),
      z = Math.sin(a);
    box(-1.06, 0.5 * y, 0.5 * z, 0.24, 0.094, 0.11, steel, a);
    box(-1.17, 0.46 * y, 0.46 * z, 0.06, 0.16, 0.11, white, a);
    if (!preview) {
      box(-1.11, 0.555 * y, 0.555 * z, 0.09, 0.02, 0.05, trim, a);
      tube(-1, 0.42, 0.018, steel, 0.018, 0.64 * y, 0.64 * z);
      tube(-1.2, 0.046, 0.03, trim, 0.03, 0.64 * y, 0.64 * z);
    }
  }
  id++;
  blanket(-0.32);
  for (const x of [-0.68, -0.024]) {
    tube(x, 0.032, 0.84, dark);
    belt(x, 0.85, preview ? 6 : 16, trim, 0.066);
  }
  port(-0.346, 0.84);
  id++;
  blanket(0.418);
  tube(0.86, 0.12, 0.78, dark, 0.61);
  for (const x of [0.1, 0.74]) {
    tube(x, 0.028, 0.84, dark);
    belt(x, 0.85, preview ? 6 : 16, trim, 0.07);
  }
  hatch(0.42, 0.835, 0.4, 0.55);
  for (let i = -1; i <= 1; i++) {
    box(0.4, 0.27 * i, -0.81, 0.44, 0.24, 0.115, dark);
    box(0.4, 0.27 * i, -0.88, 0.38, 0.18, 0.04, steel);
    box(0.52, 0.27 * i, -0.91, 0.064, 0.04, 0.01, 0x58e8ca);
  }
  // Return capsule: hollow tapered hull, seats and thermal shield
  id++;
  tube(-0.78, 0.24, 0.58, steel, 0.68);
  tube(-0.06, 1.22, 0.68, white, 0.99, 0, 0, true);
  tube(-0.55, 0.11, 0.726, 0x13ae96, 0.754);
  tube(0.48, 0.062, 0.98, steel, 0.995);
  belt(0.48, 0.99, 32, dark);
  coupling(-0.9, 0.54);
  port(-0.222, 0.827);
  hatch(0.245, 0.92, 0.43, 0.72);
  if (!preview) {
    belt(-0.55, 0.75, 14, steel, 0.054);
    for (let i = 0; i < 14; i++) {
      const a = ((i + 0.5) * Math.PI) / 7,
        y = Math.cos(a),
        z = Math.sin(a);
      pipe(
        [-0.49, 0.73 * y, 0.73 * z],
        [0.46, 0.97 * y, 0.97 * z],
        0.004,
        steel,
      );
      for (let j = 0; j < 7; j++) {
        const r = 0.747 + j * 0.036;
        box(-0.43 + j * 0.142, r * y, r * z, 0.014, 0.018, 0.014, dark, a);
      }
    }
    for (const y of [-1, 1])
      for (const z of [-1, 1]) {
        const a: Point = [-0.31, 0.63 * y, 0.61 * z],
          b: Point = [0.28, 0.74 * y, 0.7 * z];
        pipe(a, b, 0.022);
        pipe(a, [-0.31, 0.48 * y, 0.46 * z], 0.018);
        pipe(b, [0.28, 0.6 * y, 0.58 * z], 0.018);
      }
  }

  id++;
  if (!preview) {
    tube(0.53, 0.06, 0.93, steel);
    for (const y of [-0.53, 0, 0.53]) {
      add(new RoundedBoxGeometry(0.14, 0.42, 0.98, 2, 0.06), dark, 0.33, y, 0);
      for (let i = 0; i < 5; i++)
        add(
          new RoundedBoxGeometry(0.14, 0.37, 0.133, 2, 0.035),
          0x4c6564,
          0.22,
          y,
          -0.29 + i * 0.135,
        );
      add(
        new RoundedBoxGeometry(0.18, 0.35, 0.21, 2, 0.056),
        white,
        0.16,
        y,
        0.397,
      );
      add(
        new RoundedBoxGeometry(0.5, 0.42, 0.13, 2, 0.046),
        steel,
        0.015,
        y,
        -0.4,
      );
      box(0.093, y, -0.08, 0.042, 0.114, 0.091, white);
      for (const s of [-1, 1]) {
        pipe([0.105, y + s * 0.136, 0.29], [0.105, y, -0.08], 0.022, trim);
        pipe([0.105, y + s * 0.177, -0.24], [0.105, y, -0.08], 0.02, dark);
        pipe(
          [0.4, y + s * 0.15, -0.28],
          [0.53, y + s * 0.15, -0.16],
          0.035,
          steel,
        );
        add(
          new RoundedBoxGeometry(0.36, 0.053, 0.07, 1, 0.02),
          dark,
          0.064,
          y + s * 0.19,
          -0.16,
        );
        box(-0.09, y + s * 0.19, -0.11, 0.046, 0.048, 0.036, 0x149f8d);
      }
    }
  }
  id++;
  tube(0.62, 0.14, 1, dark, 1.01);
  coupling(0.55, 0.89);
  tube(0.775, 0.17, 1.015, 0x30383a, 0.86);
  tube(0.88, 0.04, 0.86, dark, 0.65);
  belt(0.65, 1, 36, steel);
  // Service module: solar arrays, propellant tanks and engine cluster
  id++;
  tube(-0.72, 0.4, 0.94, steel, 0.86);
  coupling(-0.92, 0.82);
  tube(-0.7, 0.28, 0.947, trim);
  belt(-0.7, 0.95, 20, white, 0.17);
  for (const sign of [-1, 1]) {
    box(-0.67, sign * 1.17, 0, 0.11, 0.59, 0.12, steel);
    for (let k = 0; k < 3; k++) {
      const y = sign * (1.69 + k * 0.65);
      box(-0.67, y, 0, 1.03, 0.63, 0.043, steel);
      for (const s of [-1, 1]) {
        pipe(
          [-1.17, y + 0.3 * s, 0.043],
          [-0.17, y - 0.3 * s, 0.043],
          0.011,
          white,
        );
        box(-0.67, y + 0.307 * s, 0, 1.03, 0.025, 0.089, white);
        box(-0.67 + 0.5 * s, y, 0, 0.025, 0.632, 0.089, white);
      }
      if (preview) {
        for (let j = -3; j <= 3; j++)
          box(-0.67 + j * 0.122, y, 0, 0.009, 0.59, 0.058, steel);
        box(-0.67, y, 0, 0.98, 0.59, 0.054, cells);
        continue;
      }
      for (let j = 0; j < 8; j++)
        for (let l = 0; l < 5; l++)
          box(
            -1.09 + j * 0.12,
            y - 0.23 + l * 0.115,
            0,
            0.112,
            0.107,
            0.054,
            (j + l) % 2 ? cells : 0x1a6260,
          );
    }
  }
  id++;
  tube(-0.02, 0.96, 0.53, dark);
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5;
    add(
      new T.SphereGeometry(0.212, preview ? 8 : 20, preview ? 5 : 14).scale(
        2.14,
        1,
        1,
      ),
      i % 2 ? steel : white,
      -0.02,
      0.67 * Math.cos(a),
      0.67 * Math.sin(a),
    );
  }
  // Faceted multilayer insulation over the tank rack, with exposed end caps
  const foil = new T.CylinderGeometry(
    0.892,
    0.892,
    0.69,
    preview ? 16 : 72,
    preview ? 1 : 16,
    true,
  ).rotateZ(-Math.PI / 2);
  if (!preview) {
    const p = foil.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const d = 1 + 0.018 * Math.sin(i * 17.12) * Math.cos(i * 0.34);
      p.setXYZ(i, p.getX(i), p.getY(i) * d, p.getZ(i) * d);
    }
    foil.computeVertexNormals();
  }
  add(foil, 0xb4a789, 0.016);
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      const y = 0.32 * s,
        z = 0.87 * t;
      box(0.03, y, z, 0.46, 0.24, 0.062, dark);
      for (let n = 0; n < (preview ? 4 : 13); n++)
        box(
          -0.18 + n * (preview ? 0.14 : 0.035),
          y,
          z + t * 0.04,
          preview ? 0.09 : 0.021,
          0.235,
          0.1,
          white,
        );
      if (!preview) {
        pipe([-0.46, 0.1 * s, 0.91 * t], [0.35, 0.1 * s, 0.91 * t], 0.023);
        pipe([0.35, 0.1 * s, 0.91 * t], [0.42, 0.33 * s, 0.86 * t], 0.023);
        pipe([-0.44, 0.57 * s, 0.73 * t], [0.42, 0.57 * s, 0.73 * t], 0.018);
        for (let n = 0; n < 5; n++)
          box(-0.32 + n * 0.14, 0.1 * s, 0.91 * t, 0.034, 0.066, 0.062, dark);
      }
    }
  }
  for (const x of [-0.44, 0.37]) tube(x, 0.055, 0.89, steel);
  id++;
  tube(0.58, 0.28, 0.86, white, 0.84);
  tube(0.75, 0.09, 0.86, dark);
  belt(0.55, 0.86, 24, steel, 0.15);
  for (const y of [-0.34, 0.34])
    for (const z of [-0.34, 0.34]) {
      tube(0.85, 0.2, 0.19, trim, 0.14, y, z);
      tube(1.14, 0.44, 0.14, 0x272e30, 0.31, y, z, true);
      if (!preview) {
        for (let i = 0; i < 6; i++)
          tube(
            0.8 + 0.028 * i,
            0.016,
            0.208 - 0.007 * i,
            i % 2 ? steel : trim,
            0.208 - 0.007 * i,
            y,
            z,
            true,
          );
        for (let i = 0; i < 12; i++) {
          const a = (i * Math.PI) / 6,
            u = Math.cos(a),
            v = Math.sin(a);
          pipe(
            [0.96, y + 0.16 * u, z + 0.16 * v],
            [1.33, y + 0.305 * u, z + 0.305 * v],
            0.006,
            steel,
          );
        }
        pipe(
          [0.68, y * 1.62, z * 1.62],
          [0.92, y * 1.35, z * 1.35],
          0.035,
          trim,
        );
      }
      tube(1.34, 0.055, 0.315, dark, 0.32, y, z, true);
    }
  return bins;
}
export function buildShip() {
  const groups = Array.from({ length: 3 }, () => new T.Group());
  const bins = makeGeometry(false);
  bins.forEach((list, i) => {
    const mesh = new T.Mesh(
      mergeGeometries(list),
      new T.MeshStandardMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        metalness: 0.28,
        roughness: 0.51,
      }),
    );
    mesh.userData.index = i;
    groups[Math.floor(i / 3)].add(mesh);
  });
  return groups;
}
