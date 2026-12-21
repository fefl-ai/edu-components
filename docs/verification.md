# 最近本地验证

2026-12-21T08:52:51.516Z · Node v24.23.0 · 回归

代码及配置 SHA-256（不含 Markdown、忽略项和 Git 元数据）

7b79084f0b35b6c9c254e0d65e619f2382504dedd98bd927ad529abc10c65cf1

- pnpm exec eslint -- packages/math/src/simpson-3d.ts packages/math/src/simpson-panel.ts → 成功
- pnpm build → 成功
- pnpm test → 成功
- pnpm pack:it → 成功
- pnpm test:host → 成功

结果：通过
