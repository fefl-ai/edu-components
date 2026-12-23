import * as T from "three";
import type { BeltMaterial } from "./contracts.ts";
import { ModelKit, SORTER_PALETTE } from "./machine-parts.ts";
import { station as S, type sortingCycle } from "./sorting.ts";

type SortingState = ReturnType<typeof sortingCycle>;

export const CONVEYOR_DIMENSIONS = {
  left: -0.31,
  right: 2.05,
  center: 0.87,
  beltHalf: 0.228,
  beltTop: -0.002,
  deckTop: -0.115,
  floorY: -0.514,
} as const;

const finite = (value: number, fallback: number) =>
  Number.isFinite(value) ? value : fallback;

function buildChassis(kit: ModelKit, root: T.Group) {
  const frame = kit.group(root, "conveyor-frame");
  const center = CONVEYOR_DIMENSIONS.center;

  kit.rounded(frame, "cream", 2.62, 0.3, 0.64, 0.055, {
    x: center,
    y: -0.265,
  });
  kit.rounded(frame, "cream", 2.66, 0.055, 0.69, 0.026, {
    x: center,
    y: -0.121,
  });
  kit.rounded(frame, "creamShade", 2.5, 0.075, 0.655, 0.028, {
    x: center,
    y: -0.37,
  });

  for (const side of [-1, 1]) {
    kit.rounded(frame, "graphite", 2.34, 0.074, 0.04, 0.018, {
      x: center,
      y: -0.405,
      z: side * 0.331,
    });
    kit.rounded(frame, "cream", 2.12, 0.152, 0.028, 0.018, {
      x: center - 0.03,
      y: -0.24,
      z: side * 0.323,
    });
    kit.rounded(frame, "creamShade", 1.92, 0.012, 0.012, 0.005, {
      x: center - 0.03,
      y: -0.3,
      z: side * 0.341,
      castShadow: false,
    });

    for (const x of [-0.22, 0.36, 1.38, 1.96]) {
      kit.bolt(frame, x, -0.32, side * 0.343, 0.011, "z");
      kit.bolt(frame, x, -0.155, side * 0.343, 0.009, "z");
    }

    for (const x of [-0.17, 1.91]) {
      kit.cylinder(frame, "rubber", 0.057, 0.062, 0.088, {
        x,
        y: -0.468,
        z: side * 0.238,
        segments: 24,
      });
      kit.cylinder(frame, "steelDark", 0.064, 0.064, 0.018, {
        x,
        y: -0.431,
        z: side * 0.238,
        segments: 24,
      });
    }
  }

  for (const x of [-0.445, 2.185]) {
    kit.rounded(frame, "graphite", 0.115, 0.15, 0.69, 0.028, {
      x,
      y: -0.352,
    });
    kit.rounded(frame, "graphiteSoft", 0.03, 0.095, 0.62, 0.012, {
      x: x + (x < 0 ? -0.055 : 0.055),
      y: -0.355,
    });
    for (const z of [-0.22, 0.22]) {
      kit.bolt(frame, x + (x < 0 ? -0.064 : 0.064), -0.352, z, 0.011, "x");
    }
  }

  kit.rounded(frame, "amber", 0.34, 0.026, 0.018, 0.012, {
    x: -0.04,
    y: -0.187,
    z: 0.35,
    castShadow: false,
  });
  kit.rounded(frame, "graphite", 0.365, 0.042, 0.02, 0.018, {
    x: -0.04,
    y: -0.187,
    z: 0.34,
  });
  kit.rounded(frame, "amber", 0.018, 0.19, 0.058, 0.012, {
    x: 2.245,
    y: -0.245,
    z: 0.15,
    castShadow: false,
  });
  kit.rounded(frame, "graphite", 0.022, 0.215, 0.078, 0.014, {
    x: 2.235,
    y: -0.245,
    z: 0.15,
  });

  for (const side of [-1, 1]) {
    kit.rounded(frame, "steelDark", 2.43, 0.074, 0.056, 0.012, {
      x: center,
      y: -0.037,
      z: side * 0.264,
    });
    kit.rounded(frame, "steel", 2.36, 0.052, 0.06, 0.012, {
      x: center,
      y: -0.036,
      z: side * 0.269,
    });
    kit.box(frame, "graphite", 2.25, 0.015, 0.007, {
      x: center,
      y: -0.036,
      z: side * 0.302,
      castShadow: false,
    });
    kit.box(frame, "chrome", 2.31, 0.009, 0.008, {
      x: center,
      y: -0.011,
      z: side * 0.295,
      castShadow: false,
    });

    for (const x of [0.02, 1.72]) {
      kit.rounded(frame, "steel", 0.075, 0.235, 0.072, 0.012, {
        x,
        y: -0.177,
        z: side * 0.287,
      });
      kit.box(frame, "steelDark", 0.018, 0.18, 0.008, {
        x,
        y: -0.177,
        z: side * 0.328,
        castShadow: false,
      });
      for (const y of [-0.085, -0.268]) {
        kit.bolt(frame, x, y, side * 0.327, 0.01, "z");
      }
    }
    kit.rounded(frame, "steelDark", 0.09, 0.105, 0.055, 0.01, {
      x: 0.92,
      y: -0.23,
      z: side * 0.305,
    });
    kit.bolt(frame, 0.92, -0.23, side * 0.337, 0.011, "z");
  }

  // Rear equipment deck carries the robot pedestal and output tray in one footprint.
  const deck = kit.group(frame, "equipment-deck", 1.46, CONVEYOR_DIMENSIONS.deckTop, -0.56);
  kit.rounded(deck, "cream", 1.23, 0.184, 0.58, 0.052, { y: -0.092 });
  kit.rounded(deck, "creamShade", 1.15, 0.06, 0.5, 0.026, { y: -0.171 });
  kit.rounded(deck, "graphite", 1.13, 0.072, 0.47, 0.02, { y: -0.218 });
  for (const x of [-0.48, 0.48]) {
    for (const z of [-0.205, 0.205]) {
      kit.cylinder(deck, "rubber", 0.052, 0.057, 0.14, {
        x,
        y: -0.324,
        z,
        segments: 20,
      });
      kit.cylinder(deck, "steelDark", 0.061, 0.061, 0.018, {
        x,
        y: -0.258,
        z,
        segments: 20,
      });
      kit.bolt(deck, x, 0.004, z, 0.011, "y");
    }
  }
  for (const x of [-0.28, 0.28]) {
    kit.bolt(deck, x, -0.035, 0.294, 0.01, "z");
  }

  // Short backstop seen behind the parcel lane in the reference machine.
  const guide = kit.group(frame, "rear-guide", 0.12, 0, -0.284);
  kit.rounded(guide, "creamShade", 0.46, 0.105, 0.036, 0.012, { y: 0.072 });
  kit.rounded(guide, "steelDark", 0.43, 0.024, 0.042, 0.006, { y: 0.012 });
  for (const x of [-0.175, 0.175]) {
    kit.box(guide, "steel", 0.034, 0.17, 0.04, { x, y: -0.075 });
    kit.bolt(guide, x, 0.072, 0.024, 0.009, "z");
  }
}

