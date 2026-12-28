import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { entries } from "../gallery/catalog.ts";

const prefixes = {
  math: "math",
  physics: "phy",
  tech: "tech",
  science: "sci",
  geography: "geo",
};
const upper = (word) => word[0].toUpperCase() + word.slice(1);
export function scaffold(subject, slug, root = process.cwd()) {
  if (
    !Object.hasOwn(prefixes, subject) ||
    !slug ||
    !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(slug)
  )
    throw Error(
      "用法 pnpm scaffold <math|physics|tech|science|geography> <英文短名>",
    );
  const name = prefixes[subject] + "-" + slug;
  const tag = "edu-" + name;
  const id = upper(subject) + slug.split("-").map(upper).join("");
  const register = "register" + id;
  if (entries.some((it) => it.name === name || it.register === register))
    throw Error("组件已存在 " + name);
  const parent = resolve(root, "packages", subject, "drafts");
  mkdirSync(parent, { recursive: true });
  const dir = resolve(parent, slug);
  mkdirSync(dir);
  const write = (file, text) =>
    writeFileSync(resolve(dir, file), text, { flag: "wx" });
  const json = (file, obj) => write(file, JSON.stringify(obj, null, 2) + "\n");
  json("registry.json", {
    name,
    subject,
    title: name,
    desc: "填写教学目标",
    hint: "填写观察任务",
    bg: "#eae7ff",
    color: "#6550d9",
    grades: ["junior"],
    path: "/" + slug,
    register,
    candidate: true,
  });
  json("example.json", {
    version: 1,
    id: name,
    kind: tag,
    config: { mode: "interactive" },
    data: { value: 0 },
  });
  write(
    slug + ".ts",
    `import { z } from "zod";
export const schema = z.strictObject({
  version:z.literal(1), id:z.string().min(1), kind:z.literal("${tag}"),
  config:z.strictObject({mode:z.enum(["interactive","demo"])}),
  data:z.strictObject({value:z.number().int().min(0).max(3)}),
});
export const frames = [0,1,2,3] as const;
`,
  );
  write(
    slug + "-panel.ts",
    `import { LitElement, html } from "lit";
import { registerEduElement, eduTheme } from "@cleverfengliang/core/theme";
import { frames, schema } from "./${slug}.ts";

export class ${id}Panel extends LitElement {
  static styles = eduTheme;
  private mode: "interactive" | "demo" = "interactive";
  private value = 0;
  private invalid = false;
  set input(raw: unknown) {
    const result = schema.safeParse(raw);
    this.invalid = !result.success;
    if (result.success) {
      this.value = result.data.data.value;
      this.mode = result.data.config.mode;
    }
    this.requestUpdate();
  }
  setMode(mode: "interactive" | "demo") { this.mode = mode; this.requestUpdate(); }
  seek(index:number) {
    if (!Number.isInteger(index) || index<0 || index>=frames.length) return;
    this.value = frames[index];
    this.requestUpdate();
  }
  render() {
    if(this.invalid) return html\`<p data-edu-error role="alert">请检查输入参数</p>\`;
    return html\`<output>\${this.value}</output>
      <button @click=\${()=>this.seek((this.value+1)%frames.length)}>
        \${this.mode==="demo"?"下一帧":"调整参数"}
      </button>\`;
  }
}
export function ${register}() { registerEduElement("${tag}", ${id}Panel); }
`,
  );
  write(
    "kernel.test.mjs",
    `import assert from "node:assert/strict";
import test from "node:test";
import example from "./example.json" with {type:"json"};
import {schema,frames} from "./${slug}.ts";
test("${name} 输入边界和演示帧",()=>{
  assert.equal(schema.safeParse({...example,data:{value:-1}}).success,false);
  schema.parse(example);
  for(const value of frames) schema.parse({...example,config:{mode:"demo"},data:{value}});
});
`,
  );
  return dir;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log(
    "已生成独立草稿，未加入发布入口",
    scaffold(process.argv[2], process.argv[3]),
  );
