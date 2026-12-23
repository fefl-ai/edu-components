# 最近本地验证

2026-12-23T06:07:19.934Z · Node v24.23.0 · 回归

代码及配置 SHA-256（不含 Markdown、忽略项和 Git 元数据）

89a34fc637730082ab03977cbca93bd1604631def54411da0433d64d2f8d8aa1

- pnpm exec eslint -- packages/core/src/core-3d.ts packages/physics/src/core-3d.ts packages/it/src/core-3d.ts packages/tech/src/core-3d.ts packages/math/src/core-3d.ts packages/physics/src/circuit-3d.ts packages/physics/src/kinematics-3d.ts packages/tech/src/structure-3d.ts packages/tech/src/structure-panel.ts packages/tech/src/workflow-3d.ts packages/math/src/function-3d.ts packages/math/src/sampling-3d.ts packages/math/src/simpson-3d.ts packages/math/src/sampling-panel.ts packages/it/src/scenes-3d.ts packages/it/src/knn-3d.ts museum-3d.ts main.ts → 成功
- pnpm build → 成功
- pnpm test → 成功
- pnpm pack:it → 成功
- pnpm test:host → 成功

结果：通过
