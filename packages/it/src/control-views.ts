import { html } from "lit";
import type { Panel } from "./base";

// The embedding panel owns state and events. Standalone controls use the same views.
export function parameters(
  panel: Panel<unknown>,
  change: (key: string, value: number) => void,
) {
  if (!panel.parameterFields.length) return null;
  const values = panel.data;
  return html`<section>
    ${panel.parameterFields.map(
      ([key, label, min, max, step]) =>
        html` <label
          >${label}<b>${values[key]}</b>
          <input
            type="range"
            aria-label=${label}
            min=${min}
            max=${max}
            step=${step}
            .value=${String(values[key])}
            ?disabled=${panel.mode !== "interactive"}
            @input=${(e: Event) => {
              const el = e.currentTarget as HTMLInputElement;
              change(key, el.valueAsNumber);
              el.value = String(panel.data[key]);
            }}
          />
        </label>`,
    )}
  </section>`;
}
export function playback(panel: Panel<unknown>) {
  const { frame, count, mode, playing } = panel;
  const move = (n: number) => {
    panel.pause();
    panel.seek(n);
  };
  return html`<footer>
    <button @click=${() => panel.reset()}>重置</button>
    ${mode === "demo" ? html`<button class="primary" @click=${() => (playing ? panel.pause() : panel.play())}>${playing ? "暂停" : frame === count - 1 ? "重播" : "播放"}</button>` : ""}
    ${
      mode === "roam"
        ? html`拖动环绕 · 滚轮缩放 · 右键平移`
        : html` <button ?disabled=${!frame} @click=${() => move(frame - 1)}>
              上一步
            </button>
            <input
              type="range"
              aria-label="进度"
              aria-valuetext=${`第 ${frame + 1} 帧，共 ${count} 帧`}
              max=${count - 1}
              .value=${String(frame)}
              @input=${(e: Event) => {
                const el = e.currentTarget as HTMLInputElement;
                move(el.valueAsNumber);
                el.value = String(panel.frame);
              }}
            />
            <span>${frame + 1} / ${count}</span>
            <button
              ?disabled=${frame === count - 1}
              @click=${() => move(frame + 1)}
            >
              下一步
            </button>`
    }
  </footer>`;
}
