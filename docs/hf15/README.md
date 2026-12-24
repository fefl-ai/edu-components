# HF15 2D / 3D 组件扩展实拍与验收

规格见 [hf15-expansion.md](../specs/hf15-expansion.md)。本批新增 `edu-recursion`、`edu-phy-wave`、`edu-phy-forces`、`edu-geo-seasons`，画廊 51→55 入口，工作区 manifest 53→57 标签；公开 edukit 仍为 53 个已发布标签。

## 分工与内核

- 主线实现递归、机械波内核与组件，并统一契约、画廊、课堂、Skill、测试和视觉复核。
- 经用户授权，两个子 agent 分别实现斜面摩擦与昼夜季节的文件切片；主线统一导出、浏览器断言、打包和实拍。
- 四件均复用纯函数内核、严格 schema、PlaybackController、错误卡与受控快照，不执行任意递归代码，不把动画当物理求解器。

## 实拍

- 递归：[基例压栈](recursion-mid.png)、[fib(4) 返回](recursion-fibonacci.png)。阶乘采用横向调用链，斐波那契树加宽居中，节点无重叠。
- 机械波：[同相加强](wave-inphase.png)、[反相相消](wave-opposite.png)。空间图与振动图共用时间、相位和固定观察点。
- 斜面：[3D 默认](forces-3d.png)、[35° 滑动](forces-sliding.png)、[2D 回退](forces-2d.png)。力矢量、临界判据和读数一致。
- 季节：[3D 真实地轴](seasons-3d.png)、[直立对照](seasons-upright.png)、[2D 图解](seasons-2d.png)。南北半球对照与赤纬、昼长同步。

## 当前验证

- 新增反例与契约测试通过：递归基例与调用数、静摩擦临界、质点不迁移与相位叠加、南北半球昼长和直立地轴。
- TypeScript 与本轮文件定向 ESLint 通过；`tests/standard.mjs` 检查 manifest、Skill、主题令牌、错误卡和计时器基线通过。
- `node scripts/hf15-shots.mjs` 产出 9 张实拍，浏览器错误为 0。
- `node scripts/host-smoke.mjs` 的 16 个干净宿主用例全部通过，包含新物理与地理标签。
- 公开 `node scripts/build-skill.mjs` 通过：7 学科参考、53 个发布标签，工作区候选未进入公开选件包。
- 生成器统一规范化参考文件 EOF，去除工作区段剥离后遗留的多余空行。

## 完整门禁与课堂

- `pnpm verify` 通过：219 项自动化测试、生产构建、55 个入口的浏览器/课堂回归、IT 29 标签本地包、2D 无 Three.js 与 3D 独立宿主。最近记录见 [verification.md](../verification.md)。
- 四件新组件在 1280×720、1366×768、1920×1080 的课堂容器均无纵向溢出。课堂修正包括递归树/侧栏压缩、季节双栏布局、斜面六读数单排与说明双栏。
- 课堂实拍：[递归](recursion-classroom.png)、[斜面](forces-classroom.png)、[季节](seasons-classroom.png)。
- 最终 9 张组件图与 3 张课堂图经 Pillow 检查均有非空像素与足够明暗变化；3D 截图另经浏览器实际查看，不把构建成功当作视觉通过。
- 子 agent 返回后，主线再次执行 TypeScript、定向 ESLint、受控意图、错误恢复、快照往返、独立宿主与视觉复核。

未测实体大屏、真机触控和持续硬件帧率；未执行 npm 发布、Git 提交或远程推送。
