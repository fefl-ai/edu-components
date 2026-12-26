# 最近本地验证

2026-12-25T16:15:38.354Z · Node v24.22.1 · 回归

代码及配置 SHA-256（不含 Markdown、忽略项和 Git 元数据）

259e63852a88c1a35c6678383f6bfa1166872a1023f4f58b128a57a3b421fdfd

- pnpm exec eslint -- museum-stage.ts museum-3d.ts museum-avatar.ts → 成功
- pnpm build → 成功
- pnpm test → 成功
- pnpm pack:it → 成功
- pnpm test:host → 成功

结果：通过
