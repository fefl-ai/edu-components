# EduKit 学科交互组件 Skill

`release/skills/edukit.zip` 可上传到支持 Skills 的宿主，包内包含选件与接入指南 `SKILL.md` 和目录读取脚本 `scripts/catalog.mjs`。

EduKit 适合需要在 Web 页面内嵌入 2D / 3D 教学实验的宿主 AI、教师和开发者。覆盖信息科技、数学、物理、通用技术、化学、小学科学和地理。

## 使用流程

1. 加载 EduKit Skill，按教学目标确定候选学科。
2. 运行 `node "<Skill目录>/scripts/catalog.mjs" <学科> --latest`。脚本通过 npm 和 tar 读取公开 npm 最新版的组件清单、版本、导出入口和依赖。
3. Skill 根据清单推荐组件。需要接入且有目标项目时，默认使用项目原有包管理器安装选定版本及所需 peer 依赖。已有兼容版本可直接复用。
4. 在宿主根目录运行不带 `--latest` 的命令，核对已安装组件的示例和约束，再注册、挂载并验证。

组件标签、约束和示例随组件包交付。升级包后，同一份 Skill 读取新清单即可发现新增组件。试用工作区候选时，在测试宿主中显式安装候选包。

现有组件无法覆盖且用户希望直接开发 3D 时，Skill 会衔接项目锁定的 3dviz-pro-max，指导教学建模、器材制作、交互接线和浏览器多视角验收。

修改 Skill 指南或脚本后，运行 `node scripts/build-skill.mjs` 重建上传包。

- [组件画廊](https://fefl-ai.github.io/edu-components/)
- [文档中心](https://fefl-ai.github.io/edu-components/docs/)
