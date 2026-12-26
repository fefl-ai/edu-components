import * as T from "three";
import {evaluateMoon} from "./moon.ts";

const vertexShader = `
varying vec2 atlas;
varying vec3 n;
void main() {
  atlas = uv;
  n = normalMatrix * normal;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
}`;
const fragmentShader = `
uniform sampler2D surface;
uniform vec3 sun;
uniform bool air;
varying vec2 atlas;
varying vec3 n;
void main() {
  vec3 N=normalize(n);
  vec3 tex=texture2D(surface,atlas).rgb;
  float mu=dot(N,sun);
  float diffuse=pow(max(0.,mu),air ? 0.62 : 0.37);
  float limb=pow(max(0.,1.-N.z),3.);
  vec3 earthshine=vec3(.018,.034,.075);
  vec3 color=tex*(earthshine+diffuse*(air ? 2.1 : 1.52));
  if(air) color+=vec3(.08,.36,.89)*(.03+limb*(.32+diffuse));
  else color+=vec3(.13,.17,.25)*limb*.16;
  gl_FragColor=vec4(color,1.);
  #include <colorspace_fragment>
}`;

/** 将真实球面绘制到同一正交画布，像素单位与下层仪表的 viewBox 对齐。 */
export async function createMoonStage(canvas: HTMLCanvasElement, orbit: SVGSVGElement, disk: HTMLElement){
  const [earthImage,moonImage]=[new Image(),new Image()];
  earthImage.src=new URL("./atlas/earth.jpg",import.meta.url).href;
  moonImage.src=new URL("./atlas/moon.jpg",import.meta.url).href;
  await Promise.all([earthImage.decode(),moonImage.decode()]);
  const gl=canvas.getContext("webgl2",{alpha:true,antialias:true});
  if(!gl)throw new Error("WebGL2 unavailable");
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  const camera=new T.OrthographicCamera(0,1,1,0,1,5000);
  camera.position.z=2000;
  const scene=new T.Scene();
  const sphere=new T.SphereGeometry(1,96,64);
  function atlas(image:HTMLImageElement){
    const map=new T.Texture(image);
    map.colorSpace=T.SRGBColorSpace;
    map.needsUpdate=true;
    return map;
  }
  const earthMap=atlas(earthImage),moonMap=atlas(moonImage);
  function body(texture:T.Texture){
    const mat=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{
      surface:{value:texture},sun:{value:new T.Vector3(1,0,0)},air:{value:texture===earthMap},
    }});
    const mesh=new T.Mesh(sphere,mat);
    scene.add(mesh);
    return mesh;
  }
  const earth=body(earthMap),moon=body(moonMap),nearSide=body(moonMap);
  nearSide.rotation.y=-Math.PI/2;
  const axis=new T.Vector3(1,0,0),north=new T.Vector3(0,0,1);
  let angleDeg=90,flatness=0.55;
  let width=0,height=0;
  function draw(){
    const rect=canvas.getBoundingClientRect();
    if(!rect.width || !rect.height)return;
    if(rect.width!==width || rect.height!==height){
      width=rect.width;height=rect.height;
      renderer.setPixelRatio(Math.min(2,window.devicePixelRatio));
      renderer.setSize(width,height,false);
      camera.right=width;camera.top=height;
      camera.updateProjectionMatrix();
    }
    const area=orbit.getBoundingClientRect(),lens=disk.getBoundingClientRect();
    const k=Math.min(area.width/(flatness===1?668:640),area.height/(flatness===1?522:360));
    const cx=area.left-rect.left+area.width/2-(flatness===1?14:26)*k;
    const cy=rect.bottom-area.top-area.height/2;
    const {angle,lightX,lightZ}=evaluateMoon(angleDeg);
    const tilt=-Math.acos(flatness);
    earth.position.set(cx,cy,0);
    earth.scale.setScalar(61*k);
    earth.rotation.set(Math.PI/2+tilt,-3.1,0);
    moon.position.set(211*k*Math.cos(angle),211*k*Math.sin(angle),0)
      .applyAxisAngle(axis,tilt).add(earth.position);
    moon.scale.setScalar(17*k);
    // 近月面中心（纹理经度 0，对应 +X）始终指向地心。
    moon.quaternion.setFromAxisAngle(axis,tilt)
      .multiply(new T.Quaternion().setFromAxisAngle(north,angle+Math.PI))
      .multiply(new T.Quaternion().setFromAxisAngle(axis,Math.PI/2));
    nearSide.position.set(lens.left-rect.left+lens.width/2,rect.bottom-lens.top-lens.height/2,0);
    nearSide.scale.setScalar(Math.min(lens.width,lens.height)*.49);
    nearSide.material.uniforms.sun.value.set(lightX,0,lightZ);
    renderer.render(scene,camera);
  }
  const resize=new ResizeObserver(draw);
  resize.observe(canvas);resize.observe(disk);resize.observe(orbit);
  return {
    update(degrees:number,flatten:number){angleDeg=degrees;flatness=flatten;draw();},
    dispose(){
      resize.disconnect();
      for(const mesh of [moon,earth,nearSide])mesh.material.dispose();
      sphere.dispose();moonMap.dispose();earthMap.dispose();renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
