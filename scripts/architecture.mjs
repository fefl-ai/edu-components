import { existsSync, readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, posix } from "node:path";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import ts from "typescript";

export function checkBundle(bytes, home = bytes, files = 1) {
  if (files > 9) throw Error("首页静态 JS 文件超过 9 个: " + files);
  if (home > 1150000) throw Error("展厅静态依赖超出 1150000 B: " + home);
  if (bytes > 145000)
    throw Error(`首屏静态 JS ${bytes} B 超过 145000 B，请检查同步依赖`);
}

// 用 TypeScript 解析重导出，避免只校验 package.json 中有这个字符串。
export function checkRegistry(entries, guides, root = ".") {
  const names = new Set(),
    slots = new Set(),
    sources = new Map(),
    packages = new Map();
  for (const it of entries) {
    if (!/^[a-z][a-z0-9-]*$/.test(it.name) || names.has(it.name))
      throw Error("无效或重复组件 " + it.name);
    names.add(it.name);
    for (const key of ["title", "desc", "hint", "bg", "color", "register"]) {
      if (typeof it[key] !== "string" || !it[key].trim())
        throw Error(it.name + " 缺少 " + key);
    }
    if (
      !it.grades?.length ||
      it.grades.some((g) => !["primary", "junior", "senior"].includes(g))
    )
      throw Error("学段错误 " + it.name);
    if (it.museum !== undefined) {
      if (!Number.isInteger(it.museum) || it.museum < 0 || slots.has(it.museum))
        throw Error("展位错误 " + it.name);
      slots.add(it.museum);
    }
    if (
      ![
        "math",
        "physics",
        "science",
        "tech",
        "geography",
        "it",
        "chemistry",
      ].includes(it.subject)
    )
      throw Error("未知学科 " + it.subject);
    const dir = resolve(root, "packages", it.subject);
    if (!packages.has(dir))
      packages.set(
        dir,
        JSON.parse(readFileSync(resolve(dir, "package.json"), "utf8")),
      );
    const pkg = packages.get(dir);
    const file = pkg.exports["." + it.path];
    if (!file || pkg.name !== "@cleverfengliang/" + it.subject)
      throw Error("接入路径不存在 " + it.name);
    if (
      !["it", "chemistry"].includes(it.subject) &&
      !/^\.\/src\/[^/]+-panel\.ts$/.test(file)
    )
      throw Error("面板不在懒加载范围 " + file);
    sources.set(it, resolve(dir, file));
    if (it.preview && it.subject !== "it")
      throw Error("不支持独立预览路径 " + it.name);
    if (it.subject === "it") {
      const preview = it.preview ?? it;
      const panel = pkg.exports["." + preview.path];
      if (!panel || panel === pkg.exports["."])
        throw Error("预览须提供单件入口 " + it.name);
      if (it.preview)
        sources.set({ ...it, ...it.preview }, resolve(dir, panel));
    }
  }
  for (const guide of guides)
    for (const step of guide.steps)
      if (!names.has(step.component))
        throw Error("导览指向未知组件 " + step.component);
  const program = ts.createProgram([...new Set(sources.values())], {
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    noEmit: true,
    allowImportingTsExtensions: true,
  });
  const checker = program.getTypeChecker();
  for (const [it, file] of sources) {
    const source = program.getSourceFile(file);
    const mod = source && checker.getSymbolAtLocation(source);
    const symbol =
      mod &&
      checker.getExportsOfModule(mod).find((x) => x.name === it.register);
    if (
      !symbol ||
      !checker.getTypeOfSymbolAtLocation(symbol, source).getCallSignatures()
        .length
    )
      throw Error(`${it.name} 缺少可调用导出 ${it.register}`);
  }
}

