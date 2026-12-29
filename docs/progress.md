# 开发进度

本文件是任务顺序的唯一依据。顺序为进行中优先，再取首个待办。标记 [ ] 待办、[~] 进行中、[!] 阻塞、[x] 已完成本项。任务状态与发布资格独立。

[组件提质计划与验收方式](quality-plan.md)

## 首批队列

- [x] EDGE02 2026-12-29 完成[展厅与组件直达并行加载、分包预算及实测](architecture.md#edge02-入口加载)，补齐[信息科技单件注册与 AI 接入](pilot.md#edge02-信息科技按需接入)。首页 JS 请求 14 → 10，二进制注册标签 28 → 1。定向 ESLint、浏览器课堂与离线回归、core/it 本地打包、2D 与 3D 宿主、Pages 构建及 72 个入口独立打开检查通过。暂存快照独立安装后通过 280 项单测。浏览器 CI 固定在 Ubuntu 24.04，适配当前 Playwright。未发布 npm，网络计时限本机模拟，未验证线上国内线路。

- [x] ARCH02 2026-12-28 完成[注册中心、3D 释放、展示站与测试分层、构建和架构门禁](architecture.md)。72 项快照一致，277 项单测、浏览器回归、Pages 本地构建、core/it 打包、独立宿主通过。临时索引验证旧入口被拦截，Edge 三轮验证上下文释放。脚手架覆盖五个标准学科，未远程发布。

- [x] ARCH01 2026-12-28 拆分[展示站目录、接入配置与面板加载](pilot.md#arch01-展示站接入维护)。72 项目录、输入、注册路径及函数与改前逐项一致，已核对包导出。273 项单测、浏览器回归、本地打包与 2D/3D 宿主通过。范围限展示站，未变更学科包或发布。

- [x] LAB02 2026-12-27 新增正方体截面、曲柄滑块与直导线磁场，优化目录、探究导览及按需加载。见[扩展计划、实拍与性能对比](lab02/README.md)。

- [x] LAB01 2026-12-27 新增圆锥展开、齿轮传动和单摆实验三项 3D 教具，画廊改为按需加载。见[扩展计划、实拍与性能对比](expansion/README.md)。

- [x] MOBILE01 2026-12-26 移动端浏览与触控适配，见[移动端方案与实拍](mobile.md)。

- [x] STUDIO01 2026-12-26 完成“从模型回到观察”升级，见[调研、设计稿与验收口径](studio/README.md)：新增工作区候选月相 `edu-sci-moon`（斜视/俯视轨道、地球视角、离线月面纹理与 2D 回退）和圆柱展开 `edu-math-cylinder`（母线剪开、底面铰接、连续展平与面积守恒）；精修四季成因（共享轨道角与几何赤纬、离线地球贴图、晨昏线特写）、等高线（高程色带、实测侧壁、可隐藏剖切幕）、直流电路（共享实验台、串并联、电流粒子、逐负载功率）与首页展项；补齐 11 张图鉴缺失矢量图，新增 5 条路径 16 个步骤的跨科探究导览及本机进度，并修复同步受控演示、理想电源摘要、月相俯视光线裁切、极点地平线表述、等高线 1280×720 课堂溢出、数学根入口零 Three.js 边界与宿主浏览器通道。最近一次完整单元测试与最终浏览器、定向打包、宿主及 `pnpm verify` 结果见[最近验证](verification.md)。

- [x] SPACE01 星舟一号两级拆解、课堂讲解与首页按需加载验证。

- [x] GEO-CHINA 2026-12-25 地球仪（首页 3D 科学教室 `museum-3d.ts` 与 `edu-geo-graticule` 经纬网组件 `graticule-3d.ts`）叠加离线中国地图与世界陆地轮廓：新增 `packages/geography/src/earth-map-data.ts`（Natural Earth 110m 陆地 + 中国大陆、海南岛、台湾岛及南海诸岛十段线）与 `packages/geography/src/earth-texture.ts`（2048×1024 高清 `dark`/`light`/`projector` 三主题离线 `CanvasTexture` 与北京坐标点标注，零 `#hex` 硬编码），修正经度右手坐标系方向使地图不镜像、默认视角正对中国；并放宽缩放最近视距（首页 `2.2`、详情页 `2.75`）且在经纬网 3D 舞台新增「中国」特写预设视角。`pnpm verify`（定向 ESLint、`tsc --noEmit`、构建、4 份离线包、`227` 项单测与浏览器回归、`pack:it` 与 `test:host` 2D/3D）全部通过。
- [x] AUDIT01 2026-12-25 执行[组件优化计划](component-audit-plan.md) P0 与 P1：1) 同步首页 `sorter`（speed 0.55）、`tech-structure`（10° 倾角）、`phy-circuit`（双电阻+电源闭合回路）、`phy-kinematics`（v0=8, a=-2 二次运动学）与详情页一致；2) 清理 `packages/chemistry/src/panel.ts` 全部 40 处硬编码 `#hex` 为语义令牌（7 个包均已实现 0 硬编码色值）。定向 ESLint、227 项单测、全库浏览器、`pack:it` 与 `test:host`（2D/3D）全部通过。
- [x] AUDIT02 2026-12-25 执行 P2：升级早期 `it` 基础件（`edu-signal`、`edu-expression`、`edu-branch`、`edu-loop`）接入统一语义 `renderLegend` 状态图例与视觉层次。定向 ESLint、227 项单测、全库浏览器、`pack:it` 与 `test:host`（2D/3D）全部通过。
- [x] AUDIT03 执行 P3：二次拆分 `c05-scene.ts`、`forces-panel.ts`、`graticule-panel.ts`、`blocks-panel.ts` 至 1,000 行以内。（2026-12-25：分别拆出 `packages/chemistry/src/c05-parts.ts`、`packages/physics/src/forces-styles.ts`、`packages/geography/src/graticule-styles.ts`、`packages/math/src/blocks-styles.ts`，拆分后行数降至 `967` / `994` / `982` / `943` 行；`pnpm verify` 8 文件全量门禁通过，含 ESLint、构建、4 份离线包、`227` 单测与浏览器回归、打包及宿主验证，仅受本轮未单独做视觉截图抽检限制。）
- [x] HOME10 2026-12-25 修复首页视听、光束、详情一致与导览平滑度并输出[组件样式与功能优化计划](component-audit-plan.md)：1) 全局用户手势解锁 Web Audio 并提高空间音效增益与参考距离（`equalpower` 立体声 + 变化阈值节流）；2) 对齐 `phy-optics` 立体光束锥至真实光源/透镜/像点并同步首页与详情页 `objectDistance=20, objectHeight=4` 及当前 `focalLength`；3) 降低自动导览相机跟踪刚度并移除切换展区时冗余 `shadowMap.needsUpdate` 与后排化学阴影，消除卡顿。定向 ESLint、227 项单测、全库浏览器、`pack:it` 与 `test:host`（2D/3D）全部通过；未测实体大屏与持续硬件帧率。
- [x] HOME09 2026-12-25 首页 3D 视听升级：在中央光具座新增自定义 GLSL 立体光学光束着色器（随 10/12/15 cm 焦距实时聚散并带光脉冲动画），在中央板岩地面新增零额外渲染通道的高光泽微反射质感与屏幕投影光斑；新增零外部依赖 3D 空间机械音效（[museum-audio.ts](file:///c:/Users/name/.gemini/antigravity/scratch/edu-components/museum-audio.ts) Web Audio HRTF）与 EduBot 停靠语音播报/OLED 声纹波浪联动，顶栏新增空间音效开关。定向 ESLint、227 项单测、全库浏览器回归、`pack:it` 与 `test:host`（2D/3D）全部通过；未测实体大屏与持续硬件帧率。
- [x] HOME08 2026-12-25 在原 3D 科学教室场景（`museum-stage.ts`、`museum-3d.ts`、`museum-avatar.ts`、`main.ts`、`index.html`）内扩大空间尺度并丰富元素与漫游体验：教室扩展至 56m×48m、前墙与智慧大屏后移至 `z=-14.8`、侧墙外扩至 `±22.4`、展品过道拉宽至 4–6m 并优化自动导览（切换为跟随 EduBot 机器人的第一人称巡航视角，到达每个设备台前停留 6s 并自动开启对应设备默认演示）；默认进站视角与重置视角采用最大全景视距（54° FOV、位置 `(-1.0, 4.6, 18.8)`）；新增学科地面导向灯带、右侧层架实验标本、角落绿植，并将智慧大屏左右两侧元素周期表/科学定律挂板升级为实时动态屏幕（原子电子轨道脉冲 + 相位谐波矢量动画）；漫游支持 `Shift` 快走、点击地面走动、滚轮无缝切换第一/第三人称与靠近按 `E` 聚焦。定向 ESLint、227 项单测、全库浏览器、`pack:it` 与 `test:host`（2D/3D）全部通过；未测实体大屏与持续硬件帧率。
- [x] PARK00 2026-12-25 补齐展示站 64 个组件入口（将 `edu-scatter`、`edu-record-table` 接入 `main.ts`、`lesson.ts` 与 `index.html`，同步更新 `tests/browser.mjs` 学科统计与 `tests/qa.mjs` 颜色格式归一化，227 项单测、全库浏览器、`pack:it` 与 `test:host` 通过）。

- [x] HOME07 2026-12-24 3D 科学教室新增精致工业风陪伴机器人 **EduBot** 漫游与零穿模碰撞系统（`museum-avatar.ts`）。以 `LatheGeometry` 陶瓷白清漆机身、深钛灰伺服关节、拉丝铝耳部旋钮与双传感天线、实时动态 OLED 表情面罩（自然眨眼、方向注视、点击挥手 `^ ^` 微笑）、胸口遥测屏、背部三格电量包、左手全息环与磁浮推进光环底盘构建约 1.42m 精致机器人；内置全教室实验台/讲台/墙体 AABB + 圆形精确碰撞盒推离与正交过道巡航路径，彻底杜绝穿模，支持自主巡游讲解与「漫游」第三人称 WASD 流畅操控。
- [x] HOME06 2026-12-24 官网 3D 场景重构为“温润现代科学教室 + 正中央超大 2D 教学智慧大屏”。保持全屏沉浸 3D 场景，重构 `museum-stage.ts` 为深灰板岩 + 暖木声学护墙板 + 讲台 + 玻璃器材柜 + 元素周期表/核心定律挂板 + 窗格天光与暖白线性吊灯；在 `museum-3d.ts` 正前方主墙嵌入 9.4m 超大实时动态 2D 智慧大屏（1024×540 CanvasTexture 实时驱动信号数字化、函数切线、排序步进、辛普森悖论、热平衡、气候图 6 大 2D 频道，支持点击大屏推近特写、右侧面板切换频道并一键进入对应 2D 实验台），前景与两侧保留 14 项真实 3D 学科实验台，彻底填满视觉中心并统一 2D + 3D 全学科教学组件库定位。
- [x] HOME05 2026-12-24 官网视觉审美、交互与内容全面升级（P0–P2）。统一全站暗色科学剧场设计令牌（首页/组件目录抽屉/详情页/弹窗视觉贯通），修复左侧章节导航磨砂底衬对比度、底部 14 项展品指示条防溢出与悬浮预览、化学卡片 16:10 缩略图与长标签单行截断、化学 3D 详情页右侧参数栏裁切与暗色适配；实现真实「影院暗色 / 课堂浅色」主题切换、全展品右侧快捷演练速率调节（0.5×/1.0×/2.0×）与探究提示、跨展区切换首展品精准居中构图、顶栏「文档中心」入口、详情页学段/依赖元信息徽章及三标签接入代码栏（ESM / npm / AI 提示词），同步修正抽屉动态计数（62 实验台）与使用指南文案。
- [x] REL05 2026-12-24 独立 `@cleverfengliang/core` 首发与七包全量发布（含 `HF15` 转正）。`@cleverfengliang/core@0.1.0`、`it@0.3.0`、`math@0.2.2`、`physics@0.3.0`、`tech@0.1.2`、`chemistry@0.1.3`、`science@0.1.2`、`geography@0.2.0` 已全部发布至 `npmjs.org`（账号 `cleverfengliang`），57 个标签全部转为公开；`README.md` 与 `manifest.json` 已同步。
- [x] GOV01 2026-12-24 工程化与合规基线治理（阶段一）。补齐根目录 MIT `LICENSE` 与根包及 7 个子包 `package.json` 的 `license` 字段，打包脚本 `pack.mjs` / `pack-it.mjs` 自动打入 `LICENSE`；新增 `pnpm test:unit` 与 `.github/workflows/ci.yml`，并在 `deploy-pages.yml` 部署前强制执行 `tsc --noEmit`、`sync-core.mjs --check` 与 `pnpm test:unit`；`tests/browser.mjs` 支持 `EDU_BROWSER_CHANNEL` / `CI` 回退 Playwright Chromium；同步修正 `README.md` 组件计数、测试命令与七包补丁版本（`it`/`math`/`physics` `0.2.1`、`chemistry` `0.1.2`、`tech`/`science`/`geography` `0.1.1`），并打包验证。
- [x] GOV02 2026-12-24 超大面板文件拆分与公共模块收口。将 `packages/core` 独立为 `@cleverfengliang/core@0.1.0` 并移除 6 个包 24 份 `src/core-*.ts` 副本，`sync-core.mjs --check` 与 `tests/standard.mjs` 校验零副本并纳入 `chemistry` 清单检查；拆出 `foodweb-panel.ts`、`seasons-panel.ts`、`transform-panel.ts`、`c04-scene.ts`、`heat-panel.ts`、`contour-panel.ts` 的样式/布局/渲染/几何子模块（`packages/` 总行数 76,179→64,569，已无 >1,500 行文件）；`.github/workflows/ci.yml` 新增 Playwright Chromium 无头回归与宿主冒烟任务。`tsc --noEmit`、220 项单测、`pnpm build` 与 `test:host`（Chrome）通过。
- [x] GOV03 2026-12-24 仓库图片瘦身治理。将 `docs/` 下 240 张历史验收截图（68.92 MB 归档包）迁移至 GitHub Release [docs-screenshots-2026-12](https://github.com/fefl-ai/edu-components/releases/tag/docs-screenshots-2026-12)，仅保留 `README.md` 与展示站引用的 13 张核心封面/预览图；配置 `.gitignore` 忽略 `.DS_Store` 及临时截图目录。工作区 `docs/` 体积由 76 MB 降至 6 MB 以内。
- [x] GOV04 2026-12-24 学科深度扩充与发布。`science` 新增 `edu-sci-circuit`、`edu-sci-shadow`（升版 `0.2.0`），`tech` 新增 `edu-tech-system`、`edu-tech-control`（升版 `0.2.0`），`geography` 新增 `edu-geo-climate`、`edu-geo-wind`、`edu-geo-plate`（升版 `0.3.0`）；全部 7 件新组件接入 `main.ts` 画廊（64 标签 / 62 入口）、`edukit.zip` 并发布至 `npmjs.org`，227 项单测与 23 例宿主冒烟通过（教材印次与课堂试讲按用户指令忽略）。
- [x] GOV05 2026-12-24 清理 `packages/it/src` 存量技术债。将全部 21 处裸 `setTimeout` 迁移至 `PlaybackController`（`@cleverfengliang/core/playback`），并将 29 个文件中全部 457 处硬编码 `#hex` 颜色替换为 `--_edu-*` 语义令牌（同步为 16 个 `withErrorCard(LitElement)` 面板接入 `eduThemeVars` 以支持 dark/light/projector 三主题）。`tests/standard.mjs` 中 `it` 的 `maxTimers` 与 `maxHex` 棘轮均已收紧至 `0`。`tsc --noEmit`、227 项单测、`pnpm build`、`pack:it` 与 `test:host`（Chrome 2D/3D）全部通过。

- [x] HOME04 2026-12-24 将规整展厅升级为“暗色科学剧场”。完成非对称电影构图、七类学科专属装置、导演视角/漫游、可暂停自动导览与 10/12/15 cm 真实光学焦距控制；后排化学按需展开，光学近景消除透镜与地球仪轮廓冲突。主线集成两个子代理的场景装置与界面成果，保留 HOME03 校正。[设计约定](home-redesign/theater-design.md)、[实拍与验收](home-redesign/README.md)。首屏绘制调用 1573→351，机械关节、包裹与灯效保持有效；三档桌面、键盘、暂停、减弱动态、导览中断、详情原项返回、219 项测试、全库浏览器、构建、打包及独立宿主通过。未测实体大屏和持续硬件帧率，未提交或推送。

- [x] HOME03 2026-12-24 校正暗色首页正向构图。移除中央光具座及展台额外偏转 0.28 rad，主展台朝向与相机滚转均为 0，保留两侧展品朝向中央的空间层次。[校正前后实拍与验收](home-redesign/README.md)。构图断言、14 件展品与筛选/缩放/全屏/详情返回、三档桌面视口通过；画布非暗像素 72.41%，连续帧有真实动态变化。定向 ESLint、构建、219 项测试、全库浏览器、打包及独立宿主通过。未测实体大屏与持续硬件帧率，未提交或推送。

- [x] SKILL05 2026-12-24 Skill 主动从公共 npm 读取七学科最新包清单、版本、导出及 peer 声明，按教学目标推荐并默认协助在目标宿主安装。已验证七包在线发现、2D 无 Three.js 和 3D 按 peer 安装的独立宿主流程。自定义 3D 衔接锁定版 3dviz-pro-max，覆盖科学建模、器材、交互和多视角验收。定向 ESLint、219 项测试、浏览器、打包、独立宿主与 Skill 格式校验通过；推荐准确率和自定义 3D 产出尚未做模型实测。

- [x] SKILL04 2026-12-24 Skill 与组件发布解耦。统一指南按宿主已安装包读取标签、示例和契约，兼容化学数组清单。学科 Skill 改为接入入口，移除静态目录与逐标签同步门禁。用同一份解压脚本读取七个已发布包，并用模拟宿主验证升级后发现新标签。定向 ESLint、219 项自动化测试、浏览器、打包、独立宿主及 Skill 格式校验通过。模型选件实测待评。

- [x] HOME02 2026-12-24 按用户确认的[暗色科技风设计稿](home-redesign/scene-concept-v2-dark.png)重做官网首页。以真实光具座替换中央装饰雕塑，重排物理、信息科技、通用技术、化学与地理展品；新增地理地球仪入口，美术馆由 13 件扩至 14 件。导航、展台铭牌和底部控制坞按稿还原，接通重置视角、缩放与全屏。[实拍与验收](home-redesign/README.md)。定向 ESLint、构建、212 项测试、全库浏览器回归、IT 打包及 2D/3D 独立宿主通过。未测实体大屏与持续硬件帧率。
- [x] HF15 2026-12-24 扩充 2D / 3D 组件族。新增 `edu-recursion`、`edu-phy-wave`、`edu-phy-forces`、`edu-geo-seasons`，画廊 51→55 入口，工作区 manifest 53→57 标签。四件均有可复算反例、严格契约、交互/演示、受控快照和课堂回放；3D 两件提供 2D 回退。[规格与实拍](hf15/README.md)。219 项测试、全库浏览器与课堂三档尺寸、16 个干净宿主冒烟、完整 verify 通过。公开 edukit 仍为 53 个已发布标签，未发布或推送；未测实体大屏与持续硬件帧率。
- [x] REL04 2026-12-24 五包发布与 Skill 转正。math 0.2.0（6 标签）、physics 0.2.0（5 标签）、chemistry 0.1.1（精修补丁）、science 0.1.0（2 标签首发）、geography 0.1.0（2 标签首发）发布至 npmjs.org（账号 cleverfengliang）。10 个新标签由工作区标记转为公开，edukit 重建为 7 参考 53 标签，README/技能说明/展示站文案同步为已发布。发布前 13 例干净宿主冒烟通过。

- [x] HF14 2026-12-24 义务教育 C 批并行开发。三路子代理完成数学积木三视图 `edu-math-blocks`（内嵌 3D，three 可选）、地理等高线剖面 `edu-geo-contour` 与经纬网 `edu-geo-graticule`（新建 `@cleverfengliang/geography` 包，[规格](specs/compulsory-c.md)）、科学食物网 `edu-sci-foodweb`。主线统一集成画廊 51 入口、地理学科筛选、课堂三档视口、Skill 工作区标记与六条本地包 13 例宿主冒烟。[实拍与验收](hf14/README.md)。212 项自动化测试、浏览器回归、打包与宿主通过。未测实体大屏与硬件帧率。

- [x] HF13 2026-12-24 义务教育 B 批并行开发。四路子代理完成数学方格变换 `edu-math-transform`、物理浮力 `edu-phy-buoyancy`、小学科学热传递 `edu-sci-heat`（新建 `@cleverfengliang/science` 包，[规格](specs/science-v1.md)），化学 C01 精修与 C04/C05 合批（绘制调用 182→132、190→143）。主线统一集成画廊 47 入口、科学学科筛选、课堂三档视口、Skill 工作区标记与五条本地包宿主冒烟。[实拍与验收](hf13/README.md)。191 项自动化测试、浏览器回归、打包与宿主通过。未测实体大屏与硬件帧率。

- [x] HF12 2026-12-24 义务教育首批并行开发。五路子代理并行完成化学 C02–C08 精修（电解器刻度与极性、燃烧罩体与氧流、天平刻度盘、集气装置细节、试管双壁与独立变色、滴管停靠与羽流、过滤三靠接触基准），新增小学数学分数条 `edu-math-fraction` 与初中物理杠杆 `edu-phy-lever`，画廊 44 个入口。[实拍与验收](hf12/README.md)，[义务教育扩展调研与后续批次](textbooks/compulsory.md)。定向 ESLint、构建、170 项自动化测试、浏览器回归、IT 打包与独立宿主通过。未测实体大屏亮度与硬件帧率。

- [x] HF11 2026-12-24 三维教具精修。修正 C01 液位和杯口、光具座刻度和指针、结构取景和斜撑，统一共享舞台标签避让和提示图标。支持范围明确为 PC 和大屏。[14 张实拍与限制](hf11/README.md)。定向 ESLint、构建、136 项自动化测试、浏览器回归、IT 打包与独立宿主通过。未测实体大屏与硬件性能。

- [x] SKILL03 2026-12-24 引入项目级 3dviz-pro-max（d077e0e，MIT），AGENTS.md 限定为 3D 开发辅助。上游 805 文件仅 fence-run.js 移除未使用的 part 导入。桥梁荷载检索与解析、53 文件定向 ESLint、构建、内核、浏览器、本地打包和独立宿主通过。已查 edukit.zip 与 IT tgz 均不含技能。未修改组件，未评测画质。

- [x] HF03 三件三维教具去镜面反光与交互合理性修复。2026-12-23 完成。透镜光屏改为独立器材（可拖动、离焦弥散光斑、一键找像），分拣机补抓取前判定与原因反馈，K 近邻补完整票数与近邻编号；暗色 bloom 降强度提阈值，透镜玻璃改半透明无折射。[实拍与说明](hf03/README.md)。定向 ESLint、构建、62 项内核及浏览器回归、本地打包和独立宿主通过。真实课堂设备帧率未测。

- [x] HF02 三件三维教具材质与灯光打磨。2026-12-23 完成透镜光具座、分拣机和 K 近邻的材质、布光与细节更新。[离线实拍对照](hf02/README.md)。定向 ESLint、构建、内核及浏览器回归、本地打包和独立宿主通过。真实课堂设备帧率未测。

- [x] HF01 免费工具链三维标杆。透镜光具座、关节臂分拣、K 近邻仪表。[实拍及操作](hf01/README.md)。

- [x] WEB01 组件展示站。8 个独立入口、分类搜索、真实交互、示例和离线验证。

- [x] A01 信号类型、混叠、周期重建与精确测量。入口 packages/it/src/kernels.ts 和 index.ts。验证同采样序列与误差、临界频率及模式一致性。
- [x] A02 提取独立波形观察器。入口 packages/it/src/index.ts。支持直接点选和拖动样点、键盘步进、取消手势与演示回放。验证双实例不串扰，受控回写无重复事件。
- [x] UI01 从 base.ts 提取可单独注册的参数控制与播放控件，保留原生可访问性，验证暂停、末帧、重挂及受控延迟。
- [x] E01 从 kernels.ts 的 expression 扩展受限表达式树、求值顺序、类型错误与快照，禁止执行任意脚本。
- [x] G01 基于 E01 复用条件节点，验证短路与互斥分支，覆盖阈值相等和跳过路径。
- [x] H01 共用轨迹模型，验证嵌套循环变量生命周期、回退及输出，补 while 步数限制。
- [x] Q01 按 docs/fidelity.md 核定设备参考、授权、尺寸、精度与运动边界，再拆分机构、传感器和碰撞验证。无依据不得标实物复刻。
- [x] QA01 完成统一输入契约、8 件 JSON Schema、Q 材质槽、资源销毁与干净宿主本地 tarball 安装验证。
- [x] QA02 真机多触点、核显持续性能与长时间内存证据。已按用户决定豁免（无目标触控/核显设备，以常规桌面浏览器回归为准）。
- [x] REL01 正式 npm 发布、版本锁定与 Skill 选件评测。已于 `2026-12-18` 发布 `@cleverfengliang/it@0.1.0` 至 npmjs.org，并生成用户侧 Skill [edu-it](../.agents/skills/edu-it/SKILL.md)。

## 下一阶段：数据与算法组件复用建设

阶段目标：暂不发布，先本地建设完中小学信息学科的完整组件族后再统一进入真机实测与发布。先以 O 验证可复用的数据选择、坐标尺度、聚合和记录回查基础件，再让 M、L、N、K、I 复用；随后按程序执行与媒体编码（C、F、D、B、R）、算法与数据结构（S、T）、网络/物联网/信息安全/硬件与推理（U、V、W、P、X）分簇推进。各组件对应教材内容与推荐触发条件见 [教材调研与组件映射总览](textbooks/README.md)。每项都先冻结数据规模、专业判据和拆分理由，再实现内核、交互、演示、契约、展示入口与离线回归。每完成一簇运行 `pnpm pack:it && pnpm test:host` 复核契约与依赖隔离；未完成真机验收的组件保持“本地候选”，不得进入发布 Skill。

- [x] O00 冻结 O 联动可视分析台的组件卡、内置数据集、记录 Schema、选择状态与拆分边界。验收：至少覆盖分类筛选、矩形刷选、坐标尺度切换、聚合柱、记录表和双向定位；明确哪些交互必须作为原子件公开，哪些只有在第二个消费者出现后再提取。
- [x] O01 实现 O 的纯函数内核。验收：线性与对数坐标可逆、刷选边界包含规则固定、筛选与刷选依次组合、聚合总数等于匹配记录数、清空后恢复全量；覆盖空结果、重复值和极值。
- [x] O02 实现可复用刷选散点基础件与记录表基础件。验收：散点支持键盘步进或等价可达操作、指针取消恢复、单次刷选只提交一次事务；记录表行选择与散点通过稳定记录 ID 双向索引，两个实例不串扰。
- [x] O03 组合交付 edu-linked-analysis。验收：交互与演示模式共用同一内核，刷选、分类筛选、线性/对数切换、柱状聚合和记录回查保持同帧一致；受控回写、重置、销毁重挂和旧任务过期处理通过。
- [x] O04 接入展示站、统一契约、本地包和宿主验证。验收：第 9 个独立入口可直达，JSON Schema、TS 类型、2D 依赖树、离线预览及 Edge 全链路通过；更新组件使用卡，不加入发布 Skill。
- [x] M01 基于 O 的散点与选择事务实现 M 确定性聚类实验台。验收：单簇 0、4 的新中心为 2，空簇处理固定，中心拖动和标签编辑可回退，交互与演示结果一致；记录第二次复用后原子件接口是否需要调整。
- [x] L01 实现 L 关联规则探针。验收：10 笔记录中同时含甲、乙的 3 笔显示支持度 30%，含甲的 4 笔使“甲推乙”置信度为 75%，分母与筛选路径始终可见；与 O 共用记录选择模型。
- [x] N01 实现 N 分类边界实验台。验收：三近邻两甲一乙判甲，平票规则可查，移动样本、标签或制造训练集样本偏见后预测区与距离层同步；与 O、M 共用散点坐标与选择能力。
- [x] K01 实现 K 记录清洗与溯源台。验收：缺失填充、去重保留全部来源 ID、字段类型切换后前导零变化可对照、脱敏导出不含原值；复用 O02 记录表基础件并复查表格接口。
- [x] I01 实现 I 数据流与采样偏差台。验收：无积压结束时输入总数等于保留与丢弃之和，偏置采样导致分布偏移可复算；复用 O 的聚合柱视图。
- [x] C01 实现 C 路径搜索台。验收：直达 9、经停 3+4 时选 7，断路明确不可达；非负权校验、边权编辑、松弛步骤和最短路径回溯一致，禁止负权输入；沉淀可编辑节点-边图画布候选视图。
- [x] F01 实现 F 顺序执行台。验收：输入消费、字符串拼接、数值相加、行指针和输出历史可逐步回退，回退后输出不重复；复用 E 的执行轨迹外壳并稳定行步进与变量快照接口。
- [x] D01 实现 D 流程图执行器。验收：缺少判断出口时定位具体节点，变量与分支轨迹可单步回退，循环达到上限可停止；复用 C01 图画布与 F01/E 执行轨迹，不复用任意脚本执行。
- [x] B01 实现 B 媒体编码检查器。验收：UTF-8 的“中”占 3 字节且不能按单字节解码，支持 1-bit 黑白点阵与彩色位图分辨率/位深字节检查，位格、字节和区域选择同步；像素与字符适配器分开，无法从输入证明的编码结果明确报错不放宽；沉淀位格/字节视图。
- [x] R01 实现 R 二进制与校验码实验台。验收：8421 位权开关与十/二/十六进制同步，支持奇偶校验、校验位及点阵纠错遮挡示意，翻转 1 位必报错、翻转 2 位演示漏检反例；复用 B01 位格/字节视图。
- [x] S01 实现 S 排序与查找步进器。验收：对比冒泡/选择/插入与顺序/二分查找，高亮比较与交换对并统计次数；长度 8 数组二分最多 4 次比较，有序数组插入排序比较次数显著低于选择排序。
- [x] T01 实现 T 线性结构与二叉树操作台。验收：覆盖栈、队列、链表指针重连与二叉树前/中/后/层序遍历；栈空/满操作报错且状态不变，链表先改前驱导致断链丢节点反例可观察；复用 S01 元素槽位与游标。
- [x] U01 实现 U 网络分包与路由转发台。验收：覆盖 DNS 域名分级解析、子网掩码同网段判断、路由表与 MTU 编辑，观察分包编号、多跳查表转发、TTL 归零丢包与重传；复用 C01 节点-边图画布。
- [x] V01 实现 V 过程与控制（物联网闭环）仿真台。验收：支持开环控制与闭环控制切换对比，呈现环境量→采样→阈值/滞回比较→执行器→反馈闭环，无滞回临界抖动与开启滞回后动作次数可复算；复用 A02 波形视图。
- [x] W01 实现 W 密码与数字安全实验台。验收：覆盖密码强度与穷举复杂度估算、凯撒替代、简化对称/非对称加解密与摘要雪崩、中间人篡改验签失败；仅用公钥无法解开公钥密文；不重复 K01 数据脱敏。
- [x] P01 实现 P 领域问答与规则推理追踪器。验收：改写问句追踪知识规则匹配、证据高亮与反例失效条件，无匹配时明确拒答并标明规则模拟；与 N01 形成符号推理与统计学习对照。
- [x] X01 实现 X 逻辑门与指令执行示意台。验收：支持与/或/非/异或门真值表与电平传播、半加器进位演示，以及冯·诺依曼取指-译码-执行周期步进回退；不重复 G01 高级语言短路语义。

执行顺序固定为：阶段一（O00 → O04 → M01 → L01 → N01 → K01 → I01）→ 阶段二（C01 → F01 → D01 → B01 → R01）→ 阶段三（S01 → T01）→ 阶段四（U01 → V01 → W01 → P01 → X01）。O 阶段结束后先复查基础件边界；每当基础件出现第二个消费者并暴露出接口问题时，回到对应基础件补测试和兼容迁移，再继续后续组件。每簇收尾运行一次 `pnpm pack:it && pnpm test:host`。

## 阶段 D：视觉质感、动效与课堂模式升级

阶段目标：围绕“老师愿意直接拿来上课”全面升级 26 个组件的视觉层级、过程动效与课堂可用性，完成后发布 `0.2.0`。先建设设计系统底座（`D1`），随后重做 3 个标杆试点（排序、网络、逻辑门/CPU）供评审，确认方向后再批量推广至其余组件与首页。

- [x] D1 设计系统底座（`packages/it/src/tokens.ts`）：抽取语义色、字号阶梯、圆角、阴影与动效时长/缓动 `--edu-*` 变量（兼容亮色/深色/投影高对比），沉淀分组工具栏、分段按钮、统一滑块、状态横幅、图例与步进条样式，遵守 `prefers-reduced-motion`。
- [x] D2-P1 试点重做 `edu-sort-search`：高度条可视化、交换弧线跳跃/FLIP 过渡、比较对脉冲、二分排除区间淡出与完成波浪，接入分组工具栏与图例。
- [x] D2-P2 试点重做 `edu-network`：修复节点文字溢出与画布上下留白，统一滑块与链路命名，增加分片数据包沿链路飞行与丢包动效、图例。
- [x] D2-P3 试点重做 `edu-logic-cpu`：补齐 AND/OR/NOT/XOR/半加器门电路符号与电平导线流动动画，以及取指-译码-执行 CPU 部件框图与总线数据流动画。
- [x] DEPLOY01 GitHub Pages 发布：主站根路径部署 Vite 3D 组件长廊，`/docs/` 部署文档中心与研发进度看板；GitHub Actions 在 `main` 更新后自动构建并发布。
- [x] D2-ALL 动效推广与展示站细节修复：按自主提质计划先解决窄屏溢出与五个标杆课堂体验，再将设计系统与过程动效推广至其余 23 个组件（含二进制 3D 翻转/高亮、路径光点松弛、波形采样落点等），并修复首页页脚计数与离散波形分段按钮。
- [x] QFIVE 五个标杆按计算轨迹设置预测、揭晓、复盘，核验关键步骤和最终结果。
- [x] QCLASS 五个标杆课堂实验（排序、网络、CPU、KNN、波形），验证快捷键、暂停提问、退出清理。
- [x] QAUDIT 全库小屏及投影回归，核对契约说明；课堂试用与真实投影另记。
- [x] QLESSON 其余 21 个画廊实验逐项补齐引导问题、例题与快捷键回归。
- [x] D3 课堂模式后续验收（画廊全库已接入，仍需按知识事件细化暂停点与核验教材来源）：一键全屏、大字号投影适配、翻页笔快捷键（空格/方向键）、步骤讲解提词卡、关键步提问暂停点与教材例题一键预设。
- [x] D4 获客展示与 `0.2.0` 发布（已按品牌竞调调整为轻量浏览站定位）：首页精彩片段轮播/卡片悬停预览、按学段筛选（已完成），移除手动 PPT 链接/嵌入代码拼装，收尾转入阶段 E。

## 阶段 E：AI Skill 生态与 0.2.x 质量深化

阶段目标：按 [新一轮发展方案](plan-v2.md) 围绕“专业内核 + 严格契约 + `edu-it` Skill”核心护城河推进，精简官网浏览定位、同步升级并发布 `@cleverfengliang/it@0.2.0`，再补齐端到端微课示例、多教材映射、Skill 选件评测与离线交付。

- [x] WEB02 官网浏览定位精简：移除详情页「复制 PPT 链接」按钮及相关事件代码，保留分类、学段筛选、主题/课堂预览与简明 Skill 入口说明，通过桌面与窄屏回归。
- [x] SK01 升级 `edu-it` Skill 至 `0.2.0` 规格：对齐设计系统主题（`dark`/`light`/`projector`）、26 个实验教材来源索引、反例触发词、推荐默认例题参数与宿主集成边界（暂不改写未发布版本号前标注待发布）。
- [x] REL02 发布 `@cleverfengliang/it@0.2.0`：已于 `2026-12-21` 发布至 `https://registry.npmjs.org/`（`152.6 kB`，152 文件，含 `manifest.json`、28 份 schema、`core-*.js` 与 `scenes-3d.js`），Skill 已同步至 `0.2.0`。
- [x] DM01 端到端微课示例：产出 2–3 个由 AI + `edu-it` Skill 集成的单页微课 Demo（采样与混叠、网络分包与 TTL、查找对比），支持离线预览。
- [x] TB01 多教材版本映射扩展与核验：在粤教必修1基础上补充主流版本（人教/教科/苏科等）章节号与术语对照，未核验项显式标注。
- [x] EV01 建立 `edu-it` Skill 选件评测集：沉淀 15–20 条真实教师中文提示词用例与可复核校验，覆盖选件准确率、契约通过率、反例覆盖率与可运行率。
- [x] OF01 离线单文件课件模板与宿主分发说明：验证无网/无 Node 环境下 `file://` 双击可运行 2D 交互组件。
- [x] XS01 跨学科扩展可行性评估：仅在 `0.2.x` 稳定与 Skill 评测达标后，评估第二个学科（物理/数学）的切入边界。

## 阶段 F：第二学科建设——初中/高中数学（`@cleverfengliang/math`）

阶段目标：按 `XS01` 评估结论开启第二学科独立包 `@cleverfengliang/math`（`packages/math`），保持与 `@cleverfengliang/it` 严格隔离、零 Three.js 依赖，覆盖大数定律与抽样偏差、辛普森悖论、函数参数变换与切线极值三大高频反例场景。

- [x] MTH00 冻结数学首批 3 件组件规格与独立分包边界（[docs/specs/math-v1.md](specs/math-v1.md)）：确定 `edu-math-sampling`、`edu-math-simpson`、`edu-math-function` 的契约、反例与零污染分包边界。
- [x] MTH01 建立 `packages/math` 独立包骨架、严格契约（`contracts.ts`）与 3 个可复算纯函数内核（`sampling.ts` / `simpson.ts` / `function.ts`），补齐反例单元测试（`tests/math-kernel.mjs`）并接入 `pnpm test`。
- [x] MTH02 实现 3 个数学 Lit Web Components（`edu-math-sampling` / `edu-math-simpson` / `edu-math-function`），支持 `interactive` / `demo`、深色/亮色/投影主题与 `data-classroom` 投影放大。
- [x] MTH03 产出数学离线微课示例（`examples/math-lessons.*`）、Edge 浏览器回归与独立 `edu-math` Skill（`.agents/skills/edu-math/SKILL.md`）。

## 阶段 G：第三学科建设——高中通用技术（`@cleverfengliang/tech`）

阶段目标：按 `XS01` 评估优先级 #2 开启第三学科独立包 `@cleverfengliang/tech`（`packages/tech`），保持与 `@cleverfengliang/it` 和 `@cleverfengliang/math` 严格隔离、零 Three.js 依赖，覆盖高中通用技术“结构与设计”“流程与设计”核心实验与高频反例。

- [x] TCH00 冻结通用技术首批 2 件组件规格与独立分包边界（[docs/specs/tech-v1.md](specs/tech-v1.md)）：确定 `edu-tech-structure`、`edu-tech-workflow` 的契约、反例与零污染分包边界。
- [x] TCH01 建立 `packages/tech` 独立包骨架、严格契约（`contracts.ts`）与 2 个可复算纯函数内核（`structure.ts` / `workflow.ts`），补齐反例单元测试（`tests/tech-kernel.mjs`）并接入 `pnpm test`。
- [x] TCH02 实现 2 个通用技术 Lit Web Components（`edu-tech-structure` / `edu-tech-workflow`），支持 `interactive` / `demo`、深色/亮色/投影主题与 `data-classroom` 投影放大。
- [x] TCH03 产出通用技术离线微课示例（`examples/tech-lessons.*`）、Edge 断网 `file://` 回归与独立 `edu-tech` Skill（`.agents/skills/edu-tech/SKILL.md`）。
- [x] WEB03 官网多学科接入：将数学（3 件）与通用技术（2 件）接入 3D 画廊（新增第 V 展厅）、目录学科筛选与全库 31 项课堂模式回归。

## 阶段 H：第四学科建设——初中/高中物理（`@cleverfengliang/physics`）

阶段目标：按物理新课标建设独立包 `@cleverfengliang/physics`（`packages/physics`），零 Three.js 依赖、与信息科技/数学/通用技术严格隔离，以“可复算物理内核 + 破除前概念误区反例”为核心差异化。

- [x] PHY00 完成物理教材抽象组件调研（[docs/textbooks/physics.md](textbooks/physics.md)）与首批 3 件规格冻结（[docs/specs/physics-v1.md](specs/physics-v1.md)）：确定运动图像（`edu-phy-kinematics`）、闭合电路动态分析（`edu-phy-circuit`）、透镜成像光路（`edu-phy-optics`）的契约、物理判据与反例。
- [x] PHY01 建立 `packages/physics` 独立包骨架、严格契约（`contracts.ts`）与 3 个可复算纯函数内核（`kinematics.ts` / `circuit.ts` / `optics.ts`），补齐反例单元测试（`tests/physics-kernel.mjs`）并接入 `pnpm test`。
- [x] PHY02 实现 3 个物理 Lit Web Components（`edu-phy-kinematics` / `edu-phy-circuit` / `edu-phy-optics`），支持 `interactive` / `demo`、课堂步进、深色/亮色/投影主题与 `data-classroom` 投影放大。
- [x] PHY03 产出物理离线微课示例（`examples/physics-lessons.*`）、官网多学科接入、Edge 断网回归与独立 `edu-physics` Skill（`.agents/skills/edu-physics/SKILL.md`）。

## 阶段 I：面向 AI 的一致性与扩展标准（UI 审查整改）

阶段目标：以“AI 一次用对、零配置即美观”为准则，消除跨包样式复制、主题不全、报错笼统、缺机器可读清单与播放逻辑各自实现等问题，并以 [组件扩展标准](component-standard.md) + `tests/standard.mjs` 棘轮门禁固化，防止新组件回退。

- [x] UI02 建立 `packages/core` 单一来源（主题令牌、结构化报错、错误卡、播放控制器），由 `scripts/sync-core.mjs` 同步为各包 `src/core-*.ts`；补全 light/projector 主题（舞台、控件底色、主按钮渐变令牌化），`base.ts` Panel 并入统一令牌。
- [x] UI03 四包校验器输出结构化错误（`code/path/message/expected/received/hint`），全部组件接入可见错误卡并 `console.warn`。
- [x] UI04 每个组件提供最小可用 `examples`，生成并校验 `packages/*/manifest.json`（tag、JSON Schema、example），随 IT 包发布。
- [x] UI05 数学/物理/通用技术 8 件组件改用 `PlaybackController`，统一步进节奏。
- [x] UI06 发布《组件扩展标准》与 `tests/standard.mjs` 棘轮检查（core 同步、硬编码颜色基线、裸计时器基线、examples/manifest/Skill 覆盖），更新 4 份 Skill。
- [x] UX01 重做 `edu-math-simpson` 可读性界面（真实医疗场景、按钮 `aria-pressed` 选中态、样本权重占比条、反转徽章、补齐 4 个滑块），同步修复 `kinematics-panel.ts` 与 `workflow-panel.ts` 预设按钮选中态与场景导读（P0 清零），清单见 [readability-audit.md](readability-audit.md)。
- [x] UX02 为 `edu-math-simpson` 接入 Three.js 3D 玻璃量筒与球体倾倒汇合动画（`packages/math/src/simpson-3d.ts`），支持拖拽旋转、滚轮缩放、倾倒动画播放/进度拖动与无 WebGL 优雅降级；`packages/math` 增加可选 `three` peerDependency。
- [x] UX03 共享 3D 舞台底座与数学/物理/通用技术 100% 3D 化：新增 `packages/core/src/core-3d.ts`（`Edu3DStage`），同步至 4 个包；完成 `sampling-3d`、`function-3d`、`kinematics-3d`、`circuit-3d`、`optics-3d`、`structure-3d`、`workflow-3d` 共 7 个 3D 舞台与 2D/3D 一键切换。
- [x] UX04 信息科技包（`packages/it`）剩余 25 件 2D 组件 3D 化：新增独立子路径 `packages/it/src/scenes-3d.ts`（`@cleverfengliang/it/scenes-3d`），基于 `Edu3DStage` 为全部 25 件 2D 组件提供专属 3D 动效与交互，在展示站按需动态加载并保持 2D 宿主零 Three.js 依赖。

## 阶段 J：3D 舞台 v2 重构（[设计规格](specs/3d-v2.md)）

阶段目标：把 3D 从“能转的模型”升级为“精密教具”：两套主题（深色默认 / 浅色教科书）、材质分级、环境光与阴影、Bloom、DOM 标签、弹簧 tween、直接操控与视角预设。先做底座和 optics 标杆，确认后再批量迁移。

- [x] R1 底座渲染：新色板、环境贴图、阴影、shader 地面、Bloom 加自动降级、按需渲染。
- [x] R2 弹簧 tween、视角飞行与入场、reduced-motion。
- [x] R3 DOM 标签 v2（引线、避让、级别）和舞台浮层控件。
- [x] R4 交互层：悬停高亮、约束拖拽回写、键盘。
- [x] R6a optics 标杆场景按设计稿重做（build once + update）。
- [x] R5 其余面板去掉旧的 3D 工具条，改接浮层控件和 2D 切换。
- [x] R6b circuit、workflow 按设计稿重做。
- [x] R6c kinematics / function / sampling / structure / simpson 迁移。
- [x] R6d IT 25 个 builder 改用新工具集。

## 阶段 K：3D 质感与交互推广（[复盘与验收清单](retrospective-3d.md)）

- [x] HOME01 官网统一为 3D 科学美术馆。2026-12-23 完成。移除长廊/沙盘/三模式切换与展台弹窗，首页仅保留全屏美术馆；展品收敛为 13 项真实 3D 模型（物理 3、分拣 1、结构 1、化学 8），化学北厅以开放式展台陈列真实实验场景（懒加载 c01–c08 场景并按 9 秒进度循环驱动）；底部控制坞提供展区筛选、展品轨道、上一个/下一个与一键进入实验台，3D 点选与轨道双向同步；保留 Index 全库目录与详情入口。铭牌叠加层移出 #museum-canvas 使渲染器画布唯一。定向 ESLint、tsc、构建、内核与浏览器回归、打包与宿主通过；移动端 375 无横向溢出。真机触控未测。
- [x] SKILL01 五学科 Skill 同步与市场化。2026-12-23 完成。按 HF10 收敛后事实修正 edu-math（纯 2D）、edu-physics（3 件 3D，three 可选 peer）、edu-tech（仅结构 3D）的 3D 与依赖描述；更新 edu-it 0.2.0 已发布说明与测试计数；新增 edu-chemistry（8 件 3D 实验台、教材映射、反例索引、输入约定与安全边界）。打包 5 个技能 zip，撰写 [技能市场说明](skill-marketplace.md)，重写 README 以真实截图展示最炫酷组件。standard/skill-eval 9 项通过。
- [x] REL03 四学科包公网发布与推送。2026-12-23 完成。新增泛化打包 [pack.mjs](../scripts/pack.mjs) 与发布前宿主冒烟 [host-smoke.mjs](../scripts/host-smoke.mjs)；修复物理包未声明 three-bvh-csg 依赖、数学包剔除未使用 core-3d 死代码。math/physics/tech/chemistry 各 0.1.0 发布至 npmjs.org，干净宿主安装+挂载零报错；Skill/README/技能说明同步为已发布并重打 zip，推送远程。
- [x] SKILL02 五学科 Skill 整合为单一 `edukit` 包。2026-12-23 完成。新增 [edukit/SKILL.md](../.agents/skills/edukit/SKILL.md)（学科路由、统一契约、44 标签速查、选件硬规则、最小接入）与 `references/{it,math,physics,tech,chemistry}.md`；新增 [build-skill.mjs](../scripts/build-skill.mjs) 从五份学科 Skill 生成参考、校验全部 manifest 标签覆盖并打包；release/skills 仅保留 `edukit.zip`，更新技能市场说明与 README。standard/skill-eval 9 项通过。
- [x] CH03 化学标杆器材定向拖动、吸附反馈和模型精修。
- [x] CH02 化学实验对照、器材操作反馈与质量守恒、集气、过滤场景精修。
- [x] CH01 化学八项实验建模、交互与教学回放，按 [逐件方案](chemistry-plan.md) 验收。
- [x] HF10 3D 必要性收敛。2026-12-23 完成。按 [评估](3d-necessity.md) 移除 29 件平面知识的 3D（IT 25 builder、KNN 3D、数学三件与流程内置 3D），保留 5 件并改进（电路灯丝阈值下暖光、运动学 x-t 背板网格、结构相机收紧）；展示层/美术馆/长廊/沙盘收敛到保留件；scenes-3d deprecated 保兼容（mountIt3DStage 返回 null、IT_3D_TAGS 空）。内核 68 项与全量浏览器/课堂/打包/宿主通过。化学调研 8 件清单与逐件交互/内核/边界见 [chemistry-plan.md](chemistry-plan.md)；效果图已在 CH01 前补齐。

- [x] HF09 内核与快照边界修复。2026-12-23 完成。structure 侧推力力矩判据（G=20 N 文档化）、workflow 拓扑序、sampling domainMax、function 常函数文案、qa-rules hits、stream 逐事件身份、IT 六件自定义数据进 3D（encoding 契约加性 dots、waveform 走 viewSnapshot）。反例先行红灯转绿，内核 69 项与全量回归通过。[边界修复明细](hf-rollout/README.md)。

阶段目标：把 HF03 的材质配方、bloom 参数、交互五问与课堂预算推广到其余 3D 面。每批先写反例与截图三件套，再实现；材质与交互同批审查，需改内核契约的能力单独立项。

- [x] HF04 core 材质工厂与物理 3D。2026-12-23 完成。matGlass 半透明无折射、matObject/matStructure 降档；电路补绕线（漆包线）/滑片/香蕉头/绝缘软线/双电池，运动学补车轮胎面与光电门。[实拍](hf-rollout/README.md)。
- [x] HF05 通用技术 3D。2026-12-23 完成。销轴节点板/地脚/重心投影同内核比例，倾角真实参与几何；流程依赖按 deps、改参原因反馈、时标护板/伸缩工件/磨砂余量。子代理 Laplace。[实拍](hf-rollout/README.md)。
- [x] HF06 数学 3D。2026-12-23 完成。切线尺/触针/斜率三角、切线方向与阈值对齐内核；分箱/双均值尺/来源标签；量筒蚀刻/导流槽/实例化球。子代理 Wegener。[实拍](hf-rollout/README.md)。
- [x] HF07a IT 课堂标杆 3D。2026-12-23 完成。修复 24 舞台无 source 的同步根因与主题残留；binary/sort-search/network/logic-cpu 按设计图精模。子代理 Kierkegaard。[实拍](hf-rollout/README.md)。
- [x] HF07b IT 其余 20 个 builder。2026-12-23 完成。真实数据驱动与材质配方迁移，旋转视角抽查。与 HF07a 同批。[实拍](hf-rollout/README.md)。
- [x] HF08 museum 与 KNN 烟玻璃。2026-12-23 完成。烟玻璃去 transmission；美术馆反射降档、销毁/指针/键盘/插值清理；主线补弹窗异步世代令牌。子代理 Sagan。[实拍](hf-rollout/README.md)。

## 交接历史

- 2026-12-27 · LAB02 完成。[三项新实验](lab02/README.md)支持三维多视角、二维回退、受控回写、重播和课堂演示。曲柄销可直接拖动，磁场演示快照保留初始参数，正方体截面与正投影共用几何内核。目录增至 72 个入口，其中 26 个提供 3D。导览增至 7 条路径、23 步。按组件加载五个学科的面板，目录首次打开才生成卡片，支持多关键词搜索。相对 `d4a2aa2`，首页文档节点从 1,784 降到 396，首页与直达 `#signal` 的解压后脚本量分别减少 4.6% 和 49.6%，脚本请求次数增加。[完整验证](verification.md)已通过，覆盖 31 个改动文件的定向 ESLint、构建、271 项单元测试、72 个组件六档宽度、70 个课堂流程、离线预览与四份离线示例、打包和 2D/3D 宿主。另有 31 个本地安装包独立宿主用例全通过。实测采用 Chromium 软件 WebGL 与模拟视口，未做真机、实体投影或低端 GPU 长时帧率测试。三个新组件为工作区候选，未发布。

- 2026-12-27 · LAB01 完成。数学、通用技术和物理分别新增圆锥展开、齿轮传动、单摆实验，支持交互与演示、3D 多视角、SVG 回退和课堂模式。画廊增至 69 个入口，其中 23 个支持 3D。按需加载学科面板后，本地生产构建中首页及直达 `#signal` 的初始脚本解压后体积较 `9867639` 分别减少 53.5% 与 70.2%，请求次数增加。[完整验证](verification.md)通过，覆盖本轮 29 个文件的定向 ESLint、类型检查与构建、255 项单元测试、全库浏览器回归、WebGL 禁用场景、离线包与 2D/3D 宿主。另行打包并通过 28 个独立宿主用例。齿轮满圈相位与单摆越界快照已补回归测试。未测真机移动浏览器及低端 GPU 长时帧率，未发布 npm。详见[设计、实验与实拍](expansion/README.md)。

- 2026-12-26 · MOBILE01 完成。网站新增 320–430px 竖屏与手机横屏布局：顶栏压缩为单行品牌、短导航和镜头工具；首页展品摘要、舞台控制、底部学科导轨与展品坞分层排布；目录改为单列卡片，课堂模式与使用指南切换为触控文案；月相观察台在窄容器中纵向叠放轨道与地球视角并保留完整月面。竖屏展厅使用 1.25 像素比上限、关闭实时阴影，相机采用 64° 竖屏视角，横屏恢复 54°。`pnpm verify` 通过：定向 ESLint、TypeScript、构建与 4 份离线包、237 项单测、含 320/375/390/844×390 移动断言的全量浏览器与逐组件宽度回归、`pack:it` 与 2D/3D 宿主。限制：未测真机 iOS Safari、Android Chrome、折叠屏虚拟键盘、低端 GPU 长时帧率与双指缩放。

- 2026-12-26 · STUDIO01 完成。以三张图像设计稿与一张界面设计稿为参照，新增月相观察台与直圆柱展开两件工作区候选，精修四季、等高线、电路和首页展项，并把 5 条跨科问题路径共 16 步、本机探索进度、详情回链接入画廊。主线独立复核受控演示与科学边界，修复同步回写只走一帧、`r=0` 被写成串联、月相俯视光线裁切、直立地轴极点地平线矛盾、等高线课堂高度溢出、数学根入口误引入 Three.js 及宿主 Chromium 通道；补齐 11 张 code-native 缩略图。`pnpm verify` 通过：定向 ESLint、TypeScript、构建与 4 份离线包、237 项单测、完整浏览器/三档课堂回归、`pack:it` 与 2D/3D 干净宿主；另跑 25 例本地 tarball 干净宿主冒烟，包含月相离线纹理与圆柱动态舞台。限制：月相采用圆轨道匀速与提亮暗面的教学近似，不预报天区；模型为程序化 Three.js 教学还原，不等同设计稿照片级材质；未发布新候选、未推送远程，实体大屏触控与低端核显长时帧率未测。

- 2026-12-24 · HF15 完成。主线实现递归和机械波内核/组件，两个经用户授权的子 agent 分别实现斜面摩擦与昼夜季节，主线统一复核和集成。递归树/调用栈/伪代码同步，机械波空间图与观察点振动图支持 0°/180° 叠加；斜面提供真实力矢量与静/临界/滑动三态，季节提供固定地轴、受光、南北昼长和直立对照。修复递归树节点重叠、斜面默认取景、递归与季节/斜面课堂高度。`pnpm verify` 全部通过：219 项自动化测试、55 入口浏览器回归、四新组件三档课堂尺寸、IT 29 标签打包与 2D/3D 宿主；另跑 16 个本地包干净宿主冒烟。[9 张组件实拍与课堂证据](hf15/README.md)。新标签保持工作区，不进入公开 edukit。

- 2026-12-24 · HOME02 完成。按用户确认的暗色科技风设计稿重构首页真实 Three.js 场景：中央复用物理包精密光具座与近轴光路，机械臂复用完整分拣模型，新增经纬地球仪，化学继续懒加载；圆形展柜大厅改为深石墨矩形展厅、金属肋与开放展台。顶部导航、当前展品铭牌、底部学科筛选与进度控制坞按稿实现，新增重置/缩放/全屏，美术馆 13→14 件，Index 仍 51 入口。[五张实拍](home-redesign/README.md)覆盖默认、地理近景、缩放及 1366/1920，修复地理机位遮挡。`pnpm verify -- museum-3d.ts main.ts tests/browser.mjs scripts/home02-shots.mjs` 全部通过，未发布或推送。

- 2026-12-24 · REL04 完成。五包发布至 npmjs.org：math/physics 升 0.2.0（新增分数条/方格变换/积木与杠杆/浮力），chemistry 0.1.1（C01–C08 精修补丁），science/geography 首发 0.1.0。公开标签 44→53，edukit 七学科参考。分学科 Skill 去除工作区标记并升版，README、技能市场说明、展示站 footer 与 snippet 文案同步。发布回执确认，registry 元数据传播有延迟。it/tech 无变更保持原版本。

- 2026-12-24 · HF14 完成。按 [义务教育扩展计划](textbooks/compulsory.md) C 批三路并行（数学积木三视图、地理两件、科学食物网），子代理先补反例再实现。主线新建 geography 包骨架与共享脚本接线，统一集成画廊、课堂、Skill 与文档。三件空间内容保留 3D（面板内嵌舞台，不进美术馆），食物网纯 2D。实拍复核压缩经纬网课堂布局，放宽快照往返对已处于默认基线组件的 reset 差异要求。公开 Skill 仍 44 标签，新标签工作区隔离。义务教育 A/B/C 三批扩展至此完成，后续为发布与真机验收阶段。

- 2026-12-24 · HF13 完成。按 [义务教育扩展计划](textbooks/compulsory.md) B 批四路并行（数学方格变换、物理浮力、科学热传递、化学 C01/C04/C05），子代理先补反例再实现。主线新建 science 包骨架与共享脚本接线（sync-core、build-manifest、standard、build-skill、pack、host-smoke），统一集成画廊、课堂、Skill 与文档。实拍复核修复热传递 SVG 命名空间渲染缺陷与 t=0 同温文案，补课堂压缩布局。公开 Skill 仍 44 标签，新标签工作区隔离。C 批（三视图、等高线、经纬网、食物网）为候选路线，未进入开发。

- 2026-12-24 · HF12 完成。按 [义务教育扩展计划](textbooks/compulsory.md) 首批三路并行（化学按 C02–03、C04–05、C06–08 分组，数学分数条、物理杠杆各一路），子代理先补反例再实现，主线统一集成 manifest、画廊、课堂模式与 Skill 工作区标记并重拍对照截图。公开 Skill 仍为 44 个已发布标签，分数条与杠杆作为工作区标签待发布。C08 最大倾倒量等于漏斗容量，超容量溢出在当前参数内不可触发；C05、C04 透明层与重复零件的绘制调用优化留待 HF13。

- 2026-12-23 · SKILL02 完成。将 edu-it/math/physics/tech/chemistry 整合为单一可上传 Skill 包 `edukit`：入口 SKILL.md 提供学科路由、安装与依赖边界、统一契约、44 个组件标签速查、选件硬规则与最小接入示例；references/ 下五份学科详细文档由 scripts/build-skill.mjs 从原分学科 Skill 去除 frontmatter 生成，构建时校验全部 manifest 标签在入口与参考中均有覆盖。release/skills 仅保留 edukit.zip（SKILL.md + references），移除五个分学科 zip；技能市场说明与 README 同步为单一包表述（信息科技组件数按 manifest 更正为 28）。原 edu-* Skill 保留为事实来源与测试依赖；standard/skill-eval 9 项通过。

- 2026-12-23 · REL03 完成。`@cleverfengliang/math`、`physics`、`tech`、`chemistry` 各 `0.1.0` 公开发布至 npmjs.org（账号 cleverfengliang）。新增 scripts/pack.mjs（按导出入口/化学整包编译为 js+d.ts、重写导出、生成 Schema 与 manifest，化学复制数组清单）与 scripts/host-smoke.mjs（干净宿主安装 tarball 并挂载代表组件）。发布前冒烟发现并修复物理包缺 three-bvh-csg 依赖声明、数学包携带未使用 core-3d 死代码（改按导出入口编译）。四包冒烟零报错后发布；五学科 Skill/README/技能市场说明同步为已发布并重打 zip。推送远程 origin/main。

- 2026-12-23 · SKILL01 完成。同步五学科 Skill 至最新组件与 3D 收敛状态：数学纯 2D、物理 3 件 3D、技术仅结构 3D、IT 仅分拣 3D（scenes-3d deprecated），新增 edu-chemistry 覆盖 8 项初中化学 3D 实验（含教材映射与反例索引、红磷/虚拟样品安全边界）。edu-it 头部更新为 0.2.0 已正式发布。产出 dist/skills/edu-{it,math,physics,tech,chemistry}.zip 供技能市场上传，[技能说明](skill-marketplace.md) 介绍套件能力与宿主接入流程；README 重写为图文并茂的组件展示（美术馆首页 + 化学/物理/分拣/结构真实截图）。standard 与 skill-eval 共 9 项通过；教材印次未核验、化学包未公网发布。

- 2026-12-23 · HOME01 完成。官网首页统一为单一 3D 科学美术馆，删除 corridor.ts 与沙盘/长廊/三模式切换、展台点击弹窗及对应 CSS；展品由 15 座（含 10 静态徽标）收敛为 13 项真实 3D 模型，新增化学北厅 8 座开放式展台，复用 packages/chemistry 真实场景（Build 适配为展台 tick，9 秒进度循环，缩放 0.38）。底部玻璃控制坞：展区 tabs（全馆/物理/信息科技/通用技术/化学）、展品轨道（aria-current 选中）、上一个/下一个、进入实验台；3D 点选与轨道双向同步，进入详情返回后选中保持。Index 全库 42 件目录与详情页保留。浏览器反例（13/8 展品、化学筛选、next 选中、enter href、返回保持、375 无溢出）转绿。定向 ESLint、tsc、构建、内核与全量浏览器/课堂、打包与宿主通过；真机触控未测。

- 2026-12-23 · HF10 完成。用户判定多数 3D 只是 2D 换坐标系：逐件评估后移除 29 件、保留 5 件（光具座/分拣/电路/运动学/结构），理由与兼容处理见 [3d-necessity.md](3d-necessity.md)。scenes-3d 由 4605 行缩至 96 行保留 normalize 工具；knn-3d/function-3d/sampling-3d/simpson-3d/workflow-3d 删除；美术馆 10 展座改静态徽标+2D 弹窗；长廊/沙盘改保留件。保留件三处改进落地。化学 8 件调研完成（教材映射标未核验），效果图待图像服务恢复。

- 2026-12-23 · HF09 边界修复完成并提交前置验证。三路子代理按包并行（tech/math/it），主线修 waveform 受控回写隐患（samples 数组误入数值 snapshot，改 viewSnapshot）与 tech-lessons 稳定夹具推力 40→10 N。内核 69 项、全量浏览器与课堂三档、打包与宿主通过；manifest 仅 encoding 加性 dots 变更。

- 2026-12-23 · 全库 3D 推广 HF04–HF08 完成。按标杆流程以既有 model-audit 设计条目与 target.png 为依据（用户纠正：不另生成概念图）。core 材质工厂去折射降清漆；物理/技术/数学/IT 25 builder/美术馆按逐件精模条目升级；修复 IT 舞台同步根因（24 舞台无面板 source）、主题残留、结构倾角/重心与内核不同源、流程弧线不按 deps、数学切线镜像与阈值不一致；电路绕线白团改漆包线介质。子代理四路并行，主线复核修五处类型错误并补弹窗异步令牌。[推广存档与未修边界](hf-rollout/README.md)。定向 ESLint、tsc、构建、62 项内核、全量浏览器与课堂三档、打包与宿主通过；真机帧率未测。

- 2026-12-23 · 三件标杆复盘完成。[复盘与推广方案](retrospective-3d.md) 固化 HF01–HF03 时间线、根因目录（bloom 阈值、transmission smear、HDR 叠加、光屏自动跟随、帧重置、课堂溢出）、单件验收清单与其余 3D 面盘点；阶段 K 队列 HF04–HF08 已挂入，待领取。

- 2026-12-23 · HF03 完成。三件标杆去镜面反光：非信号材质 envMapIntensity 降至 0.25–0.5、金属粗糙度提高、清漆移除；暗色 bloom 由 0.28/0.35/1.05 调整为 0.12/0.2/1.15（金属高光此前被 bloom 放大成白团，是旋转看不清的主因），core 副本经 sync-core 同步；透镜玻璃改淡蓝半透明无折射采样。透镜光屏改独立器材：可拖动、离焦弥散光斑、一键找像、清晰度读数，契约新增可选 screenDistance（9–35 cm），演示与旧宿主保持自动贴像平面。分拣机补抓取前判定与原因反馈、改参数不重置时间轴、光束长度修正；K 近邻补完整票数与近邻编号、演示文案实时生成、模式切换保留进度、3D 方位角限制 ±75°。课堂 720/768/1080 投影无溢出。子代理并行完成分拣机与 K 近邻。[实拍与说明](hf03/README.md)。定向 ESLint、构建、62 项内核与浏览器回归、打包与宿主通过；真实课堂设备帧率未测。

- 2026-12-21 · 3D 美术馆展台居中交互弹窗与程序化 PBR 贴图完成。点击展台后在屏幕中央弹出大尺寸毛玻璃 `#museum-modal`（移出 `#museum-home` 层叠上下文以高于顶部切换栏），弹窗内直接挂载真实可交互组件（数学/物理/技术 8 件与 `edu-sorter` 为完整组件，其余 IT 展品为大尺寸 `mountIt3DStage` 3D 互动舞台），支持 `关闭 ×` / `Esc` / 遮罩关闭并自动释放 WebGL；同时为 [museum-3d.ts](../museum-3d.ts) 新增 6 套离线程序化 PBR 纹理（拉丝金属、PCB 电路板、玻璃刻度、传送带防滑纹、碳纤维斜纹、大理石展台纹）。已实拍确认零报错渲染。

- 2026-12-21 · 3D 科学美术馆 PBR 质感升级完成（[museum-3d.ts](../museum-3d.ts)）：接入 `RoomEnvironment` 金属/玻璃真实环境反射贴图、程序化水磨石拼缝 PBR 地板、弧形外墙 + 12 根拉丝柱拱向发光天窗、浮游微光尘埃、三层烤漆大理石黄铜展座、高精度虹彩 `TorusKnot` 中心雕塑与玻璃展罩顶环；实拍确认质感大幅提升，并进一步收细尘埃尺寸与拉远展区瞬移视角。

- 2026-12-21 · 将「`3D 美术馆`」设为首页默认体验：[index.html](../index.html) 默认显示 `#museum-home` 并高亮 `mode-museum`；[main.ts](../main.ts) 在进入首页时自动调用 `openMuseum()`，并将初始 `void route()` 移至底部避免 TDZ 时序问题。保留 `3D 长廊` 与 `实时 3D 沙盘` 一键切换。

- 2026-12-21 · 3D 科学美术馆上线。新增 [museum-3d.ts](../museum-3d.ts)，在首页新增全屏「`3D 美术馆`」漫游模式（圆形穹顶大厅、中央全息晶体雕塑、4 大学科射灯分厅、15 座带玻璃罩与聚光光锥的动态微缩 3D 展台）；支持 `WASD`/方向键自由走动、鼠标拖拽环顾、滚轮前进后退、点击展台平滑飞近看铭牌并直达实验台、底部展区一键瞬移。已实拍大厅与数学厅零报错渲染，并微调展区瞬移相机距离以便一次看全多座展台。

- 2026-12-21 · 首页与详情页交互结构升级完成。首页新增「`3D 长廊` / `实时 3D 沙盘`」双模式切换（可直接拖拽旋转并切换 5 个实时 Three.js 3D 实验，一键直达完整实验台）；详情页 25 件 IT 组件升级为真实「`左右分屏` / `2D 实验台` / `3D 全景`」布局切换并持久化 `localStorage` 偏好；实拍检查后将 `scenes-3d.ts` 默认相机拉远至 `[0, 5.2, 11.8]` 并限定首页沙盘高度 `clamp(380px, 60vh, 520px)` 消除窄分屏裁边。

- 2026-12-21 · 修复目录抽屉 `3D` 筛选项漏选问题：[main.ts](../main.ts) 原逻辑仅匹配 `it.name === "sorter"`，已改为匹配全部 34 件含 3D 舞台的实验台（排除 `playback`/`parameter` 原子控件），搜索 `3d` 也可命中全部 34 件。

- 2026-12-21 · 官网重构第三批完成。目录抽屉卡片接入四大学科专属配色（描边/悬停光晕/标签徽章），角标同步升级为 `2D+3D`（`edu-sorter` 为 `3D`）；页面切换接入 `document.startViewTransition` 丝滑转场（遵守 `prefers-reduced-motion` 并自动降级）。官网重构三批全部收官。

- 2026-12-21 · 官网重构第二批完成。首页 3D 无尽长廊上方新增磨砂英雄面板（`面向 AI 的 K-12 3D 互动科学实验室` + 4 大学科环境光快捷药丸联动长廊展厅 + 精选 3D 一键直达），并同步底部版本标注为 `@cleverfengliang/it@0.2.0`。已实拍确认零报错、零遮挡。

- 2026-12-21 · 官网重构第一批完成。详情页接入四大学科专属氛围光色与徽章（信息科技青 `#2dd4bf`、数学靛紫 `#818cf8`、物理琥珀 `#f59e0b`、通用技术翠绿 `#34d399`），升级宽幅影院式舞台阴影与入场动效（遵守 `prefers-reduced-motion`）；接入代码折叠区新增「复制给 AI 的提示词」按钮（自动带出包名、`tag`、`manifest.json` 与 `[data-edu-error]` 自检指引）；`build:pages` 同步接入数学/通用技术/物理 3 个离线微课页（`--allow-three`）。已实拍确认 `#math-simpson` 与 `#phy-optics` 零报错渲染。

- 2026-12-21 · REL02 完成。通过 `~/.npmrc` 中指向 `https://registry.npmjs.org/` 的已有 token（账号 `cleverfengliang`）将 `@cleverfengliang/it@0.2.0` 正式发布至 npmjs.org（`dist/cleverfengliang-it-0.2.0.tgz`，SHA256 `5a009c34ee7d1949834d0ffce02a0096c061d70df888f03ce5fbea3921f59b51`，`shasum: a1af12ced381767a20a2fd5343248218349235b6`，152 文件 / 152.6 kB）；含 `manifest.json`、28 份 JSON Schema、`core-*`、`scenes-3d` 独立子路径与完整类型声明。全部队列已清零。

- 2026-12-21 · 3D 实拍抽查与 Skill 同步完成。在浏览器实拍抽查 `#phy-optics`、`#phy-circuit`、`#tech-structure` 与 `#network` 全部零报错渲染，修复 `circuit-3d.ts` 中「最大功率！」标注误挂到 `R₂` 及标签与 `R₁` 重叠的问题（移至 `R₁` 并拉开电源/`R₁`/`R₂` 间距）；为 4 份 `SKILL.md` 补充可选 `three@0.180.0` 依赖、`3D / 2D` 切换与 `@cleverfengliang/it/scenes-3d` 接入指引。队列仅剩需用户授权的发布项 `[!] REL02`。

- 2026-12-21 · UX04 完成。新增 [scenes-3d.ts](../packages/it/src/scenes-3d.ts) 并通过独立子路径 `@cleverfengliang/it/scenes-3d` 导出，为信息科技包全部 25 件 2D 教学组件补齐专属 Three.js 3D 动画舞台（信号采样、波形窗口、条件分叉、螺旋循环、表达式树、散点趋势面、记录矩阵、联动柱塔、聚类质心、关联网络、KNN 近邻、清洗漏斗、数据流采样、路径避障、顺序流水步、3D 流程图、UTF-8/位图编码、二进制 LED、排序柱塔、栈/二叉树、路由器拓扑、闭环控制环、哈希加密锁、规则证据塔、逻辑门/ALU）；在 [main.ts](../main.ts) 按需动态加载并挂于 2D 实验台下方，[index.html](../index.html) 课堂投影模式自动隐藏以守住 720px 高度。至此全库 34 件教学组件（含 `edu-sorter`）**100% 具备 3D 交互体验**，且 `tests/host.mjs` 2D 宿主零 Three.js 隔离验证通过。

- 2026-12-21 · UX03 完成。抽出共享 Three.js 底座 `packages/core/src/core-3d.ts`（`Edu3DStage`：OrbitControls 阻尼、三主题、高清 2D overlay 投影中文标注、ResizeObserver 与 `dispose()` 清理，并修复构造函数同步 `loop()` 导致的派生类 `super()` 时序问题），同步至 4 个学科包；完成数学/物理/通用技术共 7 个 3D 舞台（`sampling-3d`、`function-3d`、`kinematics-3d`、`circuit-3d`、`optics-3d`、`structure-3d`、`workflow-3d`），加上既有 `simpson-3d`，**三大新学科包 8/8 组件全部实现 3D 交互与 2D/3D 一键切换**。`pnpm verify`（含 375px 窄屏与 1280×720 课堂高度回归、离线包、打包与宿主验证）全部通过。下一批：`UX04`（信息科技包 25 件 2D 组件 3D 化，按 4A–4D 分批推进）。

- 2026-12-21 · UX02 完成。为 `edu-math-simpson` 新增 Three.js 3D 舞台 [simpson-3d.ts](../packages/math/src/simpson-3d.ts)（`packages/math` 新增可选 `three` 0.180.0 peerDependency）：后排 4 个玻璃量筒按样本量成比例高度排列，前排 2 个合并大缸支持 `倾倒合并动画`（0→100% 抛物线球体倾倒、进度拖动、拖拽旋转与滚轮缩放），合并后未治愈排底层/治愈排顶层并伴随反转红环脉冲；高清中文标注由 2D overlay canvas 同步投影渲染，并经实拍修复标签遮挡与图例位置。无 WebGL 环境下自动降级为 2D 卡片视图。

- 2026-12-21 · UX01 完成。重做 `edu-math-simpson`（[simpson-panel.ts](../packages/math/src/simpson-panel.ts)）为医院轻症/重症治愈率场景：新增场景导读条、预设按钮 `aria-pressed` 高亮、每组样本量占比对比条、合并卡反转警示徽章、补齐 4 个滑块，同步更新 [main.ts](../main.ts) 与 [math-lessons.ts](../examples/math-lessons.ts)；完成全库 36 件静态可读性排查并输出 [readability-audit.md](readability-audit.md)（标记 `kinematics-panel.ts`、`workflow-panel.ts` 预设按钮缺选中态）。

- 2026-12-21 · 阶段 I（UI02–UI06）完成。抽出 `packages/core/src/core-{theme,errors,error-card,playback}.ts` 单一来源并由 `scripts/sync-core.mjs` 同步至 4 个学科包；补全 `dark / light / projector` 三套完整令牌与 `.primary` 渐变令牌化，`base.ts` Panel 并入统一令牌；四包校验器统一输出结构化 `EduError`（含 `expected/received/hint`），全库 36 件组件接入可见错误卡（`[role="alert"][data-edu-error]`）与 `console.warn`；新增 `packages/*/examples.json` 与 `scripts/build-manifest.mjs` 生成并校验 `packages/*/manifest.json`（随 IT 包导出 `./manifest.json`）；数学/物理/通用技术 8 件组件迁移至 `PlaybackController`；发布 [组件扩展标准](component-standard.md) 并接入 `tests/standard.mjs` 棘轮检查（core 零漂移、manifest 最新且示例合法、`#hex` 基线 it≤458 / 新包=0、裸计时器基线 it≤21 / 新包=0、全组件接入 `withErrorCard`、Skill 覆盖全部 tag），同步更新 4 份 Skill。限制：存量 `packages/it/src` 内仍有 458 处 `#hex` 与 21 处裸计时器作为棘轮基线，后续逐件迁移且只减不增。

- 2026-12-18 · 88b5bf1 记录五件原型基线。Q 仅运动学示意，E/G/H 为限定示例。首批范围见 [使用卡](pilot.md)，发布门槛见 [验收](acceptance_criteria.md)。

- 2026-12-18 · A01 已完成。新增三种波形、基频折叠、量化误差与周期重建。7 项内核测试、Edge 五件回归和 file:// 预览通过。[验证记录](verification.md) 会在下一次验证时覆盖。已核默认截图。下一项 A02，先从 Signal.buildPlot 分离数据和 SVG，复用 Panel.seek，注意受控意图与触控取消。尚未做真机验收。

- 2026-12-18 · A02 完成。新增 [波形观察器](pilot.md#a02-独立波形观察器) 独立入口并接入信号实验台。7 项内核测试、Edge 鼠标和键盘、双指模拟与取消、受控回写、双实例隔离、演示及本地预览通过。真机多触点和长时性能待验。下一项 UI01 从 base.ts 的 section 和 footer 入手，先写受控延迟与重挂反例，再拆控制器，保持 A02 游标与进度同步。

- 2026-12-18 · UI01 完成。[独立控件与宿主回写](pilot.md#ui01-参数控制与播放控制)。复现并修复延迟回写重复末帧。7 项内核、Edge 键盘、小数步进、暂停、重播、重挂、波形和五组件回归及离线入口通过。未做真机、外部发布验收。下一项 E01，从 packages/it/src/kernels.ts 的 expression、index.ts 的 Expression 和 tests/kernel.mjs 入手，先固定已有优先级与括号结果，再加受限表达式树、类型反例和逐步快照。

- 2026-12-18 · WEB01 完成。展示站提供 8 个独立组件链接、分类检索、操作提示、主题和接入代码。已验证本地 8 卡入口、窄屏、浏览器回归和离线预览。未部署公网。下一项仍为 E01。

- 2026-12-18 · E01 完成。见[使用卡](pilot.md#e01-表达式求值)。新增 expression.ts 和 expression-panel.ts。9 项内核测试、Edge 交互与离线受控回写通过。本地站核验第 5 步减法，尚未实机触控。下一项 G01 从 expression.ts 的 parse 和 visit 以及 kernels.ts 的 branch 入手。先写跳过除零分支的反例，短路运算不能预先求值全部子节点。

- 2026-12-18 · G01 完成。[条件分支](pilot.md#g01-条件判断与短路) 与表达式树共享短路求值。11 项内核、Edge 阈值相等、短路回退与恢复、表达式跳过标识、离线回归通过。未真机验收。下一项 H01 从 kernels.ts 的 loop 和 index.ts 的 Loops 开始，先测试内层退出后变量状态、回退、while 终止与超限，再复用条件内核。

- 2026-12-18 · H01 完成。[循环调试器](pilot.md#h01-循环调试器) 已支持 for 和 while 快照、矩阵定位、回退和迭代保护。13 项内核、Edge 交互、离线受控回写测试通过。未做真机验收。下一项 Q01 先读 fidelity.md 和 sorter.ts，核定分拣设备参考、授权、尺寸和运动边界。资料不充分时继续独立机构测试，保留示意标识。

- 2026-12-18 · Q01 完成教学示意范围。[参数依据、授权边界与接触判据](fidelity.md)。15 项内核、Edge 交互、回放与离线通过。未核定真实整机和负载，未做通用物理引擎与 GPU 内存验收。下一项 QA01 从当前 8 件输入契约、Schema 和独立安装夹具开始，未发布前不加入使用者 Skill。

- 2026-12-18 · QA01 完成本地候选验收。8 件共享严格输入信封并可从真实快照回写，未知字段、版本、范围与错误路径均有测试。Q 的 belt 材质槽支持实例覆盖、CSS 变量与 `refreshTheme()`，浏览器验证画布变化；第三个并发 WebGL 实例被明确拒绝，连续 10 次挂载销毁均释放绘制句柄并替换画布。`pack:it` 产出含 8 份 JSON Schema 的本地 tarball，独立宿主验证哈希、类型、2D 无 Three.js 依赖及显式安装 three 后的 3D 启动。18 项内核/契约、Edge 全链路、离线预览与宿主测试通过。[验证记录](verification.md)。真机触控、核显持续性能与长时间堆/GPU 证据未完成，转入阻塞项 QA02，正式发布与 Skill 收录转入 REL01。

- 2026-12-18 · O00 完成。[O 联动可视分析台冻结规格](specs/o-linked-analysis.md) 已冻结组件卡（`edu-linked-analysis`）、24 条长尾合成网购数据集、严格 `Input<C,D,S>`/`Output` Schema、5 项选择与尺度不变量，以及 `O02` 必须公开的 `edu-scatter`/`edu-record-table` 原子件边界（聚合柱留待 `I01` 二次消费再评估）。下一项 O01 从纯函数内核入手，先写对数零/负值报错、闭区间刷选、重复值与空结果反例测试，再实现内核。

- 2026-12-18 · O01 完成。新增 [analysis.ts](file:///c:/Users/name/.gemini/antigravity/scratch/edu-components/packages/it/src/analysis.ts) 并在 [kernels.ts](file:///c:/Users/name/.gemini/antigravity/scratch/edu-components/packages/it/src/kernels.ts) 导出 `DEFAULT_LINKED_RECORDS`、`createAxisScale`、`normalizeBrush`、`inBrush`、`clearSelection`、`analyzeRecords`；在 [kernel.mjs](file:///c:/Users/name/.gemini/antigravity/scratch/edu-components/tests/kernel.mjs) 新增 2 组 O01 测试（覆盖线性/对数可逆、极值与全同重复值、对数非正值报错、反向拖拽闭区间刷选、activeId 脱离清除、空结果、清空恢复及重复 ID 拒收）。`pnpm verify -- packages/it/src/analysis.ts packages/it/src/kernels.ts tests/kernel.mjs`（20 项内核/契约测试、Edge 回归、离线预览、`pack:it` 与 `test:host`）全部通过。下一项 O02 实现可复用刷选散点（`edu-scatter`）与记录表（`edu-record-table`）基础件。

- 2026-12-18 · O02 完成。新增 [scatter.ts](../packages/it/src/scatter.ts)（`edu-scatter`）与 [record-table.ts](../packages/it/src/record-table.ts)（`edu-record-table`），接入 [contracts.ts](../packages/it/src/contracts.ts)、[index.ts](../packages/it/src/index.ts)、[packages/it/package.json](../packages/it/package.json) 及 [pilot.md](pilot.md#o02-可复用刷选散点与记录表基础件)。`pnpm verify` 验证通过：20 项内核/契约测试（10 份 JSON Schema）、Edge 单次刷选事务、Esc 取消恢复、键盘步进、稳定 ID 双向联动、双实例零串扰、离线预览与干净宿主安装全部通过。下一项 O03 组合交付 `edu-linked-analysis`。

- 2026-12-18 · O03 完成。新增 [linked-analysis.ts](../packages/it/src/linked-analysis.ts)（`edu-linked-analysis`），组合 `edu-scatter`、`edu-record-table` 与内部分类聚合柱并共用 `analyzeRecords` 内核，拦截子件 `edu:intent` 对外统一发出。`pnpm verify`（20 项内核/契约测试、Edge 分类筛选/对数切换/双向定位/受控回写/销毁重挂与旧计时器丢弃、11 份 Schema、`pack:it` 与 `test:host`）全部通过。下一项 O04 将 `edu-linked-analysis` 接入展示站第 9 个独立入口并完成全链路回归。

- 2026-12-18 · O04 完成。在 [main.ts](../main.ts) 与 [art.ts](../art.ts) 接入第 9 个独立展示入口 `#linked-analysis`，更新 [pilot.md](pilot.md#o03-联动可视分析台-edu-linked-analysis) 使用卡（保持本地候选，不加入发布 Skill）。`pnpm verify -- main.ts art.ts tests/browser.mjs tests/host.mjs` 全部通过：展示站 9 卡片检索与 `#linked-analysis` 直达、11 份 JSON Schema、TS 类型、2D 无 Three.js 依赖树、离线预览、Edge 全链路及干净宿主导入 `@edu-kit/it/linked-analysis` / `scatter` / `record-table` 均通过。下一项 M01 基于 O 的散点与选择事务实现确定性聚类实验台，并复查 `edu-scatter` 二次复用接口边界。

- 2026-12-18 · L01 完成。新增 [association.ts](../packages/it/src/association.ts) 与 [association-panel.ts](../packages/it/src/association-panel.ts)（`edu-association`），复用 `edu-record-table` 展示筛选路径与原始记录，接入第 11 个展示入口 `#association` 与 [pilot.md](pilot.md#l01-关联规则探针-edu-association)。`pnpm verify`（22 项内核/契约测试、13 份 Schema、Edge 支持度 30% / 置信度 75% / 路径联动 / 演示步进、`pack:it` 与 `test:host`）全部通过。下一项 N01 实现分类边界实验台。

- 2026-12-18 · N01 完成。新增 [knn.ts](../packages/it/src/knn.ts) 与 [knn-panel.ts](../packages/it/src/knn-panel.ts)（`edu-knn`），复用 `createAxisScale` 与指针拖拽模式，接入第 12 个展示入口 `#knn` 与 [pilot.md](pilot.md#n01-分类边界实验台-edu-knn)。`pnpm verify`（23 项内核/契约测试、14 份 Schema、Edge 样本偏见翻转/标签切换/预测区与近邻距离层同步、`pack:it` 与 `test:host`）全部通过。下一项 K01 实现记录清洗与溯源台并复查 `edu-record-table` 二次复用边界。

- 2026-12-18 · K01 完成。新增 [cleaning.ts](../packages/it/src/cleaning.ts) 与 [cleaning-panel.ts](../packages/it/src/cleaning-panel.ts)（`edu-cleaning`），复用 `edu-record-table` 展示清洗后记录与来源溯源，接入第 13 个展示入口 `#cleaning` 与 [pilot.md](pilot.md#k01-记录清洗与溯源台-edu-cleaning)。表格二次复用复查确认通过汇总字段映射即可满足需求，无需破坏 `edu-record-table` 现有契约。`pnpm verify`（24 项内核/契约测试、15 份 Schema、Edge 缺失填充/去重溯源/前导零对比/脱敏导出、`pack:it` 与 `test:host`）全部通过。下一项 I01 实现数据流与采样偏差台。

- 2026-12-18 · I01 完成。新增 [stream.ts](../packages/it/src/stream.ts) 与 [stream-panel.ts](../packages/it/src/stream-panel.ts)（`edu-stream-sampling`），复用 `O` 聚合柱样式展示均匀/偏置采样分布偏移，接入第 14 个展示入口 `#stream-sampling` 与 [pilot.md](pilot.md#i01-数据流与采样偏差台-edu-stream-sampling)。至此**阶段一（数据分析族：`O00`–`O04`、`M01`、`L01`、`N01`、`K01`、`I01`）全部完成**。`pnpm verify`（25 项内核/契约测试、16 份 Schema、Edge 14 入口回归、`pack:it` 与 `test:host`）全部通过。下一项进入阶段二 C01 路径搜索台。

- 2026-12-18 · C01 完成。新增 [graph-view.ts](../packages/it/src/graph-view.ts)（可复用节点-边图画布候选视图）、[pathfinding.ts](../packages/it/src/pathfinding.ts) 与 [pathfinding-panel.ts](../packages/it/src/pathfinding-panel.ts)（`edu-pathfinding`），接入第 15 个展示入口 `#pathfinding` 与 [pilot.md](pilot.md#c01-路径搜索台-edu-pathfinding)。`pnpm verify`（26 项内核/契约测试、17 份 Schema、Edge 边权编辑与断路切路回归、`pack:it` 与 `test:host`）全部通过。下一项 F01 实现顺序执行台。

- 2026-12-18 · F01 完成。新增 [sequence.ts](../packages/it/src/sequence.ts) 与 [sequence-panel.ts](../packages/it/src/sequence-panel.ts)（`edu-sequence`），接入第 16 个展示入口 `#sequence` 与 [pilot.md](pilot.md#f01-顺序执行台-edu-sequence)。`pnpm verify`（27 项内核/契约测试、18 份 Schema、Edge 输入消费/拼接与加法切换/回退无重复输出、`pack:it` 与 `test:host`）全部通过。下一项 D01 实现流程图执行器。

- 2026-12-18 · D01 完成。新增 [flowchart.ts](../packages/it/src/flowchart.ts) 与 [flowchart-panel.ts](../packages/it/src/flowchart-panel.ts)（`edu-flowchart`），复用 `C01` 的 `graph-view.ts` 与 `E` 的受限求值器 `evaluateExpression`，接入第 17 个展示入口 `#flowchart` 与 [pilot.md](pilot.md#d01-流程图执行器-edu-flowchart)。`pnpm verify`（28 项内核/契约测试、19 份 Schema、Edge 缺出口节点定位/单步累加/循环上限保护、`pack:it` 与 `test:host`）全部通过。下一项 B01 实现媒体编码检查器。

- 2026-12-18 · B01 & R01 完成。沉淀 [bit-grid.ts](../packages/it/src/bit-grid.ts) 位格/字节视图，新增 [encoding.ts](../packages/it/src/encoding.ts) / [encoding-panel.ts](../packages/it/src/encoding-panel.ts)（`edu-encoding`）与 [binary.ts](../packages/it/src/binary.ts) / [binary-panel.ts](../packages/it/src/binary-panel.ts)（`edu-binary`），接入第 18、19 个展示入口 `#encoding` 与 `#binary`。至此**阶段二（程序执行与媒体编码族：`C01`、`F01`、`D01`、`B01`、`R01`）全部完成**。`pnpm verify`（30 项内核/契约测试、21 份 Schema、Edge 19 入口回归、`pack:it` 与 `test:host`）全部通过。下一阶段进入 S01 排序与查找步进器与 T01 线性结构与二叉树操作台。

- 2026-12-18 · S01 & T01 完成。沉淀 [slot-strip.ts](../packages/it/src/slot-strip.ts) 元素槽位视图，新增 [sort-search.ts](../packages/it/src/sort-search.ts) / [sort-search-panel.ts](../packages/it/src/sort-search-panel.ts)（`edu-sort-search`）与 [structures.ts](../packages/it/src/structures.ts) / [structures-panel.ts](../packages/it/src/structures-panel.ts)（`edu-structures`），接入第 20、21 个展示入口 `#sort-search` 与 `#structures`。至此**阶段三（算法与数据结构族：`S01`、`T01`）全部完成**。`pnpm verify`（32 项内核/契约测试、23 份 Schema、Edge 21 入口回归、`pack:it` 与 `test:host`）全部通过。下一阶段进入阶段四 U01、V01、W01、P01、X01。

- 2026-12-18 · U01、V01、W01 完成。新增 [network.ts](../packages/it/src/network.ts) / [network-panel.ts](../packages/it/src/network-panel.ts)（`edu-network`）、[control-loop.ts](../packages/it/src/control-loop.ts) / [control-loop-panel.ts](../packages/it/src/control-loop-panel.ts)（`edu-control-loop`）与 [security.ts](../packages/it/src/security.ts) / [security-panel.ts](../packages/it/src/security-panel.ts)（`edu-security`），分别接入第 22–24 个展示入口 `#network`、`#control-loop`、`#security`。`pnpm verify`（35 项内核/契约测试、26 份 Schema、Edge 24 入口回归、`pack:it` 与 `test:host`）全部通过。下一项收尾 P01 与 X01。

- 2026-12-18 · P01 & X01 完成。新增 [qa-rules.ts](../packages/it/src/qa-rules.ts) / [qa-rules-panel.ts](../packages/it/src/qa-rules-panel.ts)（`edu-qa-rules`）与 [logic-cpu.ts](../packages/it/src/logic-cpu.ts) / [logic-cpu-panel.ts](../packages/it/src/logic-cpu-panel.ts)（`edu-logic-cpu`），接入第 25、26 个展示入口 `#qa-rules` 与 `#logic-cpu` 及 [pilot.md](pilot.md)。至此**阶段一至阶段四全部 20 项中小学信息学科组件开发任务全部完成**。`pnpm verify`（37 项内核/契约测试、28 份 JSON Schema、Edge 26 入口全链路回归、`pack:it` 与 `test:host`）全部通过。剩余阻塞项仅 `QA02`（真机触控与核显长时性能）与 `REL01`（正式发布与 Skill 收录）。

- 2026-12-18 · 按用户决定豁免并关闭 `QA02`（无目标触控/核显设备，以常规桌面浏览器 `pnpm test` 回归为准）；检查 `npm whoami` 返回 `ENEEDAUTH`（未登录 npm），`REL01` 保持 `[!]` 等待 `npm login` 与发布版本确认。

- 2026-12-18 · REL01 完成。包名已迁移为 `@cleverfengliang/it@0.1.0`，`pnpm verify -- scripts/pack-it.mjs tests/host.mjs main.ts` 全量通过并发布至 `https://registry.npmjs.org/`（`+ @cleverfengliang/it@0.1.0`，137 个文件，111.6 kB）。同步创建使用者选件 Skill [edu-it](../.agents/skills/edu-it/SKILL.md) 覆盖全部 28 份契约与中小学教材触发索引。至此全部队列任务（`WEB01`–`REL01`、`O00`–`X01`）已全部 `[x]` 完成。

- 2026-12-18 · QFIVE 标杆组件增加课堂进度、实时数据、揭晓、终局与回看。排序逐轮标记就位项，CPU 分离操作数和写回路径，网络按路由器标 TTL，KNN 标出近邻，波形显示相邻采样窗口。补测排序终局即时柱高与目的主机 TTL。pnpm verify 通过，Edge 抽查揭晓与终局截图，五个默认例题共 87 帧在 1280×720、1366×768、1920×1080 三档逐帧测量课堂外层滚动范围，261 次无溢出。未覆盖全部自定义参数和真实课堂。

- 2026-12-18 · D2-ALL 阶段验证通过，26 个入口接入公共焦点、按钮反馈与减少动效规则。补充位翻转和传输错误标识、波形落点、最短路和流程图光点、近邻虚线，页脚数量从画廊读取。完整视觉逐项评审待做。最近验证见 verification.md。

- 2026-12-18 · QLESSON 26 个实验可载入自拟例题，Edge 逐项验证第二步提问、前后步进与退出，五例题额外验证自动暂停和三档投影尺寸，网络实验验证原生全屏进出。首测 720p 有六个提问画面需纵向滚动。修正分支代码行多余换行、舞台高度和面板间距后，26 个第二步画面均通过 720p 高度断言。

- 2026-12-18 · QAUDIT 全库 26 个入口在 375、390、768、1280、1366、1920 六档宽度的页面滚动宽度与公共焦点令牌通过，默认二进制和排序容器无横向溢出，路径光点尊重减少动效。修订历史文档的 Schema 数量与验收说明。仅验证默认数据，不推断任意组合无溢出。

- 2026-12-18 · QCLASS 第一轮通过 pnpm verify（37 项内核与契约、Edge 五例题第二步暂停与前后步、独立 2D/3D 宿主）。课堂由画廊提供，使用自拟例题，非教材原题；修复二进制和排序窄屏布局，以及队列和看板漏读连字符编号。未做真实课堂验收。

- 2026-12-18 · 完成 `D1` 与 3 个视觉/动效标杆试点（`D2-P1` `edu-sort-search`、`D2-P2` `edu-network`、`D2-P3` `edu-logic-cpu`）。新增 [tokens.ts](../packages/it/src/tokens.ts) 统一 `--edu-*` 设计令牌与分组工具栏/滑块/图例/降级动效规范，重做排序高度条弧线交换、网络分片飞行与节点适配、逻辑门电路与 CPU 总线框图；进入用户评审阶段。

- 2026-12-18 · 按用户决策将 [tokens.ts](../packages/it/src/tokens.ts) 默认视觉基调切换为**深色科技风 · 蓝绿色调**（保留 `theme="light"` 与 `theme="projector"` 高对比切换），同步调整排序高度条与逻辑门真值表对比度。

- 2026-12-18 · 将组件展示主站（[index.html](../index.html)、[main.ts](../main.ts)）全面升级为**暗色科幻蓝绿交互实验室**：新增粒子连线背景画布（遵守 `prefers-reduced-motion`）、首屏即时微实验 HUD（排序脉冲 / 逻辑门开关 / 网络分片）、卡片鼠标追踪聚光灯，并修正页脚组件计数。

- 2026-12-18 · DEPLOY01 完成。GitHub Pages 主站根路径改为 Vite 生产构建的 3D 无尽组件长廊，支持拖拽、滚轮、键盘、展品点击与目录抽屉；文档门户和进度看板迁至 `/docs/`。新增 Pages 构建脚本与 GitHub Actions 自动部署工作流，本地按 `/edu-components/` 子路径验证 3D Canvas 实际渲染、文档入口与移动端布局，无页面错误或横向溢出。

- 2026-12-21 · D2-ALL 完成。将 [index.ts](../packages/it/src/index.ts) 中 `Signal` 的离散波形选择由 0/1/2 滑块替换为「正弦波 / 三角波 / 方波」分段按钮并同步更新 [browser.mjs](../tests/browser.mjs)，完成 `D2-ALL` 收尾并转入 `D3` 课堂模式按知识事件细化暂停点与教材来源核验。

- 2026-12-21 · D3 课堂模式核验完成。在 [lesson.ts](../lesson.ts) 补齐全部 26 个实验的教材来源标注（对齐 [教材调研总览](textbooks/README.md)）并在课堂顶栏呈现，全库 26 项关键步暂停提问、翻页笔快捷键、全屏与 720p 投影高度回归通过。转入 `D4` 获客展示与 `0.2.0` 准备。

- 2026-12-21 · D4 展示能力补齐：在 [index.html](../index.html) 与 [main.ts](../main.ts) 新增「全学段 / 小学 / 初中 / 高中」教材学段筛选及详情页「复制 PPT 链接」一键分享按钮。待用户授权后将包版本升至 `0.2.0` 并执行正式发布。

- 2026-12-21 · 完成品牌竞调并明确产品定位：官网仅承担轻量浏览与效果预览，教师真实使用走 `edu-it` Skill。新增 [新一轮发展方案](plan-v2.md)，调整 `D4` 范围并拆解阶段 E 任务队列（`WEB02` → `SK01` → `REL02` → `DM01` → `TB01` → `EV01` → `OF01` → `FR01` → `XS01`）。

- 2026-12-21 · WEB02 完成。移除 [index.html](../index.html) 与 [main.ts](../main.ts) 详情页「复制 PPT 链接」按钮及逻辑，在使用指南补充官网轻量浏览与 `edu-it` Skill 入口说明，并在 [browser.mjs](../tests/browser.mjs) 固化 `#share-link` 不存在的断言；`D4` 同步标记 `[x]` 收尾。

- 2026-12-21 · SK01 完成。更新 [edu-it Skill](../.agents/skills/edu-it/SKILL.md) 对齐阶段 D 主题与投影模式（`theme="light" | "projector"`、`data-classroom`、`--edu-*`、`refreshTheme()`）、26 个实验教材来源索引与高频反例触发对照，同时严守发布纪律保留 `@cleverfengliang/it@0.1.0` 安装基线（标注 `0.2.0` 随包生效）。下一项 `REL02` 标记 `[!]` 等待用户授权升版并发布 npm。

- 2026-12-21 · DM01 完成。新增端到端微课源码 [micro-lessons.html](../examples/micro-lessons.html)、[micro-lessons.ts](../examples/micro-lessons.ts) 与离线单文件构建脚本 [build-demos.mjs](../scripts/build-demos.mjs)，接入 `pnpm build` 与 `tsconfig.json`，产出可 `file://` 直接打开的 `dist/demos/micro-lessons.html`（集成 `edu-signal` 采样与混叠、`edu-network` 分包与 TTL 丢包、`edu-sort-search` 顺序 vs 二分查找，含 `validateInput` 契约实时校验、深色/亮色/投影主题及课堂大字号切换）。Edge 无网 `file://` 回归与 `pnpm verify` 全部通过。下一项 `TB01` 多教材版本映射扩展与核验。

- 2026-12-21 · Review 4 项改进完成：将 `Signal` 拆分为独立模块 [signal-panel.ts](../packages/it/src/signal-panel.ts) 供微课按需引入（保留 [index.ts](../packages/it/src/index.ts) 完整导出）；替换 [micro-lessons.ts](../examples/micro-lessons.ts) 中 `innerHTML` 拼接为安全 DOM 节点；将 `build-demos.mjs` 接入 `build:pages`；在 [browser.mjs](../tests/browser.mjs) 补齐 `edu-network` TTL=0 丢包与 `edu-sort-search` 二分比较次数断言及主题/大字号切换验证。

- 2026-12-21 · TB01 完成。更新 [教材调研总览](textbooks/README.md) 同步 28 项组件状态并新增跨版本章节与术语对照表（粤教必修 1 标 `已核验`，人教中图/人教/教科/浙教/苏科未逐节核对项显式标 `[待核验]`），同步在 [edu-it Skill](../.agents/skills/edu-it/SKILL.md) 增补多教材表述别名索引。下一项 `EV01` 建立 `edu-it` Skill 选件评测集。

- 2026-12-21 · EV01 完成。新增 20 条真实教师中文提示词评测集 [skill-eval-cases.json](../tests/skill-eval-cases.json)（单组件 14 条、多组件组合 3 条、边界拒选 3 条，覆盖小学/初中/高中）、自动化校验脚本 [skill-eval.mjs](../tests/skill-eval.mjs)（接入 `pnpm test` 与 `pnpm test:eval`）及指标文档 [skill-eval.md](skill-eval.md)。静态基线校验与 `pnpm verify` 全部通过（真实大模型端到端实测另行按需记录）。下一项 `OF01` 离线单文件课件模板与宿主分发说明。

- 2026-12-21 · OF01 完成。新增最小 2D 离线课件模板 [offline-starter.html](../examples/offline-starter.html)、[offline-starter.ts](../examples/offline-starter.ts) 与通用单文件打包脚本 [build-offline.mjs](../scripts/build-offline.mjs)（自动校验无外链脚本、无 Three.js），接入 `pnpm build` / `pnpm build:offline`；更新 [宿主接入文档](integration.md) 与 [edu-it Skill](../.agents/skills/edu-it/SKILL.md) 离线交付说明；在 [browser.mjs](../tests/browser.mjs) 拦截全部非 `file:` 请求模拟完全断网教室环境，验证 `dist/demos/offline-starter.html` 双位翻转漏检反例与 `pnpm verify` 全量通过。下一项 `FR01` 真实课堂试用与反馈闭环。

- 2026-12-21 · 按用户决定从队列移除 `FR01`，并完成 `XS01` 跨学科扩展可行性评估（见 [跨学科扩展评估](cross-subject-eval.md)）：确立 5 条准入红线与独立分包/Skill 隔离原则，评估结论为优先推荐初中/高中数学（概率统计反例与函数联动，底座复用度最高），暂不铺开编码开发。至此阶段 E 全部可执行队列任务已清空。

- 2026-12-21 · 阶段 F 立项并完成 `MTH00` 与 `MTH01`：冻结 [数学首批 3 件组件规格](specs/math-v1.md)，建立独立包 `@cleverfengliang/math`（[packages/math/package.json](../packages/math/package.json)，零 Three.js 依赖、不污染 `@cleverfengliang/it`），实现可复算纯函数内核 [sampling.ts](../packages/math/src/sampling.ts)、[simpson.ts](../packages/math/src/simpson.ts)、[function.ts](../packages/math/src/function.ts) 及严格契约 [contracts.ts](../packages/math/src/contracts.ts)，补齐 4 组反例与契约单元测试 [math-kernel.mjs](../tests/math-kernel.mjs) 并接入 `pnpm test` 与 `pnpm test:math`，`pnpm verify` 全量通过。下一项 `MTH02` 实现 3 个数学 Lit Web Components。

- 2026-12-21 · MTH02 完成。新增数学设计令牌 [tokens.ts](../packages/math/src/tokens.ts) 与 3 个 Lit Web Components：[sampling-panel.ts](../packages/math/src/sampling-panel.ts)（`edu-math-sampling`）、[simpson-panel.ts](../packages/math/src/simpson-panel.ts)（`edu-math-simpson`）、[function-panel.ts](../packages/math/src/function-panel.ts)（`edu-math-function`），支持 `interactive`/`demo`、深色/亮色/投影主题与 `data-classroom` 投影放大，更新 [index.ts](../packages/math/src/index.ts) 与子路径导出。`pnpm verify` 全量通过。下一项 `MTH03` 数学离线微课示例、浏览器回归与独立 `edu-math` Skill。

- 2026-12-21 · MTH03 完成。新增数学离线微课 [math-lessons.html](../examples/math-lessons.html)、[math-lessons.ts](../examples/math-lessons.ts)（集成大数定律/辛普森悖论/函数切线 3 节实验），接入 `pnpm build` / `pnpm build:math-demos` 产出无外链、零 Three.js 的 `dist/demos/math-lessons.html`；新建独立 [edu-math Skill](../.agents/skills/edu-math/SKILL.md)（标注本地候选包）；在 [browser.mjs](../tests/browser.mjs) 拦截非 `file:` 请求验证 3 个数学组件反例切换与 `pnpm verify` 全量通过。阶段 F 数学首批 3 件全部完成。

- 2026-12-21 · 阶段 G 立项并完成 `TCH00` 与 `TCH01`：按 `XS01` 优先级 #2 冻结 [通用技术首批 2 件组件规格](specs/tech-v1.md)，建立独立包 `@cleverfengliang/tech`（[packages/tech/package.json](../packages/tech/package.json)，零 Three.js 依赖、与信息科技及数学包隔离），实现结构稳定性与关键路径纯函数内核 [structure.ts](../packages/tech/src/structure.ts)、[workflow.ts](../packages/tech/src/workflow.ts) 及严格契约 [contracts.ts](../packages/tech/src/contracts.ts)，补齐 3 组反例与契约单元测试 [tech-kernel.mjs](../tests/tech-kernel.mjs) 并接入 `pnpm test` 与 `pnpm test:tech`。下一项 `TCH02` 实现 2 个通用技术 Lit Web Components。

- 2026-12-21 · TCH02 & TCH03 完成。新增通用技术设计令牌 [tokens.ts](../packages/tech/src/tokens.ts) 与 2 个 Lit Web Components：[structure-panel.ts](../packages/tech/src/structure-panel.ts)（`edu-tech-structure`）、[workflow-panel.ts](../packages/tech/src/workflow-panel.ts)（`edu-tech-workflow`）；产出离线微课 [tech-lessons.html](../examples/tech-lessons.html)、[tech-lessons.ts](../examples/tech-lessons.ts) 并接入 `pnpm build` / `pnpm build:tech-demos`（产出无外链、零 Three.js 的 `dist/demos/tech-lessons.html`）；新建独立 [edu-tech Skill](../.agents/skills/edu-tech/SKILL.md)；在 [browser.mjs](../tests/browser.mjs) 拦截非 `file:` 请求验证结构稳定/倾倒反例与关键路径/非关键工序缩短反例，`pnpm verify` 全量通过。阶段 G 通用技术首批 2 件全部完成。

- 2026-12-21 · WEB03 完成。为 `edu-math-simpson`、`edu-tech-structure`、`edu-tech-workflow` 补齐课堂模式步进接口（`frame` / `seek` / `play` / `pause`），在 [corridor.ts](../corridor.ts) 新增第 V 展厅「跨学科实验」，在 [art.ts](../art.ts)、[lesson.ts](../lesson.ts)、[index.html](../index.html)、[main.ts](../main.ts) 接入数学 3 件与通用技术 2 件（总计 31 实验台）并新增「全学科 / 信息科技 / 数学 / 通用技术」筛选；[browser.mjs](../tests/browser.mjs) 更新为全库 31 项多宽度与课堂模式回归，`pnpm verify` 全部通过。

- 2026-12-21 · 阶段 H 立项并完成 `PHY00`：产出 [物理教材调研与抽象组件规划](textbooks/physics.md)（覆盖力/电/光/波 5 件抽象组件图谱与 3 类可复用物理视图边界）并冻结 [物理首批 3 件规格](specs/physics-v1.md)（`edu-phy-kinematics`、`edu-phy-circuit`、`edu-phy-optics`），明确零 Three.js 与独立包边界。下一项 `PHY01` 实现物理包骨架、纯函数内核与反例测试。

- 2026-12-21 · PHY01 完成。建立独立包 `@cleverfengliang/physics`（[packages/physics/package.json](../packages/physics/package.json)，零 Three.js 依赖、与信息科技/数学/通用技术包隔离），实现运动学、闭合电路、几何光学 3 个纯函数内核 [kinematics.ts](../packages/physics/src/kinematics.ts)、[circuit.ts](../packages/physics/src/circuit.ts)、[optics.ts](../packages/physics/src/optics.ts) 及严格契约 [contracts.ts](../packages/physics/src/contracts.ts)，补齐 4 组反例与契约单元测试 [physics-kernel.mjs](../tests/physics-kernel.mjs) 并接入 `pnpm test` 与 `pnpm test:physics`，`pnpm verify` 全量通过。下一项 `PHY02` 实现 3 个物理 Lit Web Components。

- 2026-12-21 · PHY02 & PHY03 完成。新增物理设计令牌 [tokens.ts](../packages/physics/src/tokens.ts) 与 3 个 Lit Web Components：[kinematics-panel.ts](../packages/physics/src/kinematics-panel.ts)（`edu-phy-kinematics`）、[circuit-panel.ts](../packages/physics/src/circuit-panel.ts)（`edu-phy-circuit`）、[optics-panel.ts](../packages/physics/src/optics-panel.ts)（`edu-phy-optics`）；产出物理离线微课 [physics-lessons.html](../examples/physics-lessons.html)、[physics-lessons.ts](../examples/physics-lessons.ts)（`dist/demos/physics-lessons.html`，零外链、零 Three.js）；新建独立 [edu-physics Skill](../.agents/skills/edu-physics/SKILL.md)；将 3 个物理实验接入官网 3D 长廊第 V 展厅与目录「物理」筛选（总计 34 实验台），[browser.mjs](../tests/browser.mjs) 全库 34 项课堂模式与断网 `file://` 回归及 `pnpm verify` 全部通过。阶段 H 物理首批 3 件全部完成。

### 2026-12-23 · HF01
- AI 本地程序化制作三件实时教具。透镜采用独立近轴光路和 PBR 镜片，分拣沿用固定取件站和教学时序、改用双连杆反解驱动夹爪，K 近邻联动已提交状态与拖动预览。
- pnpm verify 针对本轮 16 个 JS/TS 文件通过，61 项内核及规范、浏览器回归、离线页、IT 本地包与双宿主通过。附 [9 张实拍](hf01/README.md)。分拣夹指正常与漏抓共采样 142 个时刻，KNN 覆盖 K=5、受控回写 6 和偏差样本，透镜覆盖焦点、虚像和半遮挡。
- 限制：实拍使用桌面浏览器和窄屏模拟，未测真机触控、核显长时帧率与显存。物距超出有限导轨时按限位显示，计算值以面板为准。未发布。

- 2026-12-23 · CH01 完成化学 8 项本地 Web Components、按需加载的 Three.js 场景、受控输入和课堂回放，目录共 42 件。[实拍和限制](chemistry-plan.md)。112 项测试通过（化学 44），Edge 全目录与课堂回归、IT 打包和宿主验证通过。尚未发布化学包或实测教室设备；器材使用预设参数联动，未实现自由拼装和真实流体。

- 2026-12-23 · CH02 八项化学条件对照、同进度读数及恢复，精修天平、集气管路和滤液路径。[实拍与限制](chemistry-plan.md)。124 项自动化测试通过（化学 56），Edge 交互和课堂、IT 打包及宿主验证通过。对照采用参数重算，未验证教室真机。

- 2026-12-23 · CH03 完成质量守恒、气体制取和过滤的定向拖动与器材细节精修。[交互说明和实拍](chemistry-plan.md)。133 项自动化测试通过，Edge 鼠标拖动、课堂回归、IT 打包及宿主验证通过。器材沿预设路径移动，未在真实触控设备验收。

- 2026-12-25 · SPACE01 完成。新增 `<edu-spacecraft>`（[spacecraft.ts](../examples/spacecraft.ts)、[spacecraft.css](../examples/spacecraft.css)、[spacecraft-data.ts](../examples/spacecraft-data.ts)）、程序化空间站与载人飞船模型（[station.ts](../examples/station.ts)、[orbiter.ts](../examples/orbiter.ts)）及 [设计说明](spacecraft.md)。空间站与飞船各含三舱段、九组部件，支持一级拆解、隔离二级拆解、可中断聚合与反向，以及带字幕的课堂演示和知识面板。首页将悬浮的 T 字形组合体放在原小孔成像器材的中央位置，取消承托架和展台，统一为暖白、深灰、青绿色，光学实验台移至右侧；组合体正面朝向用户、缩放 `0.44` 后约占画面宽度四分之一，默认缓慢上下悬浮（暂停或减少动态时静止），聚焦机位同步收紧。教室陈设新增智慧大屏两侧与右墙的“感动中国人物”画像卡（五人，含姓名与简介），左侧墙空白窗格替换为“天宫空间站 / 嫦娥探月 / 天问一号”三幅航天科普海报，右侧层架改为火箭、机器人、月球车、陀螺、书籍、地球仪、奖杯与盆栽，角落绿植改为锥形花盆与多层叶片；原小孔成像展台缩放至 `0.62`，碰撞范围与聚焦机位同步调整。`pnpm verify` 通过定向 ESLint、构建、227 项单测、全库浏览器（含 `tests/spacecraft.mjs`）、`pack:it` 与 `test:host`；最终构建相对原版每帧绘制调用 533 对 567，帧间隔中位数 26.6/25.0 对 24.3/27.8 毫秒（本机 1280×800 短时采样）。限制：模型为虚构教学示意结构，未按实物比例复刻；旁白依赖系统中文语音；未测实体大屏、真机触控与持续硬件帧率；未发布。
