export * from "./kernels.ts";
export * from "./contracts.ts";
export * from "./tokens.ts";
export { PhysicsKinematicsPanel, registerPhysicsKinematics } from "./kinematics-panel.ts";
export { PhysicsCircuitPanel, registerPhysicsCircuit } from "./circuit-panel.ts";
export { PhysicsOpticsPanel, registerPhysicsOptics } from "./optics-panel.ts";
export { PhysicsLeverPanel, registerPhysicsLever } from "./lever-panel.ts";

import { registerPhysicsKinematics } from "./kinematics-panel.ts";
import { registerPhysicsCircuit } from "./circuit-panel.ts";
import { registerPhysicsOptics } from "./optics-panel.ts";
import { registerPhysicsLever } from "./lever-panel.ts";

export function registerPhysics() {
  registerPhysicsKinematics();
  registerPhysicsCircuit();
  registerPhysicsOptics();
  registerPhysicsLever();
}
