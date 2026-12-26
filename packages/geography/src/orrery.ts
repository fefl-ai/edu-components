import * as T from "three";

// Procedural solar granulation for visual identification, not solar activity data.
export function solarSurface(){
  return new T.ShaderMaterial({
    toneMapped:false,
    vertexShader:`
      varying vec3 p;
      varying vec3 n;
      void main(){
        p=normal;
        n=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 p;
      varying vec3 n;
      float hash(vec3 i){
        i=fract(i*.1031);
        i+=dot(i,i.yxz+33.33);
        return fract((i.x+i.y)*i.z);
      }
      float noise(vec3 v){
        vec3 i=floor(v),f=fract(v);
        f=f*f*(3.-2.*f);
        return mix(
          mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
          mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1)),f.x),f.y),f.z);
      }
      void main(){
        vec3 v=normalize(p);
        float f=.34*noise(6.*v)+.26*noise(15.*v)+.23*noise(37.*v)+.17*noise(89.*v);
        float rim=pow(1.-clamp(normalize(n).z,0.,1.),2.);
        vec3 col=mix(vec3(.6,.035,.001),vec3(1.25,.48,.015),smoothstep(.28,.65,f));
        col+=vec3(.9,.74,.36)*(rim+smoothstep(.57,.78,f));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  });
}

export function buildOrrery(world:T.Group,center:T.Vector3,radius:number){
  const brass=new T.MeshStandardMaterial({color:0xe5ae55,roughness:.3,metalness:.72});
  const slate=new T.MeshStandardMaterial({color:0x182633,roughness:.55,metalness:.42});
  function cylinder(r:number,h:number,y:number,mat:T.Material){
    const mesh=new T.Mesh(new T.CylinderGeometry(r,r,h,128),mat);
    mesh.position.y=y;
    world.add(mesh);
  }
  cylinder(radius+.38,.21,.11,slate);
  cylinder(radius+.36,.035,.22,brass);
  cylinder(radius+.3,.05,.256,slate);
  cylinder(.127,center.y-.3,(center.y+.3)/2,brass);
  cylinder(.56,.12,.34,brass);
  cylinder(.39,.12,.46,slate);
  cylinder(.32,.08,.55,brass);
  const ticks=[];
  for(let i=0;i<120;i++){
    const a=i*Math.PI/60;
    for(const r of [radius+.18,radius+(i%10===0?-.14:.04)])ticks.push(r*Math.sin(a),.288,r*Math.cos(a));
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(ticks,3));
  world.add(new T.LineSegments(geometry,new T.LineBasicMaterial({color:0xf0ca82})));
  const arm=new T.Group();
  const bar=new T.Mesh(new T.BoxGeometry(radius,.11,.18),brass);
  bar.position.set(-radius/2,.419,0);
  const foot=new T.Mesh(new T.CylinderGeometry(.28,.34,.23,40),brass);
  foot.position.set(-radius,.4,0);
  const spindle=new T.Mesh(new T.CylinderGeometry(.05,.08,center.y-.55,24),brass);
  spindle.position.set(-radius,(center.y+.45)/2,0);
  arm.add(bar,foot,spindle);world.add(arm);
  const halo=new T.Mesh(new T.PlaneGeometry(5,5),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 v;void main(){
      v=uv-.5;
      vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);
      gl_Position=projectionMatrix*(c+vec4(position.xy,0.,0.));
    }`,
    fragmentShader:`varying vec2 v;void main(){
      float a=exp(-max(0.,length(v)-.232)*18.);
      gl_FragColor=vec4(1.,.31,.035,a*.66);
    }`,
  }));
  halo.position.copy(center);halo.userData.noShadow=true;world.add(halo);
  return arm;
}
