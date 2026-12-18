import { build } from "vite";
import { readFile, writeFile } from "node:fs/promises";
const result = await build({
  build: {
    write: false,
    lib: { entry: "main.ts", name: "ITPreview", formats: ["iife"] },
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
const html = await readFile("index.html", "utf8");
const { output } = Array.isArray(result) ? result[0] : result;
const entry = /<script\b[^>]*src=["']?\/main\.ts["']?[^>]*><\/script>/;
if (!entry.test(html)) throw Error("Preview entry missing");
await writeFile(
  "dist/preview.html",
  html.replace(
    entry,
    () =>
      "<script>" +
      output[0].code.replaceAll("</script", "<\\/script") +
      "</script>",
  ),
);
