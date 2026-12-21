# 最近本地验证

2026-12-21T06:01:46.928Z · Node v24.23.0 · 回归

代码及配置 SHA-256（不含 Markdown、忽略项和 Git 元数据）

8afecb6eefb24aede39698aa6c5c3b63f5eac30e6ceafefc6006b1feff478ff7

- pnpm exec eslint -- packages/physics/src/tokens.ts packages/physics/src/kinematics-panel.ts packages/physics/src/circuit-panel.ts packages/physics/src/optics-panel.ts packages/physics/src/index.ts examples/physics-lessons.ts corridor.ts art.ts lesson.ts main.ts tests/browser.mjs → 成功
- pnpm build → 成功
- pnpm test → 成功
- pnpm pack:it → 成功
- pnpm test:host → 成功

结果：通过
