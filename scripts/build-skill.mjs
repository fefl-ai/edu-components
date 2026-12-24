// 生成并校验统一 Skill 包：node scripts/build-skill.mjs
// 1) 从 .agents/skills/edu-<学科>/SKILL.md 生成 edukit/references/<学科>.md（去 frontmatter）
// 2) 校验已发布标签全覆盖，并阻止仅工作区可用的标签进入发布物
// 3) 打包 release/skills/edukit.zip（并同步 dist/skills/edukit.zip 与说明）
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const SUBJECTS = ["it", "math", "physics", "tech", "chemistry", "science", "geography"];
const skillDir = resolve(".agents/skills/edukit");
const refDir = resolve(skillDir, "references");
mkdirSync(refDir, { recursive: true });

const stripFrontmatter = (s) => s.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n+/, "");

const localTags = new Set();
for (const subject of SUBJECTS) {
  const src = readFileSync(resolve(".agents/skills", `edu-${subject}`, "SKILL.md"), "utf8");
  const published = src.replace(/<!-- workspace-only (edu-[\w-]+) -->[\s\S]*?<!-- end-workspace-only -->\r?\n?/g,
    (_, tag) => { localTags.add(tag); return ""; });
  if (published.includes("workspace-only")) throw Error(`${subject} 工作区文档标记未闭合`);
  writeFileSync(resolve(refDir, `${subject}.md`), stripFrontmatter(published), "utf8");
}

const tagsOf = (subject) => {
  const m = JSON.parse(readFileSync(resolve("packages", subject, "manifest.json"), "utf8"));
  return Array.isArray(m) ? m.map((x) => x.kind) : m.components.map((c) => c.tag);
};

const skill = readFileSync(resolve(skillDir, "SKILL.md"), "utf8");
const refs = SUBJECTS.map((s) => readFileSync(resolve(refDir, `${s}.md`), "utf8")).join("\n");
const manifestTags = SUBJECTS.flatMap(tagsOf);
for (const tag of localTags) {
  if (!manifestTags.includes(tag) || skill.includes(tag) || refs.includes(tag))
    throw Error(`检查本地标签的清单和发布边界：${tag}`);
}
const allTags = manifestTags.filter(t => !localTags.has(t));
const missingInSkill = allTags.filter((t) => !skill.includes(t));
const missingInRefs = allTags.filter((t) => !refs.includes(t));
if (missingInSkill.length) throw new Error(`edukit/SKILL.md 缺少标签：${missingInSkill.join(", ")}`);
if (missingInRefs.length) throw new Error(`references 缺少标签：${missingInRefs.join(", ")}`);

const zipOut = [resolve("release/skills/edukit.zip"), resolve("dist/skills/edukit.zip")];
for (const out of zipOut) {
  mkdirSync(resolve(out, ".."), { recursive: true });
  if (existsSync(out)) rmSync(out);
  execFileSync(
    "powershell",
    [
      "-NoProfile",
      "-Command",
      `Compress-Archive -Path '${resolve(skillDir, "*").replaceAll("\\", "/")}' -DestinationPath '${out.replaceAll("\\", "/")}'`,
    ],
    { stdio: "inherit" },
  );
}

const readme = resolve("release/skills/README.md");
if (existsSync("docs/skill-marketplace.md")) copyFileSync("docs/skill-marketplace.md", readme);

console.log(`edukit skill ready: ${SUBJECTS.length} references, ${allTags.length} tags, zips -> release/skills & dist/skills`);
