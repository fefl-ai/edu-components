import { LitElement,html,svg,nothing } from "lit";
import {PlaybackController} from "@cleverfengliang/core/playback";
import {withErrorCard} from "@cleverfengliang/core/error-card";
import {scienceTokensStyles,registerScienceElement} from "./tokens.ts";
import {validateScienceInput,type ScienceComponentInput} from "./contracts.ts";
import {MOON_PHASES,evaluateMoon} from "./moon.ts";
import {moonStyles} from "./moon-styles.ts";
import type {createMoonStage} from "./moon-3d.ts";

export type ScienceMoonInput=ScienceComponentInput<"edu-sci-moon">;
type State=NonNullable<ScienceMoonInput["state"]>;
const initial:State={mode:"interactive",frame:0,params:{angleDeg:90}};

function phaseDisk(degrees:number){
  const {lightX,lightZ}=evaluateMoon(degrees);
  const side=lightX>=0?1:0;
  // 基于半圆与椭圆弧的正投影；弦月时终止线退化为直径。
  const arc=Math.abs(lightZ)*48;
  return svg`<svg viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="48" fill="rgb(18 33 55)" stroke="rgb(65 92 131)"/>
    <path fill="rgb(242 236 216)" d="M50 2 A48 48 0 0 ${side} 50 98 A${arc} 48 0 0 ${lightZ>0?side:1-side} 50 2"/>
  </svg>`;
}

const ticks=Array.from({length:120},(_,i)=>{
  const a=i*Math.PI/60,r=i%15===0?224:215;
  return svg`<path d="M${207*Math.cos(a)},${207*Math.sin(a)} L${r*Math.cos(a)},${r*Math.sin(a)}"/>`;
});
const stars=Array.from({length:495},(_,i)=>svg`<circle cx=${(i*317.539)%1100} cy=${(Math.sin(i*987.6)+1)*231%410} r=${i%13===0?1.12:.65} opacity=${.22+(i%5)*.13}/>`);
const icons=MOON_PHASES.map((_,i)=>phaseDisk(i*45));

