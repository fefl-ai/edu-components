import type { Entry } from "./catalog.ts";
// 从包的 exports 解析单件入口，保留信息科技早期没有 -panel 后缀的模块。
const panels = import.meta.glob<Record<string, () => void>>([
  "../packages/{it,math,physics,tech,science,geography}/src/*-panel.ts",
  "../packages/it/src/{controls,linked-analysis,record-table,scatter,sorter,waveform}.ts",
]);
const exportsByPackage = import.meta.glob<Record<string, string>>(
  "../packages/{it,math,physics,tech,science,geography}/package.json",
  { eager: true, import: "exports" },
);
export async function loadPanel(it: Entry) {
  if (customElements.get(it.tag)) return;
  if (it.subject === "chemistry") {
    return (
      await import("../packages/chemistry/src/index")
    ).registerChemistry();
  }
  const base = `../packages/${it.subject}/`;
  const { path, register } = it.preview ?? it;
  const file = exportsByPackage[base + "package.json"]?.["." + path];
  const load = file && panels[base + file.slice(2)];
  if (!load) throw new Error(`没有找到实验台 ${it.tag}`);
  const panel = await load();
  if (typeof panel[register] !== "function")
    throw new Error(`${it.tag} 缺少注册函数 ${register}`);
  panel[register]();
}
