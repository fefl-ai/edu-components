export * from "./kernels.ts";
export * from "./contracts.ts";
export * from "./tokens.ts";
export { MathSamplingPanel, registerMathSampling } from "./sampling-panel.ts";
export { MathSimpsonPanel, registerMathSimpson } from "./simpson-panel.ts";
export { MathFunctionPanel, registerMathFunction } from "./function-panel.ts";
export { MathFractionPanel, registerMathFraction } from "./fraction-panel.ts";
export { MathTransformPanel, registerMathTransform } from "./transform-panel.ts";
export { MathBlocksPanel, registerMathBlocks } from "./blocks-panel.ts";

import { registerMathSampling } from "./sampling-panel.ts";
import { registerMathSimpson } from "./simpson-panel.ts";
import { registerMathFunction } from "./function-panel.ts";
import { registerMathFraction } from "./fraction-panel.ts";
import { registerMathTransform } from "./transform-panel.ts";
import { registerMathBlocks } from "./blocks-panel.ts";

import { registerMathCylinder } from "./cylinder-panel.ts";
export { MathCylinderPanel, registerMathCylinder } from "./cylinder-panel.ts";

import { registerMathCone } from "./cone-panel.ts";
export { MathConePanel, registerMathCone } from "./cone-panel.ts";

import { registerMathSection } from "./section-panel.ts";
export { MathSectionPanel, registerMathSection } from "./section-panel.ts";

export function registerMath() {
  registerMathSection();
  registerMathCone();
  registerMathCylinder();
  registerMathSampling();
  registerMathSimpson();
  registerMathFunction();
  registerMathFraction();
  registerMathTransform();
  registerMathBlocks();
}
