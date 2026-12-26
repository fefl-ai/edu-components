import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {circuitLoads,type CircuitResult} from "./circuit.ts";

type Point=[number,number];
const y=.49;
const digitColors=[0x151519,0x662e16,0xcc201c,0xf57015,0xfad629,0x138849,0x2342bc,0x81289b,0x86868d,0xefeeed];
const gold=0xe6b24c;

/** Standalone bench for the museum and the detailed instrument. Paths run from + to −. */
export function circuitBench(group:T.Group,topology:CircuitResult["topology"],compact=false){
  const parallel=topology==="parallel";
  const series=topology==="series";
  const material=(color:number,metalness=.12,roughness=.42)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const brass=material(gold,.72,.26),steel=material(0xa1b4bf,.78,.28);
  const shell=material(0x10171e),plate=material(0x182a40,.25,.7);
  const ivory=material(0xdec39c,0,.52);
  const red=material(0xb71d13),black=material(0x090b0e);
  const pointMat=new T.MeshBasicMaterial({color:0x62ffe8,toneMapped:false});
  function add(g:T.BufferGeometry,m:T.Material,x:number,h:number,z:number){
    const item=new T.Mesh(g,m);
    item.position.set(x,h,z);group.add(item);return item;
  }
  function box(x:number,h:number,z:number,w:number,height:number,d:number,m:T.Material,r=.05){
    return add(new RoundedBoxGeometry(w,height,d,compact?1:3,r),m,x,h,z);
  }
  function rod(x:number,h:number,z:number,length:number,r:number,m:T.Material,horizontal=true){
    const item=add(new T.CylinderGeometry(r,r,length,compact?12:32),m,x,h,z);
    if(horizontal)item.rotation.z=Math.PI/2;
    return item;
  }
  box(0,.116,0,7.36,.23,4.5,shell,.115);
  box(0,.228,0,7.29,.045,4.44,brass);
  box(0,.259,0,7.26,.047,4.41,plate);
  if(!compact){
    const grid:number[]=[];
    for(let i=-10;i<=10;i++)grid.push(i*.34,.284,-2.04,i*.34,.284,2.04);
    for(let i=-6;i<=6;i++)grid.push(-3.4,.284,i*.34,3.4,.284,i*.34);
    const lines=new T.BufferGeometry();
    lines.setAttribute("position",new T.Float32BufferAttribute(grid,3));
    group.add(new T.LineSegments(lines,new T.LineBasicMaterial({color:0x9ac1cc,transparent:true,opacity:.23})));
    for(const x of [-3.4,3.4])for(const z of [-1.98,1.98]){
      rod(x,.3,z,.032,.065,brass,false);
      box(x,.319,z,.088,.008,.015,shell);
    }
  }
  function terminal(x:number,z:number){
    rod(x,.332,z,.09,.148,shell,false);
    rod(x,.438,z,.205,.077,brass,false);
    rod(x,.56,z,.093,.122,brass,false);
    if(!compact)box(x,.607,z,.152,.01,.022,shell);
  }

  // Model an adjustable source. No fixed cell voltage is printed on the shell.
  const rear=-1.29;
  box(-.91,.39,rear,2.86,.21,.94,shell);
  rod(-.88,.78,rear,2.35,.356,black);
  rod(-1.78,.78,rear,.54,.36,brass);
  rod(-1.47,.78,rear,.045,.357,ivory);
  for(const x of [-2.09,.327]) {
    rod(x,.78,rear,.09,.309,steel);
    box(x,.62,rear,.086,.5,.48,steel);
  }
  for(const x of [-1.78,-.045])box(x,1.14,rear,.25,.027,.052,x< -1?black:ivory);
  box(-1.78,1.14,rear,.052,.027,.25,black);
  // Return lead contains a fixed closed brass link.
  box(1.72,.369,rear,1.7,.175,.68,ivory);
  for(const x of [1.17,2.27])terminal(x,rear);
  box(1.72,.538,rear,1.2,.096,.14,brass);
  box(1.72,.602,rear,.54,.146,.23,shell);
  const targets:Point[]=series?[[-1.32,1.14],[1.32,1.14]]:parallel?[[0,.12],[0,1.45]]:[[0,1.1]];
  const rings=targets.map(([x,z])=>{
    rod(x,y,z,2.16,.044,steel);
    for(const side of [-1,1])terminal(x+side*1.06,z);
    const outline=[[0,-.67],[.13,-.67],[.19,-.64],[.22,-.56],[.22,-.46],[.2,-.39],[.2,.39],[.22,.46],[.22,.56],[.19,.64],[.13,.67],[0,.67]];
    const ceramic=add(new T.LatheGeometry(outline.map(([r,h])=>new T.Vector2(r,h)),compact?14:36),ivory,x,y,z);
    ceramic.rotation.z=Math.PI/2;
    return [-.332,-.172,-.012,.301].map(dx=>{
      const band=material(gold);
      const ring=rod(x+dx,y,z,.084,.203,band);
      return {band,ring};
    });
  });

  const trails:{path:T.CatmullRomCurve3;dots:T.InstancedMesh;branch:number;offset:number}[]=[];
  function wire(coords:Point[],mat:T.Material,branch=-1){
    const pts=coords.map(([x,z])=>new T.Vector3(x,y,z));
    const path=new T.CatmullRomCurve3(pts,false,"catmullrom",.27);
    add(new T.TubeGeometry(path,Math.max(8,pts.length*6),.067,compact?6:12),mat,0,0,0);
    const dots=new T.InstancedMesh(new T.SphereGeometry(.06,10,8),pointMat,Math.max(1,Math.round(path.getLength()/.55)));
    dots.frustumCulled=false;dots.userData.noShadow=true;
    group.add(dots);
    trails.push({path,dots,branch,offset:0});
  }
  const z=targets[0][1];
  const left=targets[0][0]-1.06,right=(series?targets[1][0]:targets[0][0])+1.06;
  wire([[-2.09,rear],[-2.8,rear],[-3.03,-1.03],[-3.03,z-.24],[-2.8,z]],red);
  wire([[-2.8,z],[left,z]],red,parallel?0:-1);
  wire([[right,z],[2.8,z]],black,parallel?0:-1);
  wire([[2.8,z],[3.03,z-.24],[3.03,-1.03],[2.8,rear],[2.27,rear]],black);
  wire([[1.17,rear],[.327,rear]],black);
  if(series)wire([[-.26,z],[.26,z]],red);
  if(parallel){
    for(const x of [-2.8,2.8])terminal(x,z);
    wire([[-2.8,z],[-2.8,1.22],[-2.57,1.45],[-1.06,1.45]],red,1);
    wire([[1.06,1.45],[2.57,1.45],[2.8,1.22],[2.8,z]],black,1);
  }
  const v=new T.Vector3(),mat=new T.Matrix4();
  let last=0,amps:number[]=[];
  function tick(sec:number){
    const dt=Math.max(0,Math.min(.08,sec-last));last=sec;
    for(const path of trails){
      const {dots,branch}=path;
      const speed=amps[branch+1]??0;
      path.offset=(path.offset+dt*speed/path.path.getLength())%1;
      for(let i=0;i<dots.count;i++){
        path.path.getPointAt(((i+.5)/dots.count+path.offset)%1,v);
        v.y+=.075;
        dots.setMatrixAt(i,mat.makeTranslation(v.x,v.y,v.z));
      }
      dots.instanceMatrix.needsUpdate=true;
    }
  }
  return {tick,targets,update(res:CircuitResult,r1:number,r2:number){
    const loads=circuitLoads(res,r1,r2);
    const factor=1.6/Math.max(res.current,1);
    amps=[res.current,...loads.map(l=>l.current)].map(a=>a*factor);
    loads.forEach(({resistance:r},i)=>{
      const n=r<10?r*10:r;
      const colors=[digitColors[Math.floor(n/10)],digitColors[n%10],r<10?gold:digitColors[0],gold];
      rings[i].forEach(({ring,band},j)=>{
        ring.visible=Number.isInteger(r);
        if(ring.visible)band.color.setHex(colors[j]);
      });
    });
    tick(last);
    return loads;
  }};
}
