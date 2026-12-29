import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { normalizePath } from "vite";
import { entries, has3D } from "../gallery/catalog.ts";
import { checkBundle } from "./architecture.mjs";

// 只遍历静态依赖。动态导入仍由组件控制，包括需要时才创建的 3D 舞台。
function staticFiles(bundle, ...roots) {
  const files = new Set();
  function visit(chunk) {
    if (files.has(chunk.fileName)) return;
    files.add(chunk.fileName);
    for (const file of chunk.imports) visit(bundle[file]);
  }
  roots.forEach(visit);
  return files;
}

function routesFor(bundle, entry) {
  // 部分面板与内核共用分块，没有 facadeModuleId。只索引入口实际动态导入的模块。
  const modules = new Map();
  for (const file of entry.dynamicImports) {
    const chunk = bundle[file];
    for (const id of chunk.moduleIds) modules.set(id, chunk);
    if (chunk.facadeModuleId) modules.set(chunk.facadeModuleId, chunk);
  }
  function get(path) {
    const chunk = modules.get(normalizePath(resolve(path)));
    if (!chunk) throw Error("缺少独立入口 " + path);
    return chunk;
  }
  const initial = staticFiles(bundle, entry);
  const home = staticFiles(bundle, entry, get("museum-3d.ts"));
  const routes = new Map([["gallery", home]]);
  const lesson = get("lesson.ts");
  const packages = new Map();
  for (const it of entries) {
    const dir = "packages/" + it.subject;
    if (!packages.has(dir))
      packages.set(
        dir,
        JSON.parse(readFileSync(dir + "/package.json", "utf8")).exports,
      );
    const path = packages.get(dir)["." + (it.preview ?? it).path];
    const files = staticFiles(bundle, lesson, get(resolve(dir, path)));
    if (!has3D(it)) {
      for (const file of files)
        if (
          bundle[file].moduleIds.some((id) =>
            id.includes("/node_modules/three/"),
          )
        )
          throw Error(it.name + " 的 2D 入口引入了 Three.js");
    }
    routes.set(it.name, files);
  }
  return { initial, home, routes };
}

// 按路由复用文件名表。页面只为当前 hash 建立 modulepreload，未知 hash 交由主入口处理。
function inlinePreload({ initial, routes }) {
  const ids = new Map();
  const hints = [];
  for (const [route, files] of routes) {
    const indices = [];
    for (const file of files) {
      if (initial.has(file)) continue;
      if (!ids.has(file)) ids.set(file, ids.size);
      indices.push(ids.get(file));
    }
    hints.push([route, indices]);
  }
  return `{
  const files = ${JSON.stringify([...ids.keys()])};
  const routes = new Map(${JSON.stringify(hints)});
  for (const id of routes.get(location.hash.slice(1) || "gallery") || []) {
    const link = document.createElement("link");
    link.rel = "modulepreload";
    link.crossOrigin = "anonymous";
    link.href = "./" + files[id];
    document.head.append(link);
  }
}`;
}

export function sitePreload() {
  let graph;
  return {
    name: "site-preload",
    transformIndexHtml: {
      order: "post",
      handler(_html, { bundle, chunk }) {
        graph = routesFor(bundle, chunk);
        return [
          { tag: "script", injectTo: "head", children: inlinePreload(graph) },
        ];
      },
    },
    // 此时 Vite 已写入动态导入的依赖表，HTML 转换阶段统计会漏掉这部分字节。
    writeBundle(_options, bundle) {
      const { initial, home } = graph;
      const bytes = (files) =>
        [...files].reduce(
          (sum, file) => sum + Buffer.byteLength(bundle[file].code),
          0,
        );
      const entryBytes = bytes(initial);
      const homeBytes = bytes(home);
      console.log("首页静态 JS 文件", home.size);
      console.log("静态入口 / 含展厅静态依赖 (B)", entryBytes, homeBytes);
      checkBundle(entryBytes, homeBytes, home.size);
      for (const file of home)
        for (const id of bundle[file].moduleIds) {
          if (/\/packages\/[^/]+\/src\/[^/]+-panel\.ts$/.test(id))
            throw Error("首页不应加载面板 " + id);
        }
    },
  };
}
