# 统一组件契约草案

原子件、复合件、Hub 共用信封。版本 1 以 `packages/it/src/contracts.ts` 的严格 Zod Schema 作为运行时字段来源，同时导出 TS 输入类型，并在打包时生成 28 份 JSON Schema。三者均由同一定义派生，发布前用契约测试和独立安装夹具验证一致性。版本号以 packages/it/package.json 为准，工作区变更不代表已发布。

```ts
interface Input<C,D,S> {
  version: 1
  id: string
  kind: string
  config: C
  data: D
  state?: S
  materials?: Record<string, {color?: string, roughness?: number, metalness?: number}>
}
interface Output<T> {
  version: 1
  id: string
  kind: string
  seq: number
  action: string
  payload: T
  origin?: string
}
```

- input 通过元素 JS 属性整体传入，或初始化时读取直接子节点 application/json，属性优先。id 在宿主容器内唯一且挂载期不变，kind 与注册标签绑定。config 为行为，data 为领域输入，state 为可序列化交互快照。引擎对象与 DOM 不进入信封。
- 所有对象均拒绝未知字段。version 必须为 1，kind 必须与注册标签一致，config、data 和 state 的范围必须通过对应组件的 Schema。默认字段可省略，服务端快照必须能原样回写为受控 state。
- 存在 state 时由宿主控制，操作只发出意图，收到新输入才提交。省略时由组件维护，成功提交后发送变化。挂载期不切换模式。宿主回写不重复发事件。
- 使用 CustomEvent 的 detail 传 Output。edu:intent、edu:change、edu:error、edu:ready 在公开宿主元素上冒泡且 composed。内部子件采用私有回调而非公开冒泡事件，避免宿主捕获阶段重复收到，由组合件按公开语义重新发出一次。seq 按实例递增，origin 可记录子件 ID。宿主仅监听目标容器并按 id 分发。
- validate 后原子替换。可选项缺失使用组件卡默认值，非法值、未知字段、版本冲突返回 code、path、message 并保留上一有效快照。首次失败显示可读原因。纯文本渲染外部内容。
- 统一提供 snapshot()、reset()、dispose()。reset 恢复首次有效状态，受控时发重置意图。dispose 幂等，断开自动清理，重挂重新初始化。可播放组件另声明 play、pause、seek 能力。

## Hub 示例

```json
{"version":1,"id":"panel-a","kind":"hub","config":{"showReset":true},"data":{"players":[{"id":"left","score":3}]},"state":{"paused":false}}
```

按重置键只发送 edu:intent，action 为 reset，payload 为空对象。宿主决定是否清零并回传数据。双实例测试右侧分数必须不变。

## 风格和材质

首批实现范围以[模式与接入卡](pilot.md)为准。原生 CSS 自定义属性按祖先、实例、局部覆盖，提供 --edu-surface、--edu-text、--edu-accent、--edu-font、--edu-radius 等语义入口及公开 ::part。选中态、焦点和错误须可辨，不能只靠颜色。信息技术默认风格见接入卡。

首批公开的 3D 材质槽为 Q 的 `belt`。`materials.belt` 支持 `color`（六位十六进制色）、`roughness` 与 `metalness`（均为 0–1）。优先级依次为实例 `materials.belt`、组件继承样式上的 `--edu-mat-belt-color`、`--edu-mat-belt-roughness`、`--edu-mat-belt-metalness`，最后回退模型原值。适配器读取计算样式，挂载、输入更新及宿主调用 `refreshTheme()` 时同步，按实例复制被改材质。禁止换肤影响碰撞体、单位或判定阈值。
