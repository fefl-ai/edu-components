import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { renderProgressHtml } from "./progress-page.mjs";

const git = (...args) =>
  execFileSync("git", args, { encoding: "utf8" }).trimEnd();
const read = (p) => readFileSync(p, "utf8");
const report = "docs/verification.md";
const progressPage = "docs/progress.html";

const inventory = () =>
  git("ls-files", "-z", "--cached", "--others", "--exclude-standard")
    .split("\0")
    .filter(
      (p) =>
        p &&
        existsSync(p) &&
        !p.endsWith(".md") &&
        p !== progressPage,
    )
    .sort();

const fingerprint = () => {
  const h = createHash("sha256");
  for (const f of inventory())
    h.update(f + "\0")
      .update(
        /\.(ts|js|mjs|yaml|json|html|css)$/.test(f)
          ? read(f).replaceAll("\r\n", "\n")
          : readFileSync(f),
      )
      .update("\0");
  return h.digest("hex");
};

const isCodeFile = (p) =>
  /^(packages|tests|scripts)\//.test(p) ||
  /^(main\.ts|art\.ts|index\.html|preview\.mjs|package\.json|tsconfig\.json|eslint\.config\.js)$/.test(
    p,
  );

const isSyncedDoc = (p) =>
  (/^docs\/.+\.md$/.test(p) && p !== report) ||
  p === "AGENTS.md" ||
  p === "README.md";

function listChangedFiles(stagedOnly) {
  if (stagedOnly) {
    return git("diff", "--cached", "--name-only")
      .split(/\r?\n/)
      .filter(Boolean);
  }
  const raw = git("status", "--porcelain");
  return raw
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      const entry = line.slice(3).trim();
      const arrow = entry.indexOf(" -> ");
      return arrow === -1 ? entry : entry.slice(arrow + 4);
    });
}

function checkDocSyncGate({ stagedOnly = false } = {}) {
  const changed = listChangedFiles(stagedOnly);
  const codeChanged = changed.filter(isCodeFile);
  const docsChanged = changed.filter(isSyncedDoc);

  if (codeChanged.length && !docsChanged.length) {
    throw Error(
      `门禁拦截：检测到代码变更（${codeChanged.join(", ")}），但未同步更新文档（如 docs/progress.md、docs/pilot.md、docs/textbooks/README.md、AGENTS.md）。请同步文档后再执行。`,
    );
  }

  const expectedHtml = renderProgressHtml().replaceAll("\r\n", "\n");
  const actualHtml = existsSync(progressPage)
    ? read(progressPage).replaceAll("\r\n", "\n")
    : "";
  if (expectedHtml !== actualHtml) {
    throw Error(
      "门禁拦截：docs/progress.html 与 docs/progress.md 或 docs/verification.md 不同步，请先运行 pnpm progress 或 pnpm resume。",
    );
  }

  if (
    stagedOnly &&
    (changed.includes("docs/progress.md") || changed.includes(report)) &&
    !changed.includes(progressPage)
  ) {
    throw Error(
      "门禁拦截：暂存了 docs/progress.md 或 docs/verification.md，但未暂存同步后的 docs/progress.html。",
    );
  }
}

function syncProgressPage() {
  writeFileSync(progressPage, renderProgressHtml(), "utf8");
}

const files = inventory();
const hash = fingerprint();
const queue = [
  ...read("docs/progress.md").matchAll(/^- \[([ ~!x])\] ([\w-]+) (.+)$/gm),
];
const active = queue.filter((m) => m[1] === "~");
if (
  !queue.length ||
  active.length > 1 ||
  new Set(queue.map((m) => m[2])).size !== queue.length
)
  throw Error("请修复空队列、重复编号或多个进行中项");
const next = active[0] ?? queue.find((m) => m[1] === " ");

const cmd = process.argv[2];

if (cmd === "resume") {
  syncProgressPage();
  console.log(
    git("status", "--short", "--branch"),
    git("log", "-2", "--oneline"),
  );
  console.log(
    "续接",
    next?.[0] ?? "无可执行项",
    queue.filter((m) => m[1] === "!").map((m) => m[0]),
  );
  const last = existsSync(report) ? read(report) : "";
  console.log(
    last.includes(hash) && last.includes("结果：通过")
      ? "代码与最近通过记录一致"
      : "没有匹配的通过记录，请检查变更或重新验证",
  );
  console.log("已同步进度看板：docs/progress.html");
  console.log("详见 docs/progress.md 和 docs/verification.md");
} else if (cmd === "progress") {
  syncProgressPage();
  console.log("已生成进度看板：docs/progress.html");
} else if (cmd === "gate") {
  const stagedOnly = process.argv.includes("--staged");
  checkDocSyncGate({ stagedOnly });
  console.log(
    stagedOnly
      ? "门禁通过（暂存区）：文档与进度看板均已同步"
      : "门禁通过：文档与进度看板均已同步",
  );
} else if (cmd === "verify") {
  const targets = process.argv
    .slice(3)
    .filter((f) => f !== "--")
    .map((f) => f.replaceAll("\\", "/").replace(/^\.\//, ""));
  if (
    !targets.length ||
    targets.some((f) => !files.includes(f) || !/[.][cm]?[jt]sx?$/.test(f))
  )
    throw Error("请显式列出本次实际改动的代码文件");

  syncProgressPage();
  checkDocSyncGate({ stagedOnly: false });

  const commands = [
    ["exec", "eslint", "--", ...targets],
    ["build"],
    ["test"],
    ["pack:it"],
    ["test:host"],
  ];
  let log = `# 最近本地验证\n\n${new Date().toISOString()} · Node ${process.version} · ${next?.[2] ?? "回归"}\n\n代码及配置 SHA-256（不含 Markdown、忽略项和 Git 元数据）\n\n${hash}\n\n`;
  writeFileSync(report, log + "验证进行中，若中断请重新运行。\n");
  for (const args of commands) {
    const r = spawnSync(process.execPath, [process.env.npm_execpath, ...args], {
      stdio: "inherit",
    });
    log +=
      "- pnpm " +
      args.join(" ") +
      " → " +
      (r.status === 0 ? "成功" : "失败") +
      "\n";
    if (r.status !== 0) {
      process.exitCode = 1;
      break;
    }
  }
  if (hash !== fingerprint()) process.exitCode = 1;
  writeFileSync(
    report,
    log + "\n结果：" + (process.exitCode ? "未通过" : "通过") + "\n",
  );
  syncProgressPage();
} else {
  throw Error("使用 pnpm resume | pnpm verify | pnpm gate | pnpm progress");
}
