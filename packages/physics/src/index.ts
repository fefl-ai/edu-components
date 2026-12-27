export * from "./kernels.ts";
export * from "./contracts.ts";
export * from "./tokens.ts";
export { PhysicsKinematicsPanel, registerPhysicsKinematics } from "./kinematics-panel.ts";
export { PhysicsCircuitPanel, registerPhysicsCircuit } from "./circuit-panel.ts";
export { PhysicsOpticsPanel, registerPhysicsOptics } from "./optics-panel.ts";
export { PhysicsLeverPanel, registerPhysicsLever } from "./lever-panel.ts";
export { PhysicsBuoyancyPanel, registerPhysicsBuoyancy } from "./buoyancy-panel.ts";
export { PhysicsWavePanel, registerPhysicsWave } from "./wave-panel.ts";
export { PhysicsForcesPanel, registerPhysicsForces } from "./forces-panel.ts";
export { PhysicsPendulumPanel, registerPhysicsPendulum } from "./pendulum-panel.ts";
export { PhysicsFieldPanel, registerPhysicsField } from "./field-panel.ts";

import { registerPhysicsKinematics } from "./kinematics-panel.ts";
import { registerPhysicsCircuit } from "./circuit-panel.ts";
import { registerPhysicsOptics } from "./optics-panel.ts";
import { registerPhysicsLever } from "./lever-panel.ts";
import { registerPhysicsBuoyancy } from "./buoyancy-panel.ts";
import { registerPhysicsWave } from "./wave-panel.ts";
import { registerPhysicsForces } from "./forces-panel.ts";
import { registerPhysicsPendulum } from "./pendulum-panel.ts";
import { registerPhysicsField } from "./field-panel.ts";

export function registerPhysics() {
  registerPhysicsKinematics();
  registerPhysicsCircuit();
  registerPhysicsOptics();
  registerPhysicsLever();
  registerPhysicsBuoyancy();
  registerPhysicsWave();
  registerPhysicsForces();
  registerPhysicsPendulum();
  registerPhysicsField();
}
