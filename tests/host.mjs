import { execFileSync } from "node:child_process";
import {
  readFileSync,
  writeFileSync,
  mkdtempSync,
  existsSync,
  readdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { entries } from "../gallery/catalog.ts";
import { integrationFor } from "../gallery/integration.ts";
const { file, sha } = JSON.parse(readFileSync("dist/it-release.json", "utf8"));
const { file: coreFile } = JSON.parse(readFileSync("dist/core-release.json", "utf8"));
assert.equal(
  createHash("sha256").update(readFileSync(file)).digest("hex"),
  sha,
);
const root = mkdtempSync(resolve(tmpdir(), "edu-host-"));
const write = (p, s) => writeFileSync(resolve(root, p), s);
const install = () => {
  const exec = process.env.npm_execpath;
  const isJs = exec && /\.[cm]?js$/i.test(exec);
  const cmd = isJs ? process.execPath : exec || "pnpm";
  const baseArgs = [
    ...(isJs ? [exec] : []),
    "install",
    "--ignore-scripts",
    "--registry=https://registry.npmjs.org",
  ];
  try {
    execFileSync(cmd, [...baseArgs, "--offline"], {
      cwd: root,
      stdio: "pipe",
    });
  } catch {
    execFileSync(cmd, baseArgs, { cwd: root, stdio: "inherit" });
  }
};
const pkg = {
  name: "isolated-host",
  private: true,
  type: "module",
  dependencies: {
    "@cleverfengliang/core": "file:" + coreFile.replaceAll("\\", "/"),
    "@cleverfengliang/it": "file:" + file.replaceAll("\\", "/"),
  },
};
write(
  "pnpm-workspace.yaml",
  `overrides:\n  "@cleverfengliang/core": "file:${coreFile.replaceAll("\\", "/")}"\n`,
);
write("package.json", JSON.stringify(pkg));
install();
const binary = integrationFor(entries.find(it => it.name === "binary"));
write("single.js", `import manifest from '${binary.pkg}/manifest.json' with { type: 'json' }
if (!manifest.components.some(c => c.tag === 'edu-binary')) throw Error('missing schema')
${binary.snippets.esm}`);
write("single.html", '<!doctype html><body><script type="module" src="/single.js"></script></body>');
assert.ok(
  !readdirSync(resolve(root, "node_modules/.pnpm")).some((p) =>
    p.startsWith("three@"),
  ),
);
assert.equal(
  readdirSync(resolve(root, "node_modules/@cleverfengliang/it/schemas")).length,
  29,
);
assert.equal(
  JSON.parse(
    readFileSync(
      resolve(root, "node_modules/@cleverfengliang/it/manifest.json"),
      "utf8",
    ),
  ).components.length,
  29,
);
const module2d = `import {register2D} from '@cleverfengliang/it'
import {registerScatter} from '@cleverfengliang/it/scatter'
import {registerRecordTable} from '@cleverfengliang/it/record-table'
import {registerLinkedAnalysis} from '@cleverfengliang/it/linked-analysis'
import {registerRecursion} from '@cleverfengliang/it/recursion'
import {registerSignal} from '@cleverfengliang/it/signal'
import {registerBranch} from '@cleverfengliang/it/branch'
import {registerExpression} from '@cleverfengliang/it/expression'
import {registerLoop} from '@cleverfengliang/it/loop'
import {validateInput} from '@cleverfengliang/it/contracts'
for (const [name, register] of Object.entries({
  signal:registerSignal, branch:registerBranch, expression:registerExpression, loop:registerLoop
})) {
  if (customElements.get('edu-'+name)) throw Error('unexpected registration '+name)
  register()
  register()
  if (!customElements.get('edu-'+name)) throw Error('missing '+name)
}
if (customElements.get('edu-binary')) throw Error('unrelated panel')
register2D()
if (!customElements.get('edu-binary')) throw Error('register2D compatibility')
registerRecursion()
registerScatter()
registerRecordTable()
registerLinkedAnalysis()
const v={version:1,id:'a',kind:'edu-signal',config:{},data:{hz:5}}
if(validateInput(v))throw Error('schema')
const el=document.createElement('edu-signal');el.input=v;document.body.append(el)
const recursion=document.createElement('edu-recursion');recursion.input={version:1,id:'r',kind:'edu-recursion',config:{mode:'interactive'},data:{algorithm:'factorial',n:4}};document.body.append(recursion)`;
write(
  "host.ts",
  `import type {ComponentInput} from '@cleverfengliang/it/contracts'
import {register2D} from '@cleverfengliang/it'
import {registerSignal} from '@cleverfengliang/it/signal'
import {registerBranch} from '@cleverfengliang/it/branch'
import {registerExpression} from '@cleverfengliang/it/expression'
import {registerLoop} from '@cleverfengliang/it/loop'
registerSignal()
registerBranch()
registerExpression()
registerLoop()
register2D()
const v: ComponentInput<'edu-signal'>={version:1,id:'a',kind:'edu-signal',config:{},data:{hz:5}}
console.log(v)`,
);
execFileSync(
  process.execPath,
  [
    resolve("node_modules/typescript/bin/tsc"),
    "--noEmit",
    "--strict",
    "--module",
    "NodeNext",
    "--target",
    "ES2022",
    resolve(root, "host.ts"),
  ],
  { cwd: root, stdio: "inherit" },
);
const channel = process.env.EDU_BROWSER_CHANNEL || (process.env.CI ? "chromium" : "msedge");
const browser = await chromium.launch({
  channel,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const three of [false, true]) {
    if (three) {
      pkg.dependencies.three = "0.180.0";
      write("package.json", JSON.stringify(pkg));
      install();
      assert.ok(existsSync(resolve(root, "node_modules/three")));
    }
    const code = three
      ? `import {register3D} from '@cleverfengliang/it/sorter'
 register3D();document.body.append(document.createElement('edu-sorter'))`
      : module2d;
    write(
      "index.html",
      '<!doctype html><body><script type="module" src="/main.js"></script></body>',
    );
    write("main.js", code);
    const server = await createServer({
      root,
      configFile: false,
      server: { host: "127.0.0.1", port: 0 },
      optimizeDeps: { force: true },
    });
    try {
      await server.listen();
      const page = await browser.newPage();
      page.setDefaultTimeout(8000);
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(server.resolvedUrls.local[0]);
      if (!three) {
        await page.locator("edu-signal svg").waitFor();
        await page.locator("edu-recursion [data-recursion-tree]").waitFor();
        assert.equal(
          await page.locator("edu-signal").evaluate((el) => el.data.hz),
          5,
        );
        await page.goto(server.resolvedUrls.local[0] + "single.html");
        await page.locator("edu-binary").waitFor();
        assert.equal(await page.locator("edu-binary [data-edu-error]").count(), 0);
        assert.equal(await page.evaluate(() => !!customElements.get("edu-signal")), false);
      } else {
        await page.locator("edu-sorter canvas").waitFor();
        assert.ok(await page.locator("edu-sorter").evaluate((el) => !!el.draw));
      }
      assert.deepEqual(errors, []);
      await page.close();
      console.log(three ? "3D host OK" : "2D without Three.js + TS OK");
    } finally {
      await server.close();
    }
  }
} finally {
  await browser.close();
}
console.log("host:", root);
