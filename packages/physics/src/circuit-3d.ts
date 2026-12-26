import * as T from "three";
import { Edu3DStage, type Edu3DTheme } from "@cleverfengliang/core/3d";
import type { CircuitResult } from "./circuit.ts";
import { circuitBench } from "./circuit-model.ts";

export class Circuit3DStage extends Edu3DStage {
  private topology?: CircuitResult["topology"];
  private bench?: ReturnType<typeof circuitBench>;

  constructor(container: HTMLElement, theme: Edu3DTheme = "dark", on2D?: () => void) {
    super(container, {
      theme,
      on2D,
      cameraPos: [0, 7.25, 7.2],
      target: [0, 0.46, 0],
      fov: 34,
      gridSize: 16,
      floorRadius: 9,
      hint: "光点沿外电路电流方向移动 · 从电源正极到负极",
      views: [
        { label: "俯视", pos: [0, 10.5, .4], target: [0, 0.4, 0] },
        { label: "接线柱", pos: [1.8, 2.7, 4.6], target: [0, 0.53, 1.1] },
      ],
      onTick: (sec) => this.bench?.tick(sec),
    });
    if(this.reducedMotion)this.setAnimated(false);
  }
  setData(res: CircuitResult, emf: number, r1: number, r2: number, internalR: number) {
    if(!this.bench || this.topology!==res.topology){
      this.clearWorld();
      this.bench=circuitBench(this.world,res.topology);
      this.topology=res.topology;
    }
    const loads=this.bench.update(res,r1,r2);
    const p=this.palette;
    this.labels=[
      {pos:new T.Vector3(-.93,1.16,-1.29),title:`电源 E = ${emf} V`,sub:res.topology==="closed"?`内阻 r = ${internalR} Ω`:"理想电源 · r = 0",accent:p.signalCss},
      ...loads.map(({resistance,current,power},i)=>{
        const [x,z]=this.bench!.targets[i];
        return {
          pos:new T.Vector3(res.topology==="parallel"?(i?1.6:-1.6):x,.73,z),
          title:`R${i?"₂":"₁"} · ${resistance} Ω`,
          sub:`${current.toFixed(2)} A · ${power.toFixed(2)} W`,
          accent:res.atMaxPower?p.doneCss:p.focusCss,
          level:"primary" as const,
        };
      }),
    ];
  }
}
