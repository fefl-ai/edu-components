import * as T from "three";
import {Edu3DStage, type Edu3DTheme} from "@cleverfengliang/core/3d";
import {sidePoint,capPoint,type CylinderModel} from "./cylinder.ts";

const SEGMENTS=192;
const CENTER=3.3;
const up=new T.Vector3(0,1,0);

function createCap(){
  const group=new T.Group();
  const base=new T.Mesh(new T.CircleGeometry(1,96),new T.MeshStandardMaterial({
    color:0xffab14,side:T.DoubleSide,metalness:.23,roughness:.49,envMapIntensity:.35,
  }));
  const edge=new T.Mesh(new T.TorusGeometry(1,.018,8,96),new T.MeshStandardMaterial({
    color:0xffdb73,metalness:.6,roughness:.25,
  }));
  const pivot=new T.Mesh(new T.SphereGeometry(.038,12,8),new T.MeshBasicMaterial({color:0x57340c}));
  const line=new T.Mesh(new T.CylinderGeometry(.012,.012,.9,10),pivot.material);
  line.rotation.z=Math.PI/2;
  line.position.x=.45;
  const arrow=new T.Mesh(new T.ConeGeometry(.047,.09,10),pivot.material);
  arrow.rotation.z=-Math.PI/2;
  arrow.position.x=.93;
  group.add(base,edge,pivot,line,arrow);
  return group;
}

function gridSheet(){
  const scale={value:new T.Vector2()};
  const mat=new T.MeshStandardMaterial({
    color:0x067878,roughness:.48,metalness:.22,side:T.DoubleSide,envMapIntensity:.32,
  });
  mat.onBeforeCompile=shader=>{
    shader.uniforms.paperSize=scale;
    shader.vertexShader="varying vec2 gridUv;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\n gridUv = uv;");
    shader.fragmentShader="varying vec2 gridUv; uniform vec2 paperSize;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec2 cell = (gridUv-.5)*paperSize;
      vec2 line = abs(fract(cell-.5)-.5) / max(fwidth(cell),vec2(.00001));
      float ink = 1.-smoothstep(.15, .94, min(line.x,line.y));
      float border = 1.-smoothstep(.0,1.6,min(gridUv.y,1.-gridUv.y)/max(fwidth(gridUv.y),.00001));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.21,.92,.83),.54*ink);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.68,1.,.95),border);
    `);
  };
  const mesh=new T.Mesh(new T.PlaneGeometry(1,1,SEGMENTS,1),mat);
  return {mesh,scale};
}

export class CylinderStage extends Edu3DStage{
  private paper=gridSheet();
  private assembly=new T.Group();
  private caps=[createCap(),createCap()];
  private cuts=[-1,1].map(()=>new T.Mesh(new T.CylinderGeometry(.038,.038,1,12),new T.MeshBasicMaterial({color:0xff7825})));
  private pins=[-1,1].map(()=>new T.Mesh(new T.CylinderGeometry(.065,.065,.36,16),new T.MeshStandardMaterial({color:0xe08f29,metalness:.55,roughness:.28})));

  constructor(host:HTMLElement,theme:Edu3DTheme,on2D:()=>void){
    super(host,{theme,on2D,cameraPos:[4.3,5.35,11.8],target:[0,CENTER,0],fov:34,
      views:[{label:"正视",pos:[0,CENTER,12],target:[0,CENTER,0]},
        {label:"俯视",pos:[0,15,.02],target:[0,CENTER,0]}],
      hint:"橙色为剪开的母线 · 方格边长 1 cm · 拖动旋转",
    });
    this.controls.maxPolarAngle=Math.PI/2;
    this.assembly.add(this.paper.mesh,...this.caps,...this.cuts,...this.pins);
    this.world.add(this.assembly);
    this.pins.forEach(mesh=>mesh.quaternion.setFromUnitVectors(up,new T.Vector3(1,0,0)));
  }
  setData(m:CylinderModel){
    const {radius,height,hinge}=m;
    const scale=5.42/(height+4*radius);
    this.assembly.scale.setScalar(scale);
    this.assembly.position.set(0,CENTER,-scale*sidePoint(m,0,1)[2]/2);
    this.paper.scale.value.set(m.perimeter,height);
    const geometry=this.paper.mesh.geometry;
    const positions=geometry.getAttribute("position");
    const normal=geometry.getAttribute("normal");
    for(let i=0;i<=SEGMENTS;i++){
      const u=i/SEGMENTS;
      const a=(u-.5)*m.perimeter*m.curvature;
      for(let j=0;j<2;j++){
        const n=j*(SEGMENTS+1)+i;
        positions.setXYZ(n,...sidePoint(m,u,j===0?1:-1));
        normal.setXYZ(n,-Math.sin(a),0,Math.cos(a));
      }
    }
    positions.needsUpdate=normal.needsUpdate=true;
    geometry.computeBoundingSphere();
    for(const [i,sign] of ([[0,-1],[1,1]] as const)){
      const cap=this.caps[i];
      cap.position.set(...capPoint(m,sign,1));
      cap.scale.setScalar(radius);
      cap.rotation.x=sign*(Math.PI/2-hinge);
      this.pins[i].position.set(...capPoint(m,sign,0));
      const [x,,z]=sidePoint(m,i,sign);
      this.cuts[i].position.set(x,0,z);
      this.cuts[i].scale.y=height;
      this.cuts[i].visible=i===0||m.progress>30;
    }
  }
}
