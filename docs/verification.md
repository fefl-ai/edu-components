# 最近本地验证

2026-12-29T09:23:20.114Z · Node v24.23.0 · EDGE02

完整工作区验证含另行维护的 Worker 和 3 项相关测试。提交范围排除了这些文件，另从暂存快照用 pnpm install --offline --frozen-lockfile 安装，pnpm test:unit 的 280 项全部通过。下方指纹对应完整工作区。

代码及配置 SHA-256（不含 Markdown、忽略项和 Git 元数据）

1fcf008a0cf6ce421dc9c1c4a4c1fa70e8df327ca29c8c75f0857d47c669f3ad

- pnpm exec eslint -- main.ts gallery/integration.ts gallery/catalog.ts gallery/load-panel.ts packages/it/src/branch-panel.ts packages/it/src/expression-panel.ts packages/it/src/index.ts packages/it/src/kernels.ts packages/it/src/loop-panel.ts packages/it/src/signal-kernel.ts packages/it/src/signal-panel.ts scripts/architecture.mjs scripts/build-site.mjs scripts/site-preload.mjs tests/architecture.mjs tests/browser/gallery.mjs tests/browser/startup.mjs tests/gallery.mjs tests/host.mjs → 成功
- pnpm build → 成功
- pnpm test → 成功
- pnpm pack:it → 成功
- pnpm test:host → 成功

结果：通过
