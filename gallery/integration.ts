import { has3D, type Entry } from "./catalog.ts";
import itExamples from "../packages/it/examples.json" with { type: "json" };
import mathExamples from "../packages/math/examples.json" with { type: "json" };
import techExamples from "../packages/tech/examples.json" with { type: "json" };
import physicsExamples from "../packages/physics/examples.json" with { type: "json" };
import scienceExamples from "../packages/science/examples.json" with { type: "json" };
import geographyExamples from "../packages/geography/examples.json" with { type: "json" };
import {
  DEFAULT_LINKED_RECORDS,
  DEFAULT_CLUSTER_POINTS,
  DEFAULT_CLUSTER_CENTERS,
  DEFAULT_BASKET_RECORDS,
  DEFAULT_KNN_SAMPLES,
  DEFAULT_KNN_QUERY,
  DEFAULT_CLEAN_RECORDS,
  DEFAULT_STREAM_EVENTS,
  DEFAULT_PATH_NODES,
  DEFAULT_PATH_EDGES,
  DEFAULT_SORT_ARRAY,
} from "../packages/it/src/kernels.ts";

const examples: Record<string, { data: object }> = {
  ...itExamples,
  ...mathExamples,
  ...techExamples,
  ...physicsExamples,
  ...scienceExamples,
  ...geographyExamples,
};

// 展示站特有的课堂数据。其余条目直接使用各包的最小示例。
const classroomData: Partial<Record<string, object>> = {
  sorter: {},
  waveform: {
    samples: Array.from({ length: 32 }, (_, j) =>
      Number(Math.sin((j * Math.PI) / 8).toFixed(5)),
    ),
    rate: 32,
  },
  "linked-analysis": { records: DEFAULT_LINKED_RECORDS },
  clustering: {
    points: DEFAULT_CLUSTER_POINTS,
    centers: DEFAULT_CLUSTER_CENTERS,
  },
  association: { records: DEFAULT_BASKET_RECORDS },
  knn: { samples: DEFAULT_KNN_SAMPLES, query: DEFAULT_KNN_QUERY, k: 3 },
  cleaning: { records: DEFAULT_CLEAN_RECORDS },
  "stream-sampling": {
    events: DEFAULT_STREAM_EVENTS,
    rate: 3,
    capacity: 1,
    policy: "uniform",
  },
  pathfinding: {
    nodes: DEFAULT_PATH_NODES,
    edges: DEFAULT_PATH_EDGES,
    startId: "A",
    goalId: "C",
  },
  "sort-search": { algo: "bubble", array: DEFAULT_SORT_ARRAY, target: 7 },
  "math-sampling": {
    populationMean: 60,
    biasStrength: 15,
    sampleSize: 120,
    seed: 42,
    policy: "uniform",
  },
  "math-simpson": {
    groups: [
      { label: "轻症组", aSuccess: 8, aTotal: 10, bSuccess: 75, bTotal: 100 },
      { label: "重症组", aSuccess: 40, aTotal: 100, bSuccess: 3, bTotal: 10 },
    ],
  },
  "math-function": {
    kind: "quadratic",
    a: 1,
    b: -2,
    c: 1,
    x0: 1,
    xMin: -5,
    xMax: 5,
  },
  "tech-structure": {
    frameType: "quad",
    lateralForce: 40,
    baseWidth: 40,
    cgHeight: 40,
    tiltDeg: 30,
  },
  "tech-workflow": {
    tasks: [
      { id: "T1", label: "备料", duration: 4, deps: [] },
      { id: "T2", label: "加工底座", duration: 10, deps: ["T1"] },
      { id: "T3", label: "加工支架", duration: 3, deps: ["T1"] },
      { id: "T4", label: "总装调试", duration: 5, deps: ["T2", "T3"] },
    ],
  },
};

export function integrationFor(it: Entry) {
  const chemistry = it.subject === "chemistry";
  const data = chemistry
    ? {}
    : (classroomData[it.name] ?? examples[it.tag]?.data);
  if (!data)
    throw new Error(`${it.tag} 缺少接入配置或示例数据`);
  const {path, register} = it;
  const hasModel3D = has3D(it);
  const pkg = `@cleverfengliang/${it.subject}`;
  const input = {
    version: 1,
    id: it.name,
    kind: it.tag,
    config:
      it.name === "parameter"
        ? { min: 0, max: 2, step: 0.1, label: "增益" }
        : { mode: it.name === "playback" ? "demo" : "interactive" },
    data: structuredClone(data),
  };
  const availability = it.candidate
    ? "工作区示例，接入前核对所用包版本的导出路径。"
    : "";
  const esmCode = `${availability ? "// " + availability + "\n" : ""}${hasModel3D ? "// 需要 three 0.180.0 和 WebGL2\n" : ""}import { ${register} } from '${pkg}${path}'
${register}()
const component = document.createElement('${it.tag}')
component.input = ${JSON.stringify(input, null, 2)}
document.body.append(component)`;
  const npmCode = availability
    ? "# 当前为工作区候选，npm 已发布版本暂不包含此组件。\n# 使用本地打包产物接入，详见仓库 README。"
    : hasModel3D
      ? `# 安装组件包与 3D 运行时依赖\nnpm install ${pkg} three@0.180.0\n\n# 或使用 pnpm\npnpm add ${pkg} three@0.180.0`
      : `# 安装零 Three.js 依赖的 2D 组件包\nnpm install ${pkg}\n\n# 或使用 pnpm\npnpm add ${pkg}`;
  const lookup = chemistry
    ? "在数组中按 kind 找到对应实验，按 controls 校验参数范围和步长。"
    : "在 components 中按 tag 找到对应组件，按 schema 校验输入。";
  const ai = `请使用 <${it.tag}>（${it.title}）制作可交互教学页面。
${it.candidate ? `该组件是工作区候选，请使用当前源码或本地打包产物。源码清单位于 packages/${it.subject}/manifest.json。\n` : ""}先核对宿主中安装的包版本和导出路径。读取 ${pkg}/manifest.json，${lookup}
若找不到标签或注册入口，请先核对包版本。设置 input 前监听组件的 edu:error 事件，依据 detail.payload 和 [data-edu-error] 提示修正输入。
以下示例中的 id 在同一宿主内须唯一。

${esmCode}`;
  return {
    pkg,
    path,
    register,
    input,
    snippets: { esm: esmCode, npm: npmCode, ai },
  };
}