export function checkBoundary(file, source, root = process.cwd()) {
  const budget = [
    [/^main\.ts$/, 450],
    [/^tests\/browser\.mjs$/, 100],
    [/^(gallery|tests\/browser)\//, 800],
    [/^museum(\/|-stage)/, 1100],
    [/^museum-3d\.ts$/, 1500],
  ].find(([pattern]) => pattern.test(file))?.[1];
  if (budget && source.split(/\r?\n/).length > budget)
    throw Error(file + " 超出模块行数预算 " + budget);
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest);
  function visit(node) {
    const dynamic =
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword;
    const spec = dynamic
      ? node.arguments[0]
      : ts.isImportDeclaration(node) || ts.isExportDeclaration(node)
        ? node.moduleSpecifier
        : null;
    if (spec && ts.isStringLiteral(spec)) {
      const dep = spec.text.startsWith(".")
        ? posix.join(posix.dirname(file), spec.text)
        : spec.text;
      if (
        file.startsWith("tests/browser") &&
        spec.text.startsWith(".") &&
        !existsSync(resolve(root, dep))
      )
        throw Error(file + " 测试依赖不存在 " + spec.text);
      const ui = file === "main.ts" || file.startsWith("gallery/");
      const invalid =
        (file.startsWith("packages/") &&
          /^(main(?:\.|$)|gallery\/|museum|examples\/|tests\/|scripts\/)/.test(
            dep,
          )) ||
        (file.startsWith("gallery/") && /^main(\.ts)?$/.test(dep)) ||
        (ui &&
          !dynamic &&
          !node.importClause?.isTypeOnly &&
          /^(three($|\/)|museum|packages\/[^/]+\/src\/(index|.*-panel)(\.ts)?$)/.test(
            dep,
          )) ||
        (file === "gallery/catalog.ts" &&
          !/^(gallery\/registry.json|packages\/chemistry\/src\/kernels.ts)$/.test(
            dep,
          ));
      if (invalid) throw Error(`${file} 禁止依赖 ${spec.text}`);
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
}

export async function checkArchitecture(staged = false) {
  // 暂存检查读取索引快照，工作区内未暂存的修复不能掩盖错误。
  const root = staged
    ? mkdtempSync(resolve(tmpdir(), "edu-index-"))
    : process.cwd();
  try {
    const args = [
      "ls-files",
      "-z",
      "--cached",
      ...(staged ? [] : ["--others", "--exclude-standard"]),
    ];
    const files = execFileSync("git", args, { encoding: "utf8" })
      .split("\0")
      .filter((f) => (staged || existsSync(f)) && /\.(ts|mjs|json)$/.test(f));
    if (staged)
      execFileSync(
        "git",
        [
          "checkout-index",
          "--prefix=" + root.replaceAll("\\", "/") + "/",
          "-z",
          "--stdin",
        ],
        { input: files.join("\0") + "\0" },
      );
    const load = (file) => import(pathToFileURL(resolve(root, file)).href);
    const { entries } = await load("gallery/catalog.ts");
    const { integrationFor } = await load("gallery/integration.ts");
    const { INQUIRY_GUIDES } = await load("inquiry-guides.ts");
    checkRegistry(entries, INQUIRY_GUIDES, root);
    const tags = new Set(entries.map((it) => it.tag));
    for (const subject of [
      "it",
      "physics",
      "math",
      "geography",
      "tech",
      "science",
    ]) {
      const examples = JSON.parse(
        readFileSync(
          resolve(root, "packages", subject, "examples.json"),
          "utf8",
        ),
      );
      for (const tag of Object.keys(examples))
        if (!tags.has(tag)) throw Error("包示例未注册 " + tag);
    }
    for (const it of entries) integrationFor(it);
    for (const file of files)
      if (
        /^(main\.ts|museum.*\.ts|gallery\/.*\.ts|packages\/.*\.ts|tests\/browser.*\.mjs)$/.test(
          file,
        )
      )
        checkBoundary(file, readFileSync(resolve(root, file), "utf8"), root);
    console.log(`架构检查通过 · ${entries.length} 个组件`);
  } finally {
    if (staged) rmSync(root, { recursive: true, force: true });
  }
}
