import { Loops } from "./loop-panel";
export { Loops } from "./loop-panel";
import { registerParameter, registerPlayback } from "./controls";
export * from "./controls";
import { registerWaveform } from "./waveform";
export { Waveform, registerWaveform } from "./waveform";
import { registerScatter } from "./scatter";
export { Scatter, registerScatter } from "./scatter";
import { registerRecordTable } from "./record-table";
export { RecordTable, registerRecordTable } from "./record-table";
import { registerLinkedAnalysis } from "./linked-analysis";
export { LinkedAnalysis, registerLinkedAnalysis } from "./linked-analysis";
import { registerClustering } from "./clustering-panel";
export { Clustering, registerClustering } from "./clustering-panel";
import { registerAssociation } from "./association-panel";
export { Association, registerAssociation } from "./association-panel";
import { registerKnn } from "./knn-panel";
export { KnnPanel, registerKnn } from "./knn-panel";
import { registerCleaning } from "./cleaning-panel";
export { CleaningPanel, registerCleaning } from "./cleaning-panel";
import { registerStreamSampling } from "./stream-panel";
export { StreamSamplingPanel, registerStreamSampling } from "./stream-panel";
import { registerPathfinding } from "./pathfinding-panel";
export { PathfindingPanel, registerPathfinding } from "./pathfinding-panel";
import { registerSequence } from "./sequence-panel";
export { SequencePanel, registerSequence } from "./sequence-panel";
import { registerFlowchart } from "./flowchart-panel";
export { FlowchartPanel, registerFlowchart } from "./flowchart-panel";
import { registerEncoding } from "./encoding-panel";
export { EncodingPanel, registerEncoding } from "./encoding-panel";
import { registerBinary } from "./binary-panel";
export { BinaryPanel, registerBinary } from "./binary-panel";
import { registerSortSearch } from "./sort-search-panel";
export { SortSearchPanel, registerSortSearch } from "./sort-search-panel";
import { registerStructures } from "./structures-panel";
export { StructuresPanel, registerStructures } from "./structures-panel";
import { registerNetwork } from "./network-panel";
export { NetworkPanel, registerNetwork } from "./network-panel";
import { registerControlLoop } from "./control-loop-panel";
export { ControlLoopPanel, registerControlLoop } from "./control-loop-panel";
import { registerSecurity } from "./security-panel";
export { SecurityPanel, registerSecurity } from "./security-panel";
import { registerQaRules } from "./qa-rules-panel";
export { QaRulesPanel, registerQaRules } from "./qa-rules-panel";
import { registerLogicCpu } from "./logic-cpu-panel";
export { LogicCpuPanel, registerLogicCpu } from "./logic-cpu-panel";
import { registerRecursion } from "./recursion-panel";
export { RecursionPanel, registerRecursion } from "./recursion-panel";
export * from "./recursion";
import { Expression } from "./expression-panel";
export { Expression } from "./expression-panel";
import { Signal } from "./signal-panel";
export { Signal, registerSignal } from "./signal-panel";
import { html } from "lit";
import { Panel, register } from "./base";
import { renderLegend } from "./tokens";
import { branch, scenarios } from "./kernels";
type Fields = Panel["fields"];
export class Branch extends Panel {
  title = "条件分支";
  fields: Fields = [
    ["x", "输入 x", 0, 100, 1, 60],
    ["threshold", "阈值", 0, 100, 1, 60],
    ["scenario", "案例", 0, 2, 1, 0],
  ];
  get parameterFields() {
    return this.fields.slice(0, this.data.scenario ? 1 : 2);
  }
  trace() {
    const { x, threshold, scenario } = this.data;
    return branch(x, threshold, scenario);
  }
  get count() {
    return this.trace().length;
  }
  private choose(scenario: number) {
    if (this.mode !== "interactive") return;
    const params = this.data;
    if (!params.scenario && scenario) params.x = 0;
    if (params.scenario && !scenario) params.x = params.threshold;
    this.apply("parameter", {
      params: { ...params, scenario },
      frame: 0,
      mode: this.mode,
    });
  }
  view() {
    const { x, threshold, scenario } = this.data;
    const { conditions, outputs } = scenarios[scenario];
    const f = this.trace()[this.frame];
    const row = (line: number, content: unknown) =>
      html`<div
        class=${f.line === line ? "active" : ""}
        style="white-space:pre-wrap;overflow-wrap:anywhere"
      >${[f.line === line ? "▶" : " ", " ", line + 1, "  ", content]}</div>`;
    const condition = (text: string, line: number) => {
      if (f.skipped.length && line === 1) {
        const start = Math.min(...f.skipped);
        return html`${text.slice(0, start)}<s
            style="color:var(--_edu-compare)"
            >${text.slice(start)}</s
          >`;
      }
      if (f.at === undefined || line !== f.line) return text;
      const at = f.at;
      const token = text.slice(at).match(/^[a-z0-9]+|^[!<>=]=|^./i)?.[0] ?? "";
      return html`${text.slice(0, at)}<mark
          style="background:var(--_edu-compare);color:var(--_edu-on-accent)"
          >${token}</mark
        >${text.slice(at + token.length)}`;
    };
    return html`<div class="row" style="margin:16px 0">
        ${scenarios.map((item, i) => html`<button ?disabled=${this.mode !== "interactive"} aria-pressed=${i === scenario} @click=${() => this.choose(i)}>${item.name}</button>`)}
      </div>
      ${renderLegend([
        { label: "当前执行行 ▶", color: "var(--_edu-accent)" },
        { label: "命中求值 / 短路跳过", color: "var(--_edu-compare)" },
      ])}
      <article style="margin-top:10px">
        <pre>
${row(0, scenario ? "x = " + x : "x, threshold = " + x + ", " + threshold)}${outputs.map((out, i) => html`${row(1 + 2 * i, conditions[i] ? html`${i ? "elif" : "if"} ${condition(conditions[i], 1 + 2 * i)}:` : "else:")}${row(2 + 2 * i, '    print("' + out + '")')}`)}</pre>
        <aside>
          <small>第 ${this.frame + 1} 步 · 代码第 ${f.line + 1} 行</small>
          <strong aria-live="polite">${f.label}</strong>
          ${outputs.map((out, i) => html`<div class="row" style="padding:9px 0;border-bottom:1px solid var(--line);justify-content:space-between"><span>${i === conditions.length ? "else" : i ? "elif" : "if"} · ${out}</span><span style="color:var(--ink);font-weight:600">${f.paths[i]}</span></div>`)}
          ${f.skipped.length ? html`<p role="status">左侧为 ${scenario === 1 ? "False，and 结果已为假" : "True，or 结果已为真"}。跳过 10 / x &gt; 2，未执行除法。</p>` : ""}
          <small style="margin-top:12px">标准输出</small
          ><output>${f.out[0] ?? "—"}</output>
        </aside>
      </article>
      <p>
        ${scenario ? "将 x 设为 0、4、5，比较右侧是否执行，以及最终进入哪条分支。" : "将 x 调到阈值两侧，再试试恰好相等时的路径。"}
      </p>`;
  }
}
export function register2D() {
  registerWaveform();
  registerScatter();
  registerRecordTable();
  registerLinkedAnalysis();
  registerClustering();
  registerAssociation();
  registerKnn();
  registerCleaning();
  registerStreamSampling();
  registerPathfinding();
  registerSequence();
  registerFlowchart();
  registerEncoding();
  registerBinary();
  registerSortSearch();
  registerStructures();
  registerNetwork();
  registerControlLoop();
  registerSecurity();
  registerQaRules();
  registerLogicCpu();
  registerRecursion();
  registerParameter();
  registerPlayback();
  register("edu-signal", Signal);
  register("edu-expression", Expression);
  register("edu-branch", Branch);
  register("edu-loop", Loops);
}