function buildRollers(kit: ModelKit, root: T.Group) {
  const rollers = kit.group(root, "end-rollers");
  for (const x of [CONVEYOR_DIMENSIONS.left, CONVEYOR_DIMENSIONS.right]) {
    const roller = kit.group(rollers, "end-roller", x, -0.109, 0);
    kit.cylinder(roller, "rubber", 0.106, 0.106, 0.62, {
      axis: "z",
      segments: 36,
    });
    kit.cylinder(roller, "steelDark", 0.092, 0.092, 0.474, {
      axis: "z",
      segments: 32,
    });
    for (const side of [-1, 1]) {
      kit.cylinder(roller, "graphite", 0.097, 0.097, 0.06, { axis: "z", z: side * 0.333 });
      kit.cylinder(roller, "steel", 0.083, 0.083, 0.018, {
        axis: "z",
        z: side * 0.363,
        segments: 32,
      });
      kit.torus(roller, "chrome", 0.073, 0.008, {
        z: side * 0.375,
        radialSegments: 10,
        tubularSegments: 32,
      });
      kit.cylinder(roller, "chrome", 0.056, 0.06, 0.026, {
        axis: "z",
        z: side * 0.382,
        segments: 28,
      });
      kit.cylinder(roller, "graphite", 0.027, 0.027, 0.032, {
        axis: "z",
        z: side * 0.396,
        segments: 20,
      });
      kit.bolt(roller, 0, 0, side * 0.415, 0.013, "z", "chrome");
      for (let index = 0; index < 6; index++) {
        const angle = (index / 6) * Math.PI * 2;
        kit.cylinder(roller, "steelDark", 0.007, 0.007, 0.012, {
          x: Math.cos(angle) * 0.046,
          y: Math.sin(angle) * 0.046,
          z: side * 0.394,
          axis: "z",
          segments: 10,
          castShadow: false,
        });
      }
    }
  }
  return (distance: number) => {
    for (const roller of rollers.children) roller.rotation.z = -distance / 0.106;
  };
}

