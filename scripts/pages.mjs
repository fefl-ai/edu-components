import { copyFile, mkdir, rm, writeFile } from "node:fs/promises";

await rm("dist/docs", { recursive: true, force: true });
await mkdir("dist/docs", { recursive: true });
await copyFile("docs/index.html", "dist/docs/index.html");
await copyFile("docs/progress.html", "dist/docs/progress.html");
await writeFile("dist/.nojekyll", "");

console.log("GitHub Pages artifact ready: /, /docs/ and /demos/");
