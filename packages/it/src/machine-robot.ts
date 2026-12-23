import * as T from "three";
import { ModelKit } from "./machine-parts.ts";
import { station as S, type sortingCycle } from "./sorting.ts";

type SortingState = ReturnType<typeof sortingCycle>;

export type ArmSolution = {
  shoulder: number;
  elbowBend: number;
  elbow: { r: number; y: number };
  wrist: { r: number; y: number };
  clamped: boolean;
};

const ARM = {
  x: 1.7,
  z: -0.7,
  shoulderY: 0.5,
  upper: 0.62,
  lower: 0.58,
  wristOffset: 0.38,
} as const;

const finite = (value: number, fallback: number) =>
  Number.isFinite(value) ? value : fallback;

export function solveArm(
  horizontal: number,
  vertical: number,
  upperLength: number,
  lowerLength: number,
): ArmSolution {
  if (
    !Number.isFinite(upperLength) ||
    !Number.isFinite(lowerLength) ||
    upperLength <= 0 ||
    lowerLength <= 0
  ) {
    throw RangeError("机械臂连杆长度必须为正数");
  }
  const upper = upperLength;
  const lower = lowerLength;
  const rawX = finite(horizontal, 0);
  const rawY = finite(vertical, 0);
  const rawDistance = Math.hypot(rawX, rawY);
  const safeX = rawDistance > 1e-9 ? rawX : 1;
  const safeY = rawDistance > 1e-9 ? rawY : 0;
  const safeDistance = Math.hypot(safeX, safeY);
  const minReach = Math.abs(upper - lower) + 0.002;
  const maxReach = upper + lower - 0.002;
  const clamped = safeDistance < minReach - 1e-9 || safeDistance > maxReach + 1e-9;
  const distance = Math.min(maxReach, Math.max(minReach, safeDistance));
  const x = (safeX / safeDistance) * distance;
  const y = (safeY / safeDistance) * distance;
  const phi = Math.atan2(y, x);
  const cosine = Math.min(
    1,
    Math.max(
      -1,
      (distance * distance - upper * upper - lower * lower) /
        (2 * upper * lower),
    ),
  );
  const elbowBend = Math.acos(cosine);
  const shoulder =
    phi +
    Math.atan2(
      lower * Math.sin(elbowBend),
      upper + lower * Math.cos(elbowBend),
    );
  const elbow = {
    r: upper * Math.cos(shoulder),
    y: upper * Math.sin(shoulder),
  };
  const forearmAngle = shoulder - elbowBend;
  const wrist = {
    r: elbow.r + lower * Math.cos(forearmAngle),
    y: elbow.y + lower * Math.sin(forearmAngle),
  };
  return { shoulder, elbowBend, elbow, wrist, clamped };
}

function buildPedestal(kit: ModelKit, cell: T.Group) {
  kit.rounded(cell, "graphite", 0.39, 0.082, 0.39, 0.026, { y: -0.074 });
  kit.rounded(cell, "rubber", 0.43, 0.026, 0.43, 0.018, { y: -0.108 });
  kit.rounded(cell, "graphiteSoft", 0.302, 0.078, 0.302, 0.018, { y: -0.006 });
  kit.rounded(cell, "graphite", 0.266, 0.166, 0.266, 0.03, { y: 0.082 });
  kit.rounded(cell, "steelDark", 0.298, 0.026, 0.298, 0.012, { y: 0.164 });

  for (const side of [-1, 1]) {
    kit.rounded(cell, "graphiteSoft", 0.028, 0.112, 0.18, 0.01, {
      x: side * 0.135,
      y: 0.083,
    });
    kit.rounded(cell, "graphiteSoft", 0.18, 0.112, 0.028, 0.01, {
      z: side * 0.135,
      y: 0.083,
    });
    for (const other of [-1, 1]) {
      kit.bolt(cell, side * 0.112, 0.185, other * 0.112, 0.011, "y");
    }
  }
  kit.rounded(cell, "steelDark", 0.075, 0.052, 0.05, 0.012, {
    x: -0.125,
    y: 0.08,
    z: -0.15,
  });
  kit.ribbedTube(
    cell,
    "rubber",
    [
      new T.Vector3(-0.135, 0.066, -0.165),
      new T.Vector3(-0.175, 0.028, -0.197),
      new T.Vector3(-0.2, -0.03, -0.225),
      new T.Vector3(-0.17, -0.074, -0.26),
      new T.Vector3(-0.08, -0.09, -0.3),
    ],
    0.012,
    14,
    { name: "robot-power-cable" },
  );
}