export class ScienceMoonPanel extends withErrorCard(LitElement){
  static styles=[scienceTokensStyles,moonStyles];
  private state=structuredClone(initial);
  private baseline?:State;
  private source?:ScienceMoonInput;
  private seq=0;
  private pending?:number;
  private stage?:Awaited<ReturnType<typeof createMoonStage>>;
  private generation=0;
  private failed=false;
  private top=false;
  private playback=new PlaybackController(this,{tick:()=>this.tick()});
  get mode(){return this.state.mode;}
  get playing(){return this.playback.playing||this.pending!==undefined;}
  get frame(){return this.state.frame;}
  get params(){return {...this.state.params};}
  private get flatten(){return this.top?1:.56;}
  snapshot(){return structuredClone(this.state);}
  private emit(event:string,action:string,payload:unknown){
    this.dispatchEvent(new CustomEvent("edu:"+event,{bubbles:true,composed:true,detail:{
      version:1,id:this.source?.id??(this.id||this.localName),kind:this.localName,seq:++this.seq,action,payload,
    }}));
  }
  set input(value:ScienceMoonInput){
    const error=validateScienceInput(value,this.localName);
    if(error){this.pause();this.emit("error","validate",error);return;}
    const mode=value.config.mode??"interactive";
    const state=value.state??{mode,frame:0,params:mode==="demo"?{angleDeg:0}:value.data};
    const resume=state.mode==="demo"&&this.pending===state.frame&&value.id===this.source?.id;
    this.pause();
    this.source=structuredClone(value);
    this.state=structuredClone(state);
    this.baseline??=this.snapshot();
    if(resume&&this.frame<8)this.playback.play();
    this.requestUpdate();
  }
  private commit(action:string,next:State){
    if(this.source?.state){this.emit("intent",action,structuredClone(next));return;}
    this.state=structuredClone(next);
    this.requestUpdate();
    this.emit("change",action,this.snapshot());
  }
  setMode(mode:State["mode"]){
    if(mode===this.mode||!["demo","interactive"].includes(mode))return;
    this.pause();
    this.commit("mode",{mode,frame:0,params:mode==="demo"?{angleDeg:0}:this.params});
  }
  private demo(frame:number){
    this.commit("seek",{mode:"demo",frame,params:{angleDeg:frame*45}});
  }
  seek(index:number){
    if(!Number.isFinite(index)||this.mode!=="demo")return;
    this.pause();
    this.demo(Math.max(0,Math.min(8,Math.round(index))));
  }
  private tick():boolean{
    if(this.mode!=="demo"||this.frame>=8)return false;
    if(this.source?.state){
      this.playback.pause();
      this.pending=this.frame+1;
      this.demo(this.pending);
      return this.playback.playing;
    }
    this.demo(this.frame+1);
    return this.frame<8;
  }
  play(){
    if(!this.isConnected||this.playing)return;
    if(this.mode!=="demo"||this.frame>=8){
      if(this.source?.state){this.pending=0;this.requestUpdate();this.demo(0);return;}
      this.demo(0);
    }
    this.playback.play();
  }
  pause(){
    this.playback.pause();
    if(this.pending!==undefined){this.pending=undefined;this.requestUpdate();}
  }
  reset(){this.pause();this.top=false;this.requestUpdate();this.commit("reset",this.baseline??initial);}
  restore(state:State){
    const error=validateScienceInput({version:1,id:"restore",kind:this.localName,config:{},data:initial.params,state},this.localName);
    if(error){this.emit("error","restore",error);return;}
    this.pause();this.commit("restore",state);
  }
  connectedCallback(){
    super.connectedCallback();
    if(!this.source){
      const raw=this.querySelector(':scope > script[type="application/json"]')?.textContent;
      if(raw){
        try{this.input=JSON.parse(raw);}
        catch{this.emit("error","parse",{code:"JSON",message:"无法解析月相输入",path:"input"});}
      }
    }
    this.failed=false;
    void this.mount(++this.generation);
  }
  private async mount(generation:number){
    await this.updateComplete;
    if(generation!==this.generation)return;
    try{
      const {createMoonStage}=await import("./moon-3d.ts");
      if(generation!==this.generation)return;
      const stage=await createMoonStage(this.renderRoot.querySelector("canvas")!,this.renderRoot.querySelector<SVGSVGElement>(".dial")!,this.renderRoot.querySelector<HTMLElement>(".disk")!);
      if(generation!==this.generation){stage.dispose();return;}
      this.stage=stage;
    }catch{
      if(generation!==this.generation)return;
      this.failed=true;
    }
    this.requestUpdate();
    this.emit("ready","mount",{view:this.failed?"2d":"3d"});
  }
  updated(){this.stage?.update(this.params.angleDeg,this.flatten);}
  dispose(){this.pause();++this.generation;this.stage?.dispose();this.stage=undefined;}
  disconnectedCallback(){this.dispose();super.disconnectedCallback();}
  private select(angleDeg:number){
    this.pause();
    this.commit("angle",{mode:"interactive",frame:0,params:{angleDeg}});
  }
  private point(event:PointerEvent){
    const dial=event.currentTarget as SVGSVGElement;
    if(event.type==="pointerdown"&&event.button===0)dial.setPointerCapture(event.pointerId);
    if(!dial.hasPointerCapture(event.pointerId))return;
    const matrix=dial.getScreenCTM();
    if(!matrix)return;
    const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
    const x=p.x-294,y=(180-p.y)/this.flatten;
    if(Math.hypot(x,y)<65)return;
    this.select((Math.round(Math.atan2(y,x)*180/Math.PI)+360)%360);
  }
  render(){
    const {angleDeg}=this.params;
    const m=evaluateMoon(angleDeg);
    const x=294+211*Math.cos(m.angle),y=180-211*Math.sin(m.angle)*this.flatten;
    const demo=this.mode==="demo";
    return html`
      <div class="bar">
        <div class="seg">
          <button aria-pressed=${!demo} @click=${()=>this.setMode("interactive")}>交互</button>
          <button aria-pressed=${demo} @click=${()=>this.setMode("demo")}>演示</button>
        </div>
        <span class="caption">${demo?`第 ${this.frame+1} / 9 步 · 从朔到下一次朔`:"北向朝上看月面 · 拖动轨道或选择月相"}</span>
        <div class="group">
          ${demo?html`<button ?disabled=${!this.frame} @click=${()=>this.seek(this.frame-1)}>上一步</button>
          <button ?disabled=${this.frame===8} @click=${()=>this.seek(this.frame+1)}>下一步</button>`:nothing}
          <button @click=${this.reset}>重置</button>
        </div>
      </div>
      <section class="sky" part="stage">
        <div class="instruments">
          <svg class="stars" viewBox="0 0 1100 410" preserveAspectRatio="none" fill="rgb(193 221 255)" aria-hidden="true">${stars}</svg>
          <div class="orbit">
            <span class="heading">轨道视角</span>
            <div class="views">${["斜视","俯视"].map((v,i)=>html`<button aria-pressed=${this.top===!!i} @click=${()=>{this.top=!!i;this.requestUpdate();}}>${v}</button>`)}</div>
            <svg viewBox=${this.top?"-26 -81 668 522":"0 0 640 360"} class="dial" role="img" aria-label="月球相对太阳方向逆时针转过 ${angleDeg} 度" @pointerdown=${this.point} @pointermove=${this.point}>
              <g transform="translate(294 180) scale(1 ${this.flatten})" stroke="var(--ice)" fill="none">
                <circle r="211" opacity=".88"/>${ticks}
              </g>
              <g text-anchor="middle">
                <text x="57" y="185">180°</text><text x="524" y="185">0°</text>
                <text x="294" y=${180-211*this.flatten-25}>90°</text><text x="294" y=${180+211*this.flatten+35}>270°</text>
              </g>
              <path d="M294 180 L${x} ${y}" stroke="var(--ice)" stroke-dasharray="6 5" stroke-width="2"/>
              <circle cx=${x} cy=${y} r="21" stroke="var(--ice)" fill="none"/>
              <g fill="var(--gold)" stroke="var(--gold)">
                ${[-2,-1,0,1,2].map(i=>svg`<path transform="translate(552 ${180+i*34})" d="M0 0L10 -3L8 0L10 3Z M6 0 H86"/>`)}
              </g>
              <text class="solar" x="566" y="85">太阳光</text>
              ${!this.stage?svg`<circle cx="294" cy="180" r="56" fill="rgb(31 108 175)"/><path d="M294 124a56 56 0 0 0 0 112" fill="rgb(9 43 74)"/>
                <circle cx=${x} cy=${y} r="17" fill="rgb(41 56 72)"/><path transform="translate(${x} ${y})" d="M0 -17a17 17 0 0 1 0 34" fill="white"/>`:nothing}
            </svg>
            <span class="readout">${this.failed?"平面示意 · ":""}日月相对角 ${angleDeg}°　周期约 29.5 天</span>
          </div>
          <div class="ground">
            <span class="heading">地球视角</span>
            <strong class="phase" aria-live="polite">${angleDeg%45?"接近":""}${m.name}</strong>
            <div class="numbers"><span>月龄 <b>${m.days.toFixed(1)}</b> 天</span><span>亮面 <b>${(m.illuminated*100).toFixed(1)}%</b></span></div>
            <div class="disk">${!this.stage?phaseDisk(angleDeg):nothing}</div>
          </div>
          <canvas aria-hidden="true"></canvas>
        </div>
        <div class="deck">
          <button class="play" aria-label=${this.playing?"暂停":"播放月相演示"} @click=${()=>this.playing?this.pause():this.play()}>
            <svg width="22" height="22" viewBox="0 0 22 22" fill="currentColor"><path d=${this.playing?"M4 3h5v16H4z M13 3h5v16h-5z":"M5 2L20 11L5 20Z"}/></svg>
          </button>
          <div class="rail">${MOON_PHASES.map((name,i)=>html`<button aria-pressed=${i===m.index} @click=${()=>demo?this.seek(i):this.select(i*45)}>${icons[i]}${name}</button>`)}</div>
        </div>
      </section>
      <label class="moon-slider">日月相对角<input type="range" aria-label="日月相对角" min="0" max="360" .value=${String(angleDeg)} @input=${(e:Event)=>this.select(Number((e.target as HTMLInputElement).value))}/><output>${angleDeg}°</output></label>
      <p class="note">太阳始终照亮月球的一半。我们看到的亮面比例随观察方向改变。图中放大了地球与月球，采用匀速圆轨道，忽略月食与轨道倾角，暗面已提亮。</p>
    `;
  }
}
export function registerScienceMoon(){ registerScienceElement("edu-sci-moon",ScienceMoonPanel); }
