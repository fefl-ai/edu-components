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
const { file, sha } = JSON.parse(readFileSync("dist/it-release.json", "utf8"));
assert.equal(
  createHash("sha256").update(readFileSync(file)).digest("hex"),
  sha,
);
const root = mkdtempSync(resolve(tmpdir(), "edu-host-"));
const write = (p, s) => writeFileSync(resolve(root, p), s);
const install = () => {
  const args = [
    process.env.npm_execpath,
    "install",
    "--ignore-scripts",
    "--registry=https://registry.npmjs.org",
  ];
  try {
    execFileSync(process.execPath, [...args, "--offline"], {
      cwd: root,
      stdio: "pipe",
    });
  } catch {
    execFileSync(process.execPath, args, { cwd: root, stdio: "inherit" });
  }
};
const pkg = {
  name: "isolated-host",
  private: true,
  type: "module",
  dependencies: { "@edu-kit/it": "file:" + file.replaceAll("\\", "/") },
};
write("package.json", JSON.stringify(pkg));
install();
assert.ok(
  !readdirSync(resolve(root, "node_modules/.pnpm")).some((p) =>
    p.startsWith("three@"),
  ),
);
assert.equal(
  readdirSync(resolve(root, "node_modules/@edu-kit/it/schemas")).length,
  8,
);
const module2d = `import {register2D} from '@edu-kit/it'
import {validateInput} from '@edu-kit/it/contracts'
register2D()
const v={version:1,id:'a',kind:'edu-signal',config:{},data:{hz:5}}
if(validateInput(v))throw Error('schema')
const el=document.createElement('edu-signal');el.input=v;document.body.append(el)`;
write(
  "host.ts",
  `import type {ComponentInput} from '@edu-kit/it/contracts'
import {register2D} from '@edu-kit/it'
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
const browser = await chromium.launch({ channel: "msedge" });
try {
  for (const three of [false, true]) {
    if (three) {
      pkg.dependencies.three = "0.180.0";
      write("package.json", JSON.stringify(pkg));
      install();
      assert.ok(existsSync(resolve(root, "node_modules/three")));
    }
    const code = three
      ? `import {register3D} from '@edu-kit/it/sorter'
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
        assert.equal(
          await page.locator("edu-signal").evaluate((el) => el.data.hz),
          5,
        );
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