function buildJointCaps(
  kit: ModelKit,
  parent: T.Object3D,
  radius: number,
  width: number,
  studs: number,
) {
  kit.cylinder(parent, "orange", radius, radius, width, {
    axis: "z",
    segments: 36,
  });
  for (const side of [-1, 1]) {
    kit.cylinder(parent, "orangeLight", radius * 0.84, radius * 0.84, width * 0.13, {
      axis: "z",
      z: side * (width / 2 + 0.008),
      segments: 32,
    });
    kit.cylinder(parent, "orangeDark", radius * 0.59, radius * 0.59, width * 0.16, {
      axis: "z",
      z: side * (width / 2 + 0.017),
      segments: 28,
    });
    kit.cylinder(parent, "graphite", radius * 0.25, radius * 0.25, width * 0.19, {
      axis: "z",
      z: side * (width / 2 + 0.024),
      segments: 20,
    });
    for (let index = 0; index < studs; index++) {
      const angle = (index / studs) * Math.PI * 2 + 0.25;
      kit.cylinder(
        parent,
        "orangeDark",
        radius * 0.065,
        radius * 0.065,
        width * 0.07,
        {
          x: Math.cos(angle) * radius * 0.67,
          y: Math.sin(angle) * radius * 0.67,
          z: side * (width / 2 + 0.034),
          axis: "z",
          segments: 10,
          castShadow: false,
        },
      );
    }
  }
}

function buildArmLinks(kit: ModelKit, arm: T.Group) {
  // Rotating orange turret sits directly on the graphite pedestal.
  kit.cylinder(arm, "graphite", 0.145, 0.152, 0.052, {
    y: -0.294,
    segments: 36,
  });
  // Painted shell gets a glossier clearcoat than the machined joint hubs.
  kit.cylinder(arm, "orangePaint", 0.118, 0.128, 0.108, {
    y: -0.235,
    segments: 36,
  });
  kit.cylinder(arm, "orangeLight", 0.132, 0.132, 0.022, {
    y: -0.173,
    segments: 36,
  });
  kit.cylinder(arm, "orangeDark", 0.084, 0.095, 0.142, {
    y: -0.103,
    segments: 32,
  });
  for (let index = 0; index < 8; index++) {
    const angle = (index / 8) * Math.PI * 2;
    kit.bolt(
      arm,
      Math.cos(angle) * 0.102,
      -0.173,
      Math.sin(angle) * 0.102,
      0.01,
      "y",
    );
  }

  buildJointCaps(kit, arm, 0.105, 0.182, 7);

  const upperLink = kit.group(arm, "upper-link");
  kit.rounded(upperLink, "orangePaint", ARM.upper - 0.055, 0.118, 0.152, 0.042, {
    x: ARM.upper / 2 + 0.006,
  });
  kit.rounded(upperLink, "orangeLight", ARM.upper - 0.19, 0.016, 0.106, 0.008, {
    x: ARM.upper / 2,
    y: 0.061,
    castShadow: false,
  });
  for (const side of [-1, 1]) {
    kit.rounded(upperLink, "orangeDark", ARM.upper * 0.46, 0.048, 0.009, 0.006, {
      x: ARM.upper * 0.5,
      z: side * 0.078,
      castShadow: false,
    });
    kit.bolt(upperLink, 0.19, -0.034, side * 0.084, 0.008, "z");
    kit.bolt(upperLink, 0.43, -0.034, side * 0.084, 0.008, "z");
  }
  kit.ribbedTube(
    upperLink,
    "rubber",
    [
      new T.Vector3(-0.105, 0.082, 0.045),
      new T.Vector3(-0.025, 0.147, 0.06),
      new T.Vector3(0.17, 0.176, 0.066),
      new T.Vector3(0.41, 0.161, 0.068),
      new T.Vector3(0.575, 0.102, 0.058),
    ],
    0.0115,
    17,
    { name: "upper-arm-conduit" },
  );

  const elbowPivot = kit.group(upperLink, "elbow-pivot", ARM.upper, 0, 0);
  buildJointCaps(kit, elbowPivot, 0.095, 0.17, 6);

  const forearm = kit.group(elbowPivot, "forearm-link");
  kit.rounded(forearm, "orangePaint", ARM.lower - 0.065, 0.108, 0.143, 0.038, {
    x: ARM.lower / 2 + 0.006,
  });
  kit.rounded(forearm, "orangeLight", ARM.lower - 0.18, 0.015, 0.098, 0.007, {
    x: ARM.lower / 2 - 0.012,
    y: 0.056,
    castShadow: false,
  });
  for (const side of [-1, 1]) {
    kit.rounded(forearm, "orangeDark", ARM.lower * 0.43, 0.044, 0.009, 0.006, {
      x: ARM.lower * 0.5,
      z: side * 0.073,
      castShadow: false,
    });
    kit.bolt(forearm, 0.2, -0.031, side * 0.079, 0.008, "z");
    kit.bolt(forearm, 0.39, -0.031, side * 0.079, 0.008, "z");
  }
  kit.ribbedTube(
    forearm,
    "rubber",
    [
      new T.Vector3(-0.048, 0.083, 0.044),
      new T.Vector3(0.075, 0.127, 0.058),
      new T.Vector3(0.275, 0.123, 0.062),
      new T.Vector3(0.475, 0.079, 0.05),
      new T.Vector3(ARM.lower - 0.035, 0.026, 0.04),
    ],
    0.0105,
    14,
    { name: "forearm-conduit" },
  );

  const wristPivot = kit.group(forearm, "wrist-pivot", ARM.lower, 0, 0);
  buildJointCaps(kit, wristPivot, 0.076, 0.158, 5);

  const tool = kit.group(wristPivot, "robot-gripper");
  kit.cylinder(tool, "graphite", 0.035, 0.04, 0.086, {
    y: -0.074,
    segments: 28,
  });
  kit.cylinder(tool, "chrome", 0.054, 0.054, 0.03, {
    y: -0.127,
    segments: 28,
  });
  kit.cylinder(tool, "steelDark", 0.043, 0.043, 0.018, {
    y: -0.147,
    segments: 24,
  });
  kit.rounded(tool, "graphite", 0.17, 0.062, 0.19, 0.016, {
    y: -0.181,
  });
  kit.rounded(tool, "steelDark", 0.13, 0.04, 0.024, 0.009, {
    y: -0.183,
    z: 0.102,
  });
  kit.rounded(tool, "steelDark", 0.13, 0.04, 0.024, 0.009, {
    y: -0.183,
    z: -0.102,
  });
  kit.rounded(tool, "orange", 0.074, 0.014, 0.012, 0.005, {
    y: -0.166,
    z: 0.119,
    castShadow: false,
  });
  kit.rounded(tool, "orange", 0.074, 0.014, 0.012, 0.005, {
    y: -0.166,
    z: -0.119,
    castShadow: false,
  });
  for (const x of [-0.058, 0.058]) {
    for (const side of [-1, 1]) {
      kit.bolt(tool, x, -0.181, side * 0.098, 0.008, "z");
    }
  }

  const jaws = [-1, 1].map((side) => {
    const jaw = kit.group(tool, side < 0 ? "gripper-jaw-left" : "gripper-jaw-right");
    kit.rounded(jaw, "graphite", 0.052, 0.036, 0.03, 0.008, {
      y: -0.004,
    });
    kit.rounded(jaw, "steel", 0.069, 0.064, 0.018, 0.007, {
      y: -0.049,
      castShadow: true,
    });
    kit.rounded(jaw, "steelDark", 0.075, 0.058, 0.02, 0.007, {
      y: -0.101,
      castShadow: true,
    });
    kit.rounded(jaw, "rubber", 0.061, 0.064, 0.009, 0.004, {
      y: -0.084,
      z: -side * 0.0135,
      castShadow: false,
    });
    kit.bolt(jaw, 0.012, -0.05, side * 0.009, 0.0065, "z", "chrome");
    kit.bolt(jaw, -0.012, -0.1, side * 0.009, 0.006, "z");
    return { jaw, side };
  });
  return { upperLink, elbowPivot, forearm, wristPivot, tool, jaws };
}

