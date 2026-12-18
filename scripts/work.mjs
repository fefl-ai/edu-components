import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
const git = (...args) =>
  execFileSync("git", args, { encoding: "utf8" }).trimEnd();
const read = (p) => readFileSync(p, "utf8");
const report = "docs/verification.md";
const inventory = () =>
  git("ls-files", "-z", "--cached", "--others", "--exclude-standard")
    .split("\0")
    .filter((p) => p && existsSync(p) && !p.endsWith(".md"))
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
const files = inventory();
const hash = fingerprint();
const queue = [
  ...read("docs/progress.md").matchAll(/^- \[([ ~!x])\] (\w+) (.+)$/gm),
];
const active = queue.filter((m) => m[1] === "~");
if (
  !queue.length ||
  active.length > 1 ||
  new Set(queue.map((m) => m[2])).size !== queue.length
)
  throw Error("请修复空队列、重复编号或多个进行中项");
const next = active[0] ?? queue.find((m) => m[1] === " ");
console.log(
  git("status", "--short", "--branch"),
  git("log", "-2", "--oneline"),
);
console.log(
  "续接",
  next?.[0] ?? "无可执行项",
  queue.filter((m) => m[1] === "!").map((m) => m[0]),
);
if (process.argv[2] === "resume") {
  const last = existsSync(report) ? read(report) : "";
  console.log(
    last.includes(hash) && last.includes("结果：通过")
      ? "代码与最近通过记录一致"
      : "没有匹配的通过记录，请检查变更或重新验证",
  );
  console.log("详见 docs/progress.md 和 docs/verification.md");
} else if (process.argv[2] === "verify") {
  const targets = process.argv
    .slice(3)
    .filter((f) => f !== "--")
    .map((f) => f.replaceAll("\\", "/").replace(/^\.\//, ""));
  if (
    !targets.length ||
    targets.some((f) => !files.includes(f) || !/[.][cm]?[jt]sx?$/.test(f))
  )
    throw Error("请显式列出本次实际改动的代码文件");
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
} else throw Error("使用 pnpm resume 或 pnpm verify");
