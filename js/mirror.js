/* 鏡面：機車後照鏡（朝後拍一張）與路口反光鏡（在鏡子位置拍一圈立方體），每個畫面最多多畫一個鏡頭 */
(function(){
const W=World,M=W.Mirror={},V=(x,y,z)=>new THREE.Vector3(x,y,z);
const U={uCube:{value:null},uSky:{value:null},uA:W.U.uA,uMp:{value:V(1e9,0,0)},uMk:{value:0},uRear:{value:null},uRm:{value:new THREE.Matrix4()},uRk:{value:0}};
const ALL={...W.U,...U};
// 沒有即時畫面時（順暢檔、太遠的鏡子）：天空、一排樹線、路面
const ENV=`uniform samplerCube uSky;uniform vec3 uA;uniform vec4 uGr;varying vec4 vFg;varying vec3 vW,vN;
vec3 envOf(vec3 r){vec3 s=textureCube(uSky,vec3(r.x,max(r.y,.01),r.z)).rgb;float l=dot(uA,vec3(.33));return mix(mix(vec3(.62,.62,.60),vec3(.25,.33,.17),smoothstep(-.085,-.055,r.y))*l,s,smoothstep(-.012,.012,r.y-.012*sin(atan(r.x,r.z)*23.)));}
`;
const VS='FOGvarying vec3 vW,vN;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vFg=fogAt(vW);gl_Position=projectionMatrix*viewMatrix*w;}';
const mat=(fs)=>new THREE.ShaderMaterial({uniforms:ALL,vertexShader:VS.replace('FOG',W.FOG),fragmentShader:ENV+fs});
M.roadMat=()=>mat(`uniform samplerCube uCube;uniform vec3 uMp;uniform float uMk;
void main(){vec3 v=normalize(vW-cameraPosition),n=normalize(vN),r=reflect(v,n);vec3 c=envOf(r);if(distance(vW,uMp)<2.)c=mix(c,textureCube(uCube,r).rgb,uMk);
c=c*.94+.012;gl_FragColor=vec4(mix(c,vFg.rgb,vFg.a),1.);}`);
M.bikeMat=()=>mat(`uniform sampler2D uRear;uniform mat4 uRm;uniform float uRk;
void main(){vec3 v=normalize(vW-cameraPosition),n=normalize(vN),r=reflect(v,n);vec3 c=envOf(r);vec4 q=uRm*vec4(r,0.);if(q.w>0.){vec2 p=q.xy/q.w;float e=smoothstep(1.,.9,max(abs(p.x),abs(p.y)));c=mix(c,texture2D(uRear,p*.5+.5).rgb,e*uRk);}
gl_FragColor=vec4(c*.93+.01,1.);}`);
/* 後照鏡鏡片：中心 c、半寬半高、朝騎士眼睛 eye 調好角度；法線往外微彎（凸面） */
M.glass=(c,hw,hh,eye,O)=>{let g;if(O){g=new THREE.ShapeGeometry(new THREE.Shape(O.map(q=>new THREE.Vector2(-q[0],q[1]))))}else{g=new THREE.CircleGeometry(1,28);g.scale(hw,hh,1)}g.rotateY(Math.PI);g.translate(c.x,c.y,c.z);const d=c.clone().sub(eye).normalize(),n0=V(Math.sign(c.x)*.10,-.045,-1).normalize().sub(d).normalize(),p=g.attributes.position,n=g.attributes.normal,q=V();for(let i=0;i<p.count;i++){q.copy(n0);q.x+=(p.getX(i)-c.x)*2.4;q.y+=(p.getY(i)-c.y)*2.4;q.normalize();n.setXYZ(i,q.x,q.y,q.z)}return g};
let R,cube,cubeCam,rear,rearCam,cur=null,todo=[],loop=[],li=0,tR=0,tC=0;
M.sky=t=>{U.uSky.value=t};
// 這個旗標讓離屏畫面沿用主畫面的色調映射與著色器，不必為鏡子再編一套
const same=t=>{t.isXRRenderTarget=true;t.texture.colorSpace=THREE.SRGBColorSpace;return t};
function init(r){R=r;const mm={generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter};cube=same(new THREE.WebGLCubeRenderTarget(256,mm));cubeCam=new THREE.CubeCamera(.25,900,cube);cubeCam.coordinateSystem=R.coordinateSystem;cubeCam.updateCoordinateSystem();rear=same(new THREE.WebGLRenderTarget(640,320));rearCam=new THREE.PerspectiveCamera(56,2,.5,900);rearCam.matrixAutoUpdate=false;U.uCube.value=cube.texture;U.uRear.value=rear.texture}
function pass(scene,cam,rt,face){const a=R.shadowMap.autoUpdate,b=scene.matrixWorldAutoUpdate;R.shadowMap.autoUpdate=false;scene.matrixWorldAutoUpdate=false;R.setRenderTarget(rt,face);R.render(scene,cam);R.setRenderTarget(null);R.shadowMap.autoUpdate=a;scene.matrixWorldAutoUpdate=b}
const DIR=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
/* 選最近、而且看得到正面的那支反光鏡 */
function choose(p,cam){let b=null,m=85;for(const q of T_())if(Math.abs(q.s-p.s)<130){const dx=cam.position.x-q.x,dz=cam.position.z-q.z,d=Math.hypot(dx,dz);if(d<m&&dx*Math.sin(q.ry)+dz*Math.cos(q.ry)>-.5){m=d;b=q}}return[b,m]}
const T_=()=>Track.mirrors||[];
M.reset=()=>{cur=null;U.uMk.value=0;U.uMp.value.set(1e9,0,0);U.uRk.value=0};
/* 主畫面畫完後呼叫。c：{R,scene,cam,p,bike,fp} */
M.update=function(c,dt){if(!W.Q.mir){if(cur||U.uRk.value)M.reset();return}
  if(!R)init(c.R);tR+=dt;tC+=dt;const lite=W.lite?2:1,p=c.p,[q,d]=choose(p,c.cam);
  if(q!==cur){cur=q;U.uMk.value=0;if(q){U.uMp.value.set(q.x,q.y,q.z);const fx=Math.sin(q.ry),fz=Math.cos(q.ry),f=DIR.map((v,i)=>[i,v[0]*fx+v[2]*fz]);loop=f.filter(v=>v[1]>.35).map(v=>v[0]);todo=f.filter(v=>v[1]>-.75).sort((a,b)=>b[1]-a[1]).map(v=>v[0]);li=0;cubeCam.position.set(q.x,q.y,q.z);cubeCam.updateMatrixWorld(true)}}
  if(cur&&!todo.length)U.uMk.value=Math.min(1,U.uMk.value+dt*5);
  const wantR=tR>(c.fp?1/32:1/14)*lite,wantC=cur&&tC>(todo.length?1/60:d<32?1/40:1/16)*lite;
  if(wantR&&(!wantC||tR>=tC)){tR=0;const b=c.bike,m=rearCam.matrixWorld,g=b.mirrorAt;rearCam.matrix.copy(b.body.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(0,g.y+.05,g.z-.1)).multiply(new THREE.Matrix4().makeRotationX(-.02));rearCam.matrixWorldNeedsUpdate=true;rearCam.updateMatrixWorld(true);
    const v=b.root.visible;b.root.visible=false;pass(c.scene,rearCam,rear);b.root.visible=v;U.uRm.value.multiplyMatrices(rearCam.projectionMatrix,rearCam.matrixWorldInverse);U.uRk.value=1}
  else if(wantC){tC=0;const i=todo.length?todo.shift():loop[li++%loop.length],k=W.mats.mirror,hid=[];if(c.fp)c.bike.root.traverse(o=>{if(!o.visible){o.visible=true;hid.push(o)}});k.visible=false;pass(c.scene,cubeCam.children[i],cube,i);k.visible=true;hid.forEach(o=>o.visible=false)}};
M.debug=()=>({cur,todo:todo.length,mk:U.uMk.value,rk:U.uRk.value,cube,rear,U});
})();