export function buildRobot(kit: ModelKit, scene: T.Scene) {
  const cell = kit.group(scene, "robot-cell", ARM.x, 0, ARM.z);
  buildPedestal(kit, cell);
  const arm = kit.group(cell, "robot-arm", 0, ARM.shoulderY, 0);
  const links = buildArmLinks(kit, arm);

  return {
    draw(state: SortingState) {
      // The pickup axis stays fixed even when a late parcel passes the tool.
      const targetX = S.pick;
      const targetZ = Math.min(0.25, Math.max(-0.82, finite(state.z, 0)));
      const lift = Math.min(0.5, Math.max(0, finite(state.lift, S.clearance)));
      const targetY = lift + ARM.wristOffset;
      const dx = targetX - ARM.x;
      const dz = targetZ - ARM.z;
      const radial = Math.hypot(dx, dz);
      const yaw = Math.atan2(-dz, dx);
      const solution = solveArm(
        radial,
        targetY - ARM.shoulderY,
        ARM.upper,
        ARM.lower,
      );
      const planeAngle = solution.shoulder - solution.elbowBend;
      const gap = Math.min(0.24, Math.max(0.04, finite(state.gap, S.width)));

      arm.rotation.y = yaw;
      links.upperLink.rotation.z = solution.shoulder;
      links.elbowPivot.rotation.z = -solution.elbowBend;
      links.wristPivot.rotation.z = -planeAngle;
      links.tool.rotation.y = -yaw;
      for (const { jaw, side } of links.jaws) {
        jaw.position.set(0, -0.23, side * (gap / 2 + 0.018));
      }
      arm.updateMatrixWorld(true);
    },
  };
}
