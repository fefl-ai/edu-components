export * from "./kernels.ts";
export * from "./contracts.ts";
export * from "./tokens.ts";
export { TechStructurePanel, registerTechStructure } from "./structure-panel.ts";
export { TechWorkflowPanel, registerTechWorkflow } from "./workflow-panel.ts";

import { registerTechStructure } from "./structure-panel.ts";
import { registerTechWorkflow } from "./workflow-panel.ts";

export function registerTech() {
  registerTechStructure();
  registerTechWorkflow();
}
