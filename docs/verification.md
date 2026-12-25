# 最近本地验证

2026-12-25T09:49:24.863Z · Node v24.23.0 · 回归

代码及配置 SHA-256（不含 Markdown、忽略项和 Git 元数据）

6687a24db245d134120e2399c61396fb86463713ebb6aa22557882db1f0451f6

- pnpm exec eslint -- packages/geography/src/earth-texture.ts packages/geography/src/graticule-3d.ts museum-3d.ts → 成功
- pnpm build → 成功
- pnpm test → 成功
- pnpm pack:it → 成功
- pnpm test:host → 成功

结果：通过
