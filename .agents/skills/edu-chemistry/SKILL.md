---
name: edu-chemistry
description: Select and integrate EduKit chemistry interactive Web Components for classroom use. Use when finding compatible components or wiring them into a web host.
---

# 化学组件接入

- 按 [EduKit 指南](../edukit/SKILL.md) 的统一流程选件、校验输入、处理事件与卸载。
- 用命令加 `--latest` 查询公共 npm 的最新组件，按统一指南推荐并默认协助安装。从宿主已安装的 `@cleverfengliang/chemistry/manifest.json` 查组件和输入，或在宿主项目根目录运行 `node "<edukit目录>/scripts/catalog.mjs" chemistry`。
- 根入口注册使用 `registerChemistry()`。具体入口和 3D 依赖以当前包的导出和声明为准。
