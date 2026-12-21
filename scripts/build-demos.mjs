import { build } from "vite";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const result = await build({
  build: {
    write: false,
    lib: {
      entry: "examples/micro-lessons.ts",
      name: "EduMicroLessons",
      formats: ["iife"],
    },
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});

const html = await readFile("examples/micro-lessons.html", "utf8");
const { output } = Array.isArray(result) ? result[0] : result;
const entry =
  /<script\b[^>]*src=["']?\/examples\/micro-lessons\.ts["']?[^>]*><\/script>/;
if (!entry.test(html)) throw Error("Micro-lessons entry missing");

await mkdir("dist/demos", { recursive: true });
await writeFile(
  "dist/demos/micro-lessons.html",
  html.replace(
    entry,
    () =>
      "<script>" +
      output[0].code.replaceAll("</script", "<\\/script") +
      "</script>",
  ),
);
