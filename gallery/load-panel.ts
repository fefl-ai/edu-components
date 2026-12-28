import type { Entry } from "./catalog.ts";
// Use the same subpath and registration function as the integration snippet.
// Importing an entire subject here would register unrelated panels and load their UI.
const panels = import.meta.glob<Record<string, () => void>>(
  "../packages/{math,physics,tech,science,geography}/src/*-panel.ts",
);
const exportsByPackage = import.meta.glob<Record<string, string>>(
  "../packages/{math,physics,tech,science,geography}/package.json",
  { eager: true, import: "exports" },
);
export async function loadPanel(it: Entry) {
  if (customElements.get(it.tag)) return;
  if (it.subject === "it") {
    if (it.name === "signal")
      return (await import("../packages/it/src/signal-panel")).registerSignal();
    if (it.name === "sorter")
      return (await import("../packages/it/src/sorter")).register3D();
    return (await import("../packages/it/src/index")).register2D();
  }
  if (it.subject === "chemistry") {
    return (
      await import("../packages/chemistry/src/index")
    ).registerChemistry();
  }
  const base = `../packages/${it.subject}/`;
  const file = exportsByPackage[base + "package.json"]?.["." + it.path];
  const load = file && panels[base + file.slice(2)];
  const { register } = it;
  if (!load) throw new Error(`没有找到实验台 ${it.tag}`);
  const panel = await load();
  if (typeof panel[register] !== "function")
    throw new Error(`${it.tag} 缺少注册函数 ${register}`);
  panel[register]();
}
