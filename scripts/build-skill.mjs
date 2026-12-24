// 将稳定的指南与发现脚本打包，组件目录由宿主已安装的包提供。
import { execFileSync } from "node:child_process";
import { mkdirSync, existsSync, copyFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const skillDir = resolve(".agents/skills/edukit");
const archivePaths = ["SKILL.md", "scripts"]
  .map((entry) => `'${resolve(skillDir, entry).replaceAll("\\", "/").replaceAll("'", "''")}'`)
  .join(", ");

const zipOut = [resolve("release/skills/edukit.zip"), resolve("dist/skills/edukit.zip")];
for (const out of zipOut) {
  mkdirSync(resolve(out, ".."), { recursive: true });
  if (existsSync(out)) rmSync(out);
  if (process.platform === "win32") {
    execFileSync(
      "powershell",
      [
        "-NoProfile",
        "-Command",
        `Compress-Archive -Path ${archivePaths} -DestinationPath '${out.replaceAll("\\", "/")}'`,
      ],
      { stdio: "inherit" },
    );
  } else {
    execFileSync("zip", ["-rq", out, "SKILL.md", "scripts"], {
      cwd: skillDir,
      stdio: "inherit",
    });
  }
}

const readme = resolve("release/skills/README.md");
if (existsSync("docs/skill-marketplace.md")) copyFileSync("docs/skill-marketplace.md", readme);

console.log("edukit skill ready: guide and catalog reader -> release/skills & dist/skills");
