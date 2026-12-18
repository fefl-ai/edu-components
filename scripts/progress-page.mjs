import { readFileSync, writeFileSync, existsSync } from "node:fs";

const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

function parseProgress(md) {
  const lines = md.split(/\r?\n/);
  const groups = [];
  let currentGroup = null;
  const history = [];
  let inHistory = false;

  for (const line of lines) {
    if (line.startsWith("## 交接历史")) {
      inHistory = true;
      currentGroup = null;
      continue;
    }
    if (inHistory) {
      const m = line.match(/^- (.+)$/);
      if (m) history.push(m[1]);
      continue;
    }
    const h2 = line.match(/^## (.+)$/);
    if (h2) {
      currentGroup = { title: h2[1].trim(), goal: "", items: [] };
      groups.push(currentGroup);
      continue;
    }
    if (currentGroup && !currentGroup.goal && line.trim().startsWith("阶段目标：")) {
      currentGroup.goal = line.trim().slice("阶段目标：".length);
      continue;
    }
    const item = line.match(/^- \[([ ~!x])\] ([\w-]+) (.+)$/);
    if (item && currentGroup) {
      const statusMap = { x: "done", "~": "active", " ": "todo", "!": "blocked" };
      currentGroup.items.push({
        rawStatus: item[1],
        status: statusMap[item[1]],
        id: item[2],
        text: item[3],
        group: currentGroup.title,
      });
    }
  }
  return { groups, history };
}

function parseVerification(md) {
  if (!md) return { time: "暂无记录", target: "-", result: "未知", checks: [] };
  const lines = md.split(/\r?\n/).filter(Boolean);
  const meta = lines[1] ?? "";
  const [time = "未知", , target = "-"] = meta.split(" · ");
  const checks = lines
    .filter((l) => l.startsWith("- "))
    .map((l) => l.slice(2));
  const resultLine = lines.find((l) => l.startsWith("结果：")) ?? "结果：未知";
  return { time, target, result: resultLine.replace("结果：", ""), checks };
}

function clusterOf(id, groupTitle) {
  if (groupTitle.includes("首批")) return "首批队列";
  if (/^(O|M|L|N|K|I)\d+/.test(id)) return "阶段一 · 数据分析族";
  if (/^(C|F|D|B|R)\d+/.test(id)) return "阶段二 · 程序执行与编码族";
  if (/^(S|T)\d+/.test(id)) return "阶段三 · 算法与数据结构族";
  if (/^(U|V|W|P|X)\d+/.test(id)) return "阶段四 · 网络、物联网、安全与硬件推理族";
  return groupTitle;
}

export function renderProgressHtml() {
  const progressMd = readFileSync("docs/progress.md", "utf8");
  const verMd = existsSync("docs/verification.md")
    ? readFileSync("docs/verification.md", "utf8")
    : "";
  const { groups, history } = parseProgress(progressMd);
  const ver = parseVerification(verMd);

  const allItems = groups.flatMap((g) =>
    g.items.map((it) => ({ ...it, cluster: clusterOf(it.id, g.title) })),
  );
  const counts = {
    total: allItems.length,
    done: allItems.filter((i) => i.status === "done").length,
    active: allItems.filter((i) => i.status === "active").length,
    todo: allItems.filter((i) => i.status === "todo").length,
    blocked: allItems.filter((i) => i.status === "blocked").length,
  };
  const pct = counts.total ? Math.round((counts.done / counts.total) * 100) : 0;
  const nextItem =
    allItems.find((i) => i.status === "active") ??
    allItems.find((i) => i.status === "todo") ??
    null;
  const blockedItems = allItems.filter((i) => i.status === "blocked");

  const clusters = [];
  const seen = new Map();
  for (const item of allItems) {
    if (!seen.has(item.cluster)) {
      const bucket = { name: item.cluster, items: [] };
      seen.set(item.cluster, bucket);
      clusters.push(bucket);
    }
    seen.get(item.cluster).items.push(item);
  }

  const statusLabel = {
    done: "已完成",
    active: "进行中",
    todo: "待办",
    blocked: "阻塞",
  };

  const clusterSections = clusters
    .map((c) => {
      const done = c.items.filter((i) => i.status === "done").length;
      const cards = c.items
        .map(
          (i) => `<article class="task-card status-${i.status}" data-status="${i.status}" data-search="${esc((i.id + " " + i.text + " " + c.name).toLowerCase())}">
  <div class="task-head">
    <span class="task-id">${esc(i.id)}</span>
    <span class="badge badge-${i.status}">${statusLabel[i.status]}</span>
  </div>
  <p class="task-text">${esc(i.text)}</p>
</article>`,
        )
        .join("\n");
      return `<section class="cluster">
  <div class="cluster-head">
    <h2>${esc(c.name)}</h2>
    <span class="cluster-stat">${done} / ${c.items.length} 完成</span>
  </div>
  <div class="task-grid">${cards}</div>
</section>`;
    })
    .join("\n");

  const historyList = history
    .slice()
    .reverse()
    .map((h) => `<li>${esc(h)}</li>`)
    .join("\n");

  const nextBlock = nextItem
    ? `<div class="next-card">
  <div class="next-label">${nextItem.status === "active" ? "当前进行中" : "下一阶段 / 队首待办"}</div>
  <div class="next-title"><span class="task-id">${esc(nextItem.id)}</span> · ${esc(nextItem.cluster)}</div>
  <p>${esc(nextItem.text)}</p>
</div>`
    : `<div class="next-card"><div class="next-label">队列状态</div><p>所有可执行任务已完成。</p></div>`;

  const blockedBlock = blockedItems.length
    ? `<div class="blocked-card">
  <div class="next-label">阻塞项（不阻塞本地组件建设，发布前解除）</div>
  <ul>${blockedItems.map((b) => `<li><strong>${esc(b.id)}</strong>：${esc(b.text)}</li>`).join("")}</ul>
</div>`
    : "";

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>EduKit · 信息学科组件研发进度看板</title>
  <style>
    * { box-sizing: border-box; }
    :root {
      --bg: #f8f9fd;
      --surface: #ffffff;
      --ink: #191e36;
      --muted: #5e6880;
      --line: #e2e5ef;
      --accent: #5846d9;
      --done-bg: #e7f8ef;
      --done-fg: #0e7a48;
      --active-bg: #edeaff;
      --active-fg: #4b39c6;
      --todo-bg: #f1f4fa;
      --todo-fg: #4a556d;
      --blocked-bg: #fff2e8;
      --blocked-fg: #b85000;
    }
    body {
      margin: 0;
      background: var(--bg);
      color: var(--ink);
      font: 15px/1.6 "Segoe UI", "Microsoft YaHei", system-ui, sans-serif;
    }
    .wrap { width: min(1220px, 92%); margin: 0 auto; padding: 28px 0 56px; }
    header {
      display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end;
      gap: 16px; margin-bottom: 24px;
    }
    h1 { margin: 0; font-size: 26px; }
    .sub { color: var(--muted); margin-top: 4px; font-size: 14px; }
    .summary-grid {
      display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 14px; margin-bottom: 20px;
    }
    .stat-card, .next-card, .blocked-card, .verify-card, .history-card {
      background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 16px 18px;
    }
    .stat-num { font-size: 28px; font-weight: 700; color: var(--accent); line-height: 1.2; }
    .stat-label { color: var(--muted); font-size: 13px; margin-top: 4px; }
    .bar-track {
      height: 10px; background: #e8ecf6; border-radius: 999px; overflow: hidden; margin-top: 10px;
    }
    .bar-fill { height: 100%; background: var(--accent); width: ${pct}%; }
    .focus-grid {
      display: grid; grid-template-columns: 1.4fr 1fr; gap: 14px; margin-bottom: 22px;
    }
    @media (max-width: 820px) { .focus-grid { grid-template-columns: 1fr; } }
    .next-card { border-left: 4px solid var(--accent); }
    .blocked-card { border-left: 4px solid var(--blocked-fg); margin-bottom: 22px; }
    .next-label { font-size: 12px; font-weight: 700; color: var(--accent); text-transform: uppercase; letter-spacing: .04em; }
    .blocked-card .next-label { color: var(--blocked-fg); }
    .next-title { font-size: 17px; font-weight: 700; margin: 6px 0; }
    .controls {
      display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin: 18px 0;
    }
    .filter-btn {
      border: 1px solid var(--line); background: var(--surface); color: var(--ink);
      border-radius: 999px; padding: 7px 14px; cursor: pointer; font: inherit; font-size: 13px;
    }
    .filter-btn.is-active { background: var(--accent); color: #fff; border-color: var(--accent); }
    .search-input {
      margin-left: auto; min-width: 240px; padding: 8px 12px; border-radius: 10px;
      border: 1px solid var(--line); font: inherit; background: var(--surface);
    }
    .cluster { margin-top: 26px; }
    .cluster-head {
      display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 12px;
    }
    .cluster-head h2 { margin: 0; font-size: 18px; }
    .cluster-stat { color: var(--muted); font-size: 13px; }
    .task-grid {
      display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 12px;
    }
    .task-card {
      background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 14px 16px;
    }
    .task-card.status-active { border-color: var(--accent); box-shadow: 0 0 0 2px rgba(88, 70, 217, .12); }
    .task-card.is-hidden { display: none; }
    .task-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
    .task-id { font-family: ui-monospace, Consolas, monospace; font-weight: 700; font-size: 14px; }
    .badge {
      font-size: 12px; font-weight: 600; padding: 2px 9px; border-radius: 999px;
    }
    .badge-done { background: var(--done-bg); color: var(--done-fg); }
    .badge-active { background: var(--active-bg); color: var(--active-fg); }
    .badge-todo { background: var(--todo-bg); color: var(--todo-fg); }
    .badge-blocked { background: var(--blocked-bg); color: var(--blocked-fg); }
    .task-text { margin: 0; font-size: 14px; color: #2b334b; }
    .verify-card ul, .history-card ul, .blocked-card ul { margin: 8px 0 0; padding-left: 18px; font-size: 13px; color: #36405a; }
    .history-card { margin-top: 28px; }
    .history-card li + li { margin-top: 6px; }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <h1>EduKit · 信息学科组件研发进度看板</h1>
        <div class="sub">自动由 docs/progress.md 与 docs/verification.md 生成 · 门禁程序保障文档与页面同步</div>
      </div>
      <div class="sub">最近验证：<strong>${esc(ver.result)}</strong>（${esc(ver.target)} · ${esc(ver.time)}）</div>
    </header>

    <div class="summary-grid">
      <div class="stat-card">
        <div class="stat-num">${pct}%</div>
        <div class="stat-label">总体完成率（${counts.done} / ${counts.total}）</div>
        <div class="bar-track"><div class="bar-fill"></div></div>
      </div>
      <div class="stat-card">
        <div class="stat-num">${counts.active}</div>
        <div class="stat-label">进行中</div>
      </div>
      <div class="stat-card">
        <div class="stat-num">${counts.todo}</div>
        <div class="stat-label">待办任务</div>
      </div>
      <div class="stat-card">
        <div class="stat-num">${counts.blocked}</div>
        <div class="stat-label">暂缓 / 阻塞</div>
      </div>
    </div>

    <div class="focus-grid">
      ${nextBlock}
      <div class="verify-card">
        <div class="next-label">最近本地验证记录</div>
        <ul>${ver.checks.map((c) => `<li>${esc(c)}</li>`).join("") || "<li>暂无验证命令记录</li>"}</ul>
      </div>
    </div>

    ${blockedBlock}

    <div class="controls">
      <button class="filter-btn is-active" data-filter="all">全部 (${counts.total})</button>
      <button class="filter-btn" data-filter="active">进行中 (${counts.active})</button>
      <button class="filter-btn" data-filter="todo">待办 (${counts.todo})</button>
      <button class="filter-btn" data-filter="done">已完成 (${counts.done})</button>
      <button class="filter-btn" data-filter="blocked">阻塞 (${counts.blocked})</button>
      <input class="search-input" id="searchInput" type="search" placeholder="搜索编号、组件或知识点..." />
    </div>

    ${clusterSections}

    <section class="history-card">
      <div class="next-label">交接与里程碑历史（最新在先）</div>
      <ul>${historyList}</ul>
    </section>
  </div>

  <script>
    const buttons = [...document.querySelectorAll('.filter-btn')];
    const cards = [...document.querySelectorAll('.task-card')];
    const search = document.getElementById('searchInput');
    let activeFilter = 'all';
    function applyFilter() {
      const q = search.value.trim().toLowerCase();
      for (const card of cards) {
        const matchStatus = activeFilter === 'all' || card.dataset.status === activeFilter;
        const matchText = !q || card.dataset.search.includes(q);
        card.classList.toggle('is-hidden', !(matchStatus && matchText));
      }
    }
    for (const btn of buttons) {
      btn.addEventListener('click', () => {
        activeFilter = btn.dataset.filter;
        buttons.forEach((b) => b.classList.toggle('is-active', b === btn));
        applyFilter();
      });
    }
    search.addEventListener('input', applyFilter);
  </script>
</body>
</html>
`;
}

if (import.meta.url === `file:///${process.argv[1]?.replaceAll("\\", "/")}`) {
  writeFileSync("docs/progress.html", renderProgressHtml(), "utf8");
}