function buildBelt(kit: ModelKit, root: T.Group) {
  const beltGroup = kit.group(root, "conveyor-belt");
  const center = CONVEYOR_DIMENSIONS.center;
  const beltMaterial = kit.material("sorter-belt-dynamic", {
    color: SORTER_PALETTE.belt,
    roughness: 0.43,
    metalness: 0.12,
    clearcoat: 0,
    clearcoatRoughness: 0.72,
    envMapIntensity: 0.3,
    specularIntensity: 0.28,
  });

  const belt = kit.rounded(beltGroup, beltMaterial, 2.3, 0.06, 0.456, 0.025, {
    name: "sorting-belt",
    x: center,
    y: -0.032,
  });
  kit.rounded(beltGroup, "rubber", 2.315, 0.018, 0.46, 0.008, {
    x: center,
    y: -0.072,
  });

  const rows = 28;
  const bars = rows * 2;
  const treadGeometry = new T.BoxGeometry(0.008, 0.0023, 0.166);
  const treads = kit.instanced(beltGroup, treadGeometry, "tread", bars, {
    name: "belt-treads",
    castShadow: false,
  });
  treads.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const dummy = new T.Object3D();
  const left = CONVEYOR_DIMENSIONS.left + 0.055;
  const right = CONVEYOR_DIMENSIONS.right - 0.055;
  const span = right - left;
  const pitch = span / rows;

  const updateTreads = (distance: number) => {
    const travel =
      ((finite(distance, 0) % pitch) + pitch) % pitch;
    let instance = 0;
    for (let row = 0; row < rows; row++) {
      let x = left + (row + 0.5) * pitch + travel;
      if (x > right) x -= span;
      for (const side of [-1, 1]) {
        dummy.position.set(x, 0.001,
          side * 0.086);
        dummy.rotation.set(0, side * 0.38, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        treads.setMatrixAt(instance++, dummy.matrix);
      }
    }
    treads.instanceMatrix.needsUpdate = true;
    treads.computeBoundingSphere();
  };
  updateTreads(0);

  return {
    belt,
    beltMaterial,
    update(distance: number, material: Required<BeltMaterial>) {
      const validColor =
        typeof material.color === "string" && /^#[0-9a-f]{6}$/i.test(material.color)
          ? material.color
          : SORTER_PALETTE.belt;
      beltMaterial.color.set(validColor);
      beltMaterial.roughness = finite(material.roughness, 0.43);
      beltMaterial.metalness = finite(material.metalness, 0.12);
      updateTreads(distance);
    },
  };
}

function buildParcel(kit: ModelKit, root: T.Group) {
  const parcel = kit.group(root, "parcel");
  kit.rounded(parcel, "blue", S.length, S.height, S.width, 0.008, {
    y: S.height / 2,
  });
  kit.rounded(parcel, "blueLight", S.length - 0.008, 0.007, S.width - 0.008, 0.003, {
    y: S.height - 0.003,
    castShadow: false,
  });
  kit.box(parcel, "blueDark", 0.006, 0.004, S.width - 0.012, {
    x: -0.029,
    y: S.height + 0.0005,
    castShadow: false,
  });
  kit.box(parcel, "blueDark", S.length - 0.011, 0.006, 0.006, {
    z: 0.045,
    y: S.height + 0.001,
    castShadow: false,
  });
  kit.rounded(parcel, "blueLight", 0.012, 0.086, 0.082, 0.003, {
    x: -S.length / 2 + 0.001,
    y: S.height / 2,
    castShadow: false,
  });

  const label = kit.group(parcel, "parcel-label", 0.026, S.height + 0.0035, -0.012);
  label.rotation.y = -0.12;
  kit.box(label, "label", 0.056, 0.0018, 0.04, { castShadow: false });
  for (let index = 0; index < 6; index++) {
    kit.box(label, "graphite", index % 2 ? 0.002 : 0.004, 0.0008, 0.024, {
      x: -0.018 + index * 0.007,
      y: 0.0013,
      castShadow: false,
    });
  }
  return parcel;
}

function buildOutputBin(kit: ModelKit, root: T.Group) {
  const bin = kit.group(root, "output-bin", S.pick, 0, S.bin);
  const width = 0.43;
  const depth = 0.37;
  const deck = CONVEYOR_DIMENSIONS.deckTop;

  kit.rounded(bin, "graphite", width, 0.096, depth, 0.026, {
    y: deck + 0.048,
  });
  kit.rounded(bin, "rubber", 0.345, 0.018, 0.285, 0.012, {
    y: -0.011,
    castShadow: false,
  });
  for (const side of [-1, 1]) {
    kit.rounded(bin, "graphiteSoft", 0.028, 0.082, depth, 0.012, {
      x: side * (width / 2 - 0.014),
      y: 0.025,
    });
    kit.rounded(bin, "steelDark", width - 0.066, 0.078, 0.026, 0.011, {
      z: side * (depth / 2 - 0.013),
      y: 0.025,
    });
    kit.rounded(bin, "amber", 0.075, 0.011, 0.03, 0.005, {
      x: side * 0.145,
      y: 0.066,
      z: depth / 2 - 0.013,
      castShadow: false,
    });
    for (const z of [-0.115, 0.115]) {
      kit.bolt(bin, side * (width / 2 - 0.014), 0.055, z, 0.009, "x");
    }
  }
  for (const x of [-0.15, 0.15]) {
    kit.bolt(bin, x, 0.07, depth / 2 - 0.013, 0.009, "z");
  }
}

type SensorBinding = {
  update: (sensorX: number, state: SortingState) => void;
};

function buildSensor(kit: ModelKit, root: T.Group): SensorBinding {
  const sensor = kit.group(root, "inspection-sensor");
  const statusMaterial = kit.material("sensor-status", {
    color: SORTER_PALETTE.cyan,
    roughness: 0.22,
    metalness: 0.08,
    emissive: SORTER_PALETTE.cyan,
    emissiveIntensity: 1.3,
  });
  const beamMaterial = kit.basicMaterial("sensor-beam-material", {
    color: SORTER_PALETTE.cyan,
    transparent: true,
    opacity: 0.56,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });

  kit.rounded(sensor, "graphite", 0.094, 0.15, 0.078, 0.024, {
    y: 0.145,
    z: 0.303,
  });
  kit.rounded(sensor, "graphiteSoft", 0.071, 0.112, 0.012, 0.014, {
    y: 0.148,
    z: 0.346,
  });
  kit.rounded(sensor, "rubber", 0.055, 0.016, 0.01, 0.005, {
    y: 0.119,
    z: 0.353,
  });
  kit.rounded(sensor, "cyan", 0.024, 0.031, 0.009, 0.006, {
    x: -0.018,
    y: 0.169,
    z: 0.354,
    castShadow: false,
  });
  kit.rounded(sensor, "green", 0.024, 0.031, 0.009, 0.006, {
    x: 0.018,
    y: 0.169,
    z: 0.354,
    castShadow: false,
  });
  kit.rounded(sensor, statusMaterial, 0.032, 0.008, 0.01, 0.004, {
    y: 0.207,
    z: 0.351,
    castShadow: false,
  });
  kit.cylinder(sensor, "graphite", 0.028, 0.034, 0.036, {
    x: -0.018,
    y: 0.169,
    z: 0.343,
    axis: "z",
    segments: 20,
  });
  kit.cylinder(sensor, "graphite", 0.028, 0.034, 0.036, {
    x: 0.018,
    y: 0.169,
    z: 0.343,
    axis: "z",
    segments: 20,
  });

  kit.rounded(sensor, "steel", 0.034, 0.19, 0.044, 0.011, {
    y: -0.04,
    z: 0.292,
  });
  kit.rounded(sensor, "steelDark", 0.024, 0.085, 0.03, 0.008, {
    y: -0.157,
    z: 0.291,
  });
  kit.bolt(sensor, 0, 0.055, 0.318, 0.01, "z");
  kit.bolt(sensor, 0, -0.115, 0.318, 0.009, "z");
  kit.box(sensor, "rubber", 0.018, 0.082, 0.012, {
    y: -0.18,
    z: 0.29,
    castShadow: false,
  });
  kit.ribbedTube(
    sensor,
    "rubber",
    [
      new T.Vector3(0, -0.21, 0.29),
      new T.Vector3(0.004, -0.245, 0.292),
      new T.Vector3(0.03, -0.267, 0.28),
      new T.Vector3(0.065, -0.278, 0.252),
    ],
    0.0085,
    11,
    { name: "sensor-cable" },
  );

  const receiver = kit.group(sensor, "sensor-receiver", 0, 0.088, -0.283);
  kit.rounded(receiver, "graphite", 0.082, 0.11, 0.055, 0.018, { y: 0.005 });
  kit.rounded(receiver, "steelDark", 0.058, 0.074, 0.012, 0.01, {
    y: 0.012,
    z: -0.032,
  });
  kit.rounded(receiver, "cyan", 0.025, 0.025, 0.009, 0.006, {
    y: 0.017,
    z: -0.041,
    castShadow: false,
  });
  kit.rounded(receiver, "steel", 0.03, 0.18, 0.04, 0.01, { y: -0.13 });

  const beam = kit.cylinder(sensor, beamMaterial, 0.0036, 0.0036, 0.576, {
    name: "sensor-beam",
    y: 0.09,
    z: -0.0225,
    axis: "z",
    segments: 16,
    castShadow: false,
    receiveShadow: false,
  });
  const beamCore = kit.cylinder(
    sensor,
    kit.basicMaterial("sensor-beam-core", {
      color: 0xb7fff6,
      transparent: true,
      opacity: 0.86,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
    0.0014,
    0.0014,
    0.576,
    {
      name: "sensor-beam-core",
      y: 0.09,
      z: -0.0225,
      axis: "z",
      segments: 12,
      castShadow: false,
      receiveShadow: false,
    },
  );

  return {
    update(sensorX, state) {
      sensor.position.x = finite(sensorX, 0.25);
      const blocked = !!state.blocked;
      beam.visible = !blocked;
      beamCore.visible = !blocked;
      statusMaterial.emissive.setHex(blocked ? 0xff5526 : SORTER_PALETTE.cyan);
      statusMaterial.color.setHex(blocked ? 0xff5526 : SORTER_PALETTE.cyan);
      statusMaterial.emissiveIntensity = blocked ? 1.7 : 1.3;
    },
  };
}

export function buildConveyor(kit: ModelKit, scene: T.Scene) {
  const root = kit.group(scene, "industrial-conveyor");
  const floor = kit.mesh(
    scene,
    new T.CircleGeometry(8, 64),
    "floor",
    {
      name: "studio-floor",
      y: CONVEYOR_DIMENSIONS.floorY,
      rx: -Math.PI / 2,
      castShadow: false,
      receiveShadow: true,
    },
  );
  floor.userData.noShadow = true;
  // Contact falloff remains visible under the chassis with low-resolution shadows.
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.filter = "blur(21px)";
  ctx.fillRect(51, 74, 410, 108);
  const shadow = new T.CanvasTexture(canvas);
  const shade = kit.basicMaterial("contact", {
    map: shadow, color: 0x000000, transparent: true, opacity: 0.85, depthWrite: false,
  });
  shade.addEventListener("dispose", () => shadow.dispose());
  kit.mesh(root, new T.PlaneGeometry(3.5, 2), shade, {
    x: 0.87, y: CONVEYOR_DIMENSIONS.floorY + 0.002, z: -0.04,
    rx: -Math.PI / 2, castShadow: false, receiveShadow: false,
  });

  buildChassis(kit, root);
  const spin = buildRollers(kit, root);
  const belt = buildBelt(kit, root);
  const parcel = buildParcel(kit, root);
  buildOutputBin(kit, root);
  const sensor = buildSensor(kit, root);

  return {
    draw(
      state: SortingState,
      sensorX: number,
      distance: number,
      material: Required<BeltMaterial>,
    ) {
      const safeX = finite(state.x, 0);
      const safeBottom = finite(state.bottom, 0);
      const safeZ = finite(state.parcelZ, 0);
      spin(finite(distance, 0));
      belt.update(distance, material);
      parcel.position.set(safeX, safeBottom, safeZ);
      parcel.visible = state.visible !== false;
      sensor.update(sensorX, state);
    },
  };
}
