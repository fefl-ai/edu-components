# 最近本地验证

2026-12-21T09:49:39.357Z · Node v24.23.0 · 回归

代码及配置 SHA-256（不含 Markdown、忽略项和 Git 元数据）

1b61760a20cc0f59081b39ebd9afa0d97862e939bdfdc9f2d7d513e6f102ca17

- pnpm exec eslint -- main.ts packages/it/src/scenes-3d.ts → 成功
- pnpm build → 成功
- pnpm test → 成功
- pnpm pack:it → 成功
- pnpm test:host → 成功

结果：通过
