import { build } from "vite";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

function parseArgs(argv) {
  const opts = {
    html: "examples/offline-starter.html",
    entry: "examples/offline-starter.ts",
    out: "dist/demos/offline-starter.html",
    name: "EduOfflineStarter",
    allowThree: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--html") opts.html = argv[++i];
    else if (arg === "--entry") opts.entry = argv[++i];
    else if (arg === "--out") opts.out = argv[++i];
    else if (arg === "--name") opts.name = argv[++i];
    else if (arg === "--allow-three") opts.allowThree = true;
    else throw Error(`未知参数: ${arg}`);
  }
  return opts;
}

const opts = parseArgs(process.argv.slice(2));

const result = await build({
  build: {
    write: false,
    lib: {
      entry: opts.entry,
      name: opts.name,
      formats: ["iife"],
    },
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});

const html = await readFile(opts.html, "utf8");
const { output } = Array.isArray(result) ? result[0] : result;
const escapedEntry = opts.entry
  .replace(/^\.?\//, "")
  .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const scriptRe = new RegExp(
  `<script\\b[^>]*src=["']?/?${escapedEntry}["']?[^>]*><\\/script>`,
);
if (!scriptRe.test(html)) {
  throw Error(`HTML 中未找到入口脚本引用: ${opts.entry}`);
}

const code = output[0].code;
if (!opts.allowThree && /WebGLRenderer/.test(code)) {
  throw Error("检测到 Three.js 特征，2D 离线模板禁止引入 Three.js（如需 3D 请加 --allow-three）");
}

const bundled = html.replace(
  scriptRe,
  () => "<script>" + code.replaceAll("</script", "<\\/script") + "</script>",
);
if (/<script\b[^>]*\bsrc=/.test(bundled)) {
  throw Error("离线单文件仍存在外链 <script src=...>");
}

await mkdir(dirname(opts.out), { recursive: true });
await writeFile(opts.out, bundled);
const { size } = await stat(opts.out);
console.log(`Offline HTML ready: ${opts.out} (${(size / 1024).toFixed(1)} KB)`);
