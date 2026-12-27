export * from "./kernels.ts";
export * from "./contracts.ts";
export * from "./tokens.ts";
export { TechStructurePanel, registerTechStructure } from "./structure-panel.ts";
export { TechWorkflowPanel, registerTechWorkflow } from "./workflow-panel.ts";
export { TechSystemPanel, registerTechSystem } from "./system-panel.ts";
export { TechControlPanel, registerTechControl } from "./control-panel.ts";
export { TechGearsPanel, registerTechGears } from "./gears-panel.ts";
export { TechCrankPanel, registerTechCrank } from "./crank-panel.ts";

import { registerTechStructure } from "./structure-panel.ts";
import { registerTechWorkflow } from "./workflow-panel.ts";
import { registerTechSystem } from "./system-panel.ts";
import { registerTechControl } from "./control-panel.ts";
import { registerTechGears } from "./gears-panel.ts";
import { registerTechCrank } from "./crank-panel.ts";

export function registerTech() {
  registerTechGears();
  registerTechCrank();
  registerTechStructure();
  registerTechWorkflow();
  registerTechSystem();
  registerTechControl();
}
