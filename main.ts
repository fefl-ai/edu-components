import { register2D } from "./packages/it/src/index";
register2D();
const nav = document.querySelector("nav")!,
  preview = document.querySelector("#preview")!;
const names = ["signal", "expression", "branch", "loop", "sorter", "waveform"];
const titles = [
  "A　信号",
  "E　求值",
  "G　分支",
  "H　循环",
  "Q　分拣",
  "波形观察器",
];
const tabs = names.map((name, i) => {
  const btn = document.createElement("button");
  btn.textContent = titles[i];
  nav.append(btn);
  btn.onclick = async () => {
    tabs.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
    if (name === "sorter")
      (await import("./packages/it/src/sorter")).register3D();
    if (btn.getAttribute("aria-pressed") === "true")
      preview.replaceChildren(document.createElement("edu-" + name));
  };
  return btn;
});
const theme = document.createElement("button");
theme.id = "theme";
theme.textContent = "切换主题";
nav.append(theme);
theme.onclick = () => {
  preview.classList.toggle("alt");

  (
    preview.firstElementChild as HTMLElement & { refreshTheme?: () => void }
  )?.refreshTheme?.();
};
tabs[0].click();
