# 最近本地验证

2026-12-22T03:36:44.544Z · Node v24.23.0 · 回归

代码及配置 SHA-256（不含 Markdown、忽略项和 Git 元数据）

0878b3bf613a2f2534e89de4de61513829fea0fb59d0aefbc231213373d26c49

- pnpm exec eslint -- packages/core/src/core-3d.ts packages/physics/src/optics-3d.ts packages/physics/src/optics-panel.ts packages/physics/src/circuit-3d.ts packages/tech/src/workflow-3d.ts packages/it/src/scenes-3d.ts → 成功
- pnpm build → 成功
- pnpm test → 成功
- pnpm pack:it → 成功
- pnpm test:host → 成功

结果：通过
