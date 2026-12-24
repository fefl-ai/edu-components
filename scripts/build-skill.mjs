// 生成并校验统一 Skill 包：node scripts/build-skill.mjs
// 1) 从 .agents/skills/edu-<学科>/SKILL.md 生成 edukit/references/<学科>.md（去 frontmatter）
// 2) 校验各包 manifest 的全部组件标签都出现在 edukit/SKILL.md
// 3) 打包 release/skills/edukit.zip（并同步 dist/skills/edukit.zip 与说明）
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const SUBJECTS = ["it", "math", "physics", "tech", "chemistry"];
const skillDir = resolve(".agents/skills/edukit");
const refDir = resolve(skillDir, "references");
mkdirSync(refDir, { recursive: true });

const stripFrontmatter = (s) => s.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n+/, "");

for (const subject of SUBJECTS) {
  const src = readFileSync(resolve(".agents/skills", `edu-${subject}`, "SKILL.md"), "utf8");
  writeFileSync(resolve(refDir, `${subject}.md`), stripFrontmatter(src), "utf8");
}

const tagsOf = (subject) => {
  const m = JSON.parse(readFileSync(resolve("packages", subject, "manifest.json"), "utf8"));
  return Array.isArray(m) ? m.map((x) => x.kind) : m.components.map((c) => c.tag);
};

const skill = readFileSync(resolve(skillDir, "SKILL.md"), "utf8");
const refs = SUBJECTS.map((s) => readFileSync(resolve(refDir, `${s}.md`), "utf8")).join("\n");
const allTags = SUBJECTS.flatMap(tagsOf);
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
