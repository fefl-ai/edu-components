# 最近本地验证

2026-12-21T09:34:50.478Z · Node v24.23.0 · 回归

代码及配置 SHA-256（不含 Markdown、忽略项和 Git 元数据）

55c4a007a5213b5293f671cf92ab2b0c2eb669199fa6d0ec1dbe4016072cd7ce

- pnpm exec eslint -- main.ts → 成功
- pnpm build → 成功
- pnpm test → 成功
- pnpm pack:it → 成功
- pnpm test:host → 成功

结果：通过
