import {css} from "lit";
export const moonStyles=css`
  *{box-sizing:border-box}
  :host{color:var(--_edu-text);font:var(--_edu-fs)/1.45 var(--_edu-font)}
  .bar{margin-bottom:10px}
  .bar .caption{color:var(--_edu-muted);font-size:14px}
  .sky{
    --sky-ink:rgb(235 246 255);--ice:rgb(86 232 250);--gold:rgb(255 211 113);
    --rule:rgb(108 198 242 / .32);
    color:var(--sky-ink);background:radial-gradient(ellipse at 30% 130%,rgb(17 65 111),transparent 62%),rgb(4 12 28);
    border:1px solid var(--rule);border-radius:var(--_edu-radius);overflow:hidden;
  }
  .instruments{display:grid;position:relative;grid-template-columns:63% 37%;height:clamp(345px,36cqw,510px);isolation:isolate}
  .stars,canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
  .stars{z-index:-1;opacity:.78}
  .orbit,.ground{position:relative;min-width:0}
  .ground{border-left:1px solid var(--rule);display:flex;flex-direction:column;align-items:center;padding:34px 8px 14px;background:radial-gradient(ellipse at 50% 60%,rgb(42 83 134 / .25),transparent 68%)}
  .heading{position:absolute;top:14px;left:18px;font-weight:700;font-size:16px;letter-spacing:.06em;display:flex;gap:9px;align-items:center}
  .heading:before{content:"";width:8px;height:8px;border-radius:50%;background:var(--ice);box-shadow:0 0 12px var(--ice)}
  .heading:after{content:"";position:absolute;top:calc(100% + 6px);left:0;right:-45px;height:1px;background:linear-gradient(90deg,var(--ice),transparent)}
  .views{position:absolute;right:12px;top:10px;display:flex;gap:4px}
  .sky button{color:inherit;background:transparent;border:1px solid transparent;min-height:32px;padding:3px 10px}
  .sky button[aria-pressed=true]{background:rgb(0 193 225 / .15);border-color:var(--ice);color:var(--ice)}
  .dial{width:100%;height:calc(100% - 68px);position:absolute;inset:42px 0 auto;cursor:crosshair;touch-action:none}
  .dial text{font:16px var(--_edu-mono);fill:var(--sky-ink)}
  .dial .solar{fill:var(--gold);font:16px var(--_edu-font)}
  .readout{position:absolute;bottom:10px;left:18px;font-size:13px;color:var(--sky-ink);opacity:.85}
  .phase{margin:10px 0 4px;font:700 clamp(25px,2.6cqw,38px)/1.2 Songti SC,serif;letter-spacing:.13em;color:rgb(255 243 212)}
  .numbers{display:flex;flex-wrap:wrap;gap:5px 16px;justify-content:center;font-size:14px}
  b{font:700 1.35em var(--_edu-mono);color:var(--gold)}
  .disk{flex:1;min-height:0;width:95%;margin-top:8px;position:relative}
  .disk svg{width:100%;height:100%;position:absolute}
  .deck{border-top:1px solid var(--rule);background:rgb(6 24 47 / .84);display:grid;grid-template-columns:auto 1fr;align-items:center;padding:12px 22px;gap:20px}
  .sky .play{width:50px;height:50px;border-radius:50%;border:2px solid var(--gold);color:var(--gold);box-shadow:0 0 19px rgb(255 194 71 / .18);display:grid;place-items:center}
  .rail{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:3px;position:relative}
  .rail:before{content:"";height:1px;background:var(--rule);position:absolute;left:6%;right:6%;top:36%;pointer-events:none}
  .rail button{display:grid;justify-items:center;gap:5px;position:relative;font-size:14px;padding:4px}
  .rail svg{width:clamp(29px,3.4cqw,46px);border-radius:50%;background:rgb(13 27 48);box-shadow:0 0 0 1px var(--rule)}
  .rail button[aria-pressed=true] svg{box-shadow:0 0 12px var(--ice),0 0 0 2px var(--ice)}
  .moon-slider{display:flex;align-items:center;gap:15px;margin-top:12px;font-variant-numeric:tabular-nums}
  input{flex:1;min-width:0;accent-color:var(--_edu-accent)}
  output{width:5ch;text-align:right}
  .note{font-size:14px;color:var(--_edu-muted);margin:8px 0 0}
  :host([data-classroom]) .instruments{height:clamp(240px,38vh,430px)}
  :host([data-classroom]) .note,:host([data-classroom]) .bar{display:none}
  @media(max-height:850px){
    :host(:not([data-classroom])) .instruments{height:clamp(280px,42vh,360px)}
    .rail svg{width:31px}
    .deck{padding-block:7px}
    .phase{font-size:25px}
  }
  @container(max-width:720px){
    :host(:not([data-classroom])) .instruments,
    :host([data-classroom]) .instruments{grid-template-columns:1fr;height:auto}
    .orbit{height:310px}
    .ground{height:270px;padding:44px 14px 16px;border-top:1px solid var(--rule);border-left:none}
    .phase{font-size:29px}
    .numbers{gap:4px 11px}
    .disk{width:min(68%,232px);min-height:150px;margin-top:4px}
    .readout{left:14px;font-size:11.5px}
    .deck{padding:10px;gap:10px}
    .rail{grid-template-columns:repeat(4,1fr)}
    .rail:before{display:none}
    .rail button{min-height:64px;font-size:12px;gap:3px}
    .sky .play{width:46px;height:46px}
    .bar .caption{display:none}
    .moon-slider{font-size:13px;gap:9px}
    .note{font-size:12.5px;line-height:1.55}
  }
`;
