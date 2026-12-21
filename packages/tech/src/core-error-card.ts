// ⚠️ 由 scripts/sync-core.mjs 从 packages/core/src 生成，请勿手改；修改源文件后运行 node scripts/sync-core.mjs
import type { LitElement, PropertyValues } from "lit";
import type { EduError } from "./core-errors.ts";

/**
 * 可见错误卡：组件拒绝输入时，在组件顶部显示结构化错误，而不是静默保留旧画面。
 * 对 AI 的意义：截图或读取 DOM 即可发现输入错误；同时输出 console.warn 便于在终端读到。
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ctor<T> = abstract new (...args: any[]) => T;

const CARD_STYLE = [
  "display:grid",
  "gap:4px",
  "margin:0 0 12px",
  "padding:10px 14px",
  "border-radius:10px",
  "border:1px solid var(--_edu-err, var(--edu-swap, #ef4444))",
  "border-left-width:4px",
  "background:var(--_edu-err-soft, var(--edu-swap-soft, rgba(239,68,68,.16)))",
  "color:var(--_edu-text, inherit)",
  "font:var(--_edu-fs, 14px)/1.5 var(--_edu-font, system-ui, sans-serif)",
].join(";");

export interface ErrorCardHost {
  eduError: EduError | null;
  clearEduError(): void;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function withErrorCard<B extends Ctor<LitElement>>(
  Base: B,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): B & (abstract new (...args: any[]) => ErrorCardHost) {
  abstract class EduErrorCard extends Base implements ErrorCardHost {
    eduError: EduError | null = null;
    private eduCard?: HTMLElement;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    constructor(...args: any[]) {
      super(...args);
      this.addEventListener("edu:error", (e) => {
        if (e.target !== this) return;
        const detail = (e as CustomEvent).detail as { payload?: EduError } | undefined;
        const err = detail?.payload;
        if (!err || typeof err !== "object") return;
        this.eduError = err;
        console.warn(`[${this.localName}] 输入被拒绝 ${err.code} ${err.path}: ${err.message}`, err);
        this.requestUpdate();
      });
      this.wrapInputSetter();
    }

    clearEduError() {
      if (!this.eduError) return;
      this.eduError = null;
      this.requestUpdate();
    }

    /** 每次重新赋值 input 前清除旧错误；若新输入仍无效，校验会再次触发 edu:error。 */
    private wrapInputSetter() {
      let proto: object | null = Object.getPrototypeOf(this);
      let desc: PropertyDescriptor | undefined;
      while (proto && !(desc = Object.getOwnPropertyDescriptor(proto, "input"))) {
        proto = Object.getPrototypeOf(proto);
      }
      if (!desc?.set) return;
      const { get, set } = desc;
      Object.defineProperty(this, "input", {
        configurable: true,
        enumerable: true,
        get: get ? () => get.call(this) : undefined,
        set: (v: unknown) => {
          this.eduError = null;
          set.call(this, v);
          this.requestUpdate();
        },
      });
    }

    protected update(changed: PropertyValues) {
      super.update(changed);
      this.syncErrorCard();
    }

    private syncErrorCard() {
      const root = this.renderRoot as ShadowRoot | HTMLElement | undefined;
      if (!root) return;
      const err = this.eduError;
      if (!err) {
        this.eduCard?.remove();
        return;
      }
      if (!this.eduCard) {
        const card = document.createElement("div");
        card.setAttribute("role", "alert");
        card.setAttribute("data-edu-error", "");
        card.setAttribute("part", "error");
        card.setAttribute("style", CARD_STYLE);
        this.eduCard = card;
      }
      const card = this.eduCard;
      card.dataset.code = err.code;
      card.dataset.path = err.path;
      card.replaceChildren();
      const title = document.createElement("strong");
      title.textContent = `输入无效 · ${err.code} · ${err.path}`;
      const msg = document.createElement("span");
      msg.textContent = err.message;
      card.append(title, msg);
      if (err.hint) {
        const hint = document.createElement("small");
        hint.textContent = `修复建议：${err.hint}`;
        card.append(hint);
      }
      if (card.parentNode !== root || root.firstChild !== card) root.prepend(card);
    }
  }
  return EduErrorCard;
}
