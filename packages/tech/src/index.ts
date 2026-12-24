export * from "./kernels.ts";
export * from "./contracts.ts";
export * from "./tokens.ts";
export { TechStructurePanel, registerTechStructure } from "./structure-panel.ts";
export { TechWorkflowPanel, registerTechWorkflow } from "./workflow-panel.ts";
export { TechSystemPanel, registerTechSystem } from "./system-panel.ts";
export { TechControlPanel, registerTechControl } from "./control-panel.ts";

import { registerTechStructure } from "./structure-panel.ts";
import { registerTechWorkflow } from "./workflow-panel.ts";
import { registerTechSystem } from "./system-panel.ts";
import { registerTechControl } from "./control-panel.ts";

export function registerTech() {
  registerTechStructure();
  registerTechWorkflow();
  registerTechSystem();
  registerTechControl();
}
