/* 世界：天空、霧、地形圖磚、道路區塊、植被、路側設施、地標 */
(function(){
const W=window.World={};const T=Track,{clamp,lerp,sstep,hash,rng,noise}=T;
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
/* ---------- 時段 ---------- */
W.TIMES={
 dawn:{name:'清晨雲霧',el:13,az:98,sun:'#ffd9a8',si:2.9,hemi:['#c9d8e8','#8b8f6c',2.2],top:'#5f8fc4',hor:'#dfe3df',glow:'#ffdcae',den:.00072,mist:[260,150,.0030],exp:1.05,cloud:.5,hz:1.7},
 noon:{name:'午後晴朗',el:52,az:215,sun:'#fff3dc',si:3.5,hemi:['#cfe2f5','#98a070',2.5],top:'#2f77c2',hor:'#c3dbe8',glow:'#e9f1ee',den:.00055,mist:[120,90,.0004],exp:.95,cloud:.56,hz:3.4},
 dusk:{name:'黃昏夕照',el:9,az:276,sun:'#ffab66',si:3.2,hemi:['#b9b2d0','#8a705a',1.9],top:'#46578f',hor:'#e8b390',glow:'#ffb871',den:.00095,mist:[140,120,.0011],exp:1.14,cloud:.56,hz:2.2},
 night:{name:'夜衝模式',el:46,az:150,sun:'#9db7e6',si:.42,hemi:['#5a71a0','#2c343d',1.25],top:'#050a18',hor:'#18233a',glow:'#22304c',den:.0011,mist:[140,120,.0010],exp:1.15,cloud:.46,hz:3,night:1}};
const col=c=>{const q=new THREE.Color();q.setStyle(c,THREE.LinearSRGBColorSpace);return q}; // 直接當顯示色
const U=W.U={uA:{value:col('#fff')},uS:{value:col('#fff')},uTop:{value:col('#fff')},uSun:{value:V(0,1,0)},uDen:{value:.001},uMist:{value:V(150,100,.001)},uTime:{value:0},uC:{value:V(0,0,0)},uNear:{value:0},uCloud:{value:.5},uHz:{value:3},uNight:{value:0}};
/* 省顯示卡：霧和日照在頂點算好，像素只做貼圖、混色與一次陰影查詢 */
const FOG=`uniform vec3 uA,uS,uSun,uMist;uniform float uDen;varying vec4 vFg;
vec4 fogAt(vec3 w){vec3 r=w-cameraPosition;float D=length(r);vec3 d=r/max(D,.01);
float a=exp(-max(cameraPosition.y-uMist.x,0.)/uMist.y),b=exp(-max(w.y-uMist.x,0.)/uMist.y);
float od=pow(D*uDen,1.25)+D*uMist.z*(a+b)*.5*smoothstep(0.,160.,D);
float s=pow(max(dot(normalize(vec3(d.x,d.y*.4,d.z)),normalize(vec3(uSun.x,.05,uSun.z))),0.),5.);
return vec4(mix(uA,uS,s*.8),1.-exp(-od));}`;
// 陰影：4 次取樣的雙線性濾波（取代 BasicShadowMap 的單點取樣）
THREE.ShaderChunk.shadowmap_pars_fragment=THREE.ShaderChunk.shadowmap_pars_fragment.replace(/#else\s+shadow = texture2DCompare\( shadowMap, shadowCoord\.xy, shadowCoord\.z \);/,`#else
	{vec2 ts=1./shadowMapSize,p=shadowCoord.xy*shadowMapSize-.5,f=fract(p),b=(floor(p)+.5)*ts;
	shadow=mix(mix(texture2DCompare(shadowMap,b,shadowCoord.z),texture2DCompare(shadowMap,b+vec2(ts.x,0.),shadowCoord.z),f.x),mix(texture2DCompare(shadowMap,b+vec2(0.,ts.y),shadowCoord.z),texture2DCompare(shadowMap,b+ts,shadowCoord.z),f.x),f.y);}`);
const LIT=`float fd=1.;
#ifdef DOUBLE_SIDED
fd=gl_FrontFacing?1.:-1.;
#endif
vec3 irr=mix(hemisphereLights[0].groundColor,hemisphereLights[0].skyColor,.5+.5*vLit.y*fd);float sl=vLit.x*fd;
if(sl>0.){float sh=1.;
#if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
if(receiveShadow)sh=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]);
#endif
irr+=directionalLights[0].color*(sl*sh);}
#if NUM_SPOT_LIGHTS>0
{IncidentLight il;getSpotLightInfo(spotLights[0],-vViewPosition,il);if(il.visible)irr+=il.color*max(dot(normalize(vNormal)*fd,il.direction),0.);}
#endif
reflectedLight.directDiffuse=irr*RECIPROCAL_PI*diffuseColor.rgb;`;
W.fog=function(m,o={}){const lam=!!m.isMeshLambertMaterial,key='f'+(o.wind||0)+(o.far||0)+(lam?'L':'');
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);
    s.vertexShader=FOG+(lam?'varying vec2 vLit;':'')+(o.far?'varying vec2 vXZ;':'')+'uniform float uTime;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>'+(o.wind?`
	      {float ph=0.;
	      #ifdef USE_INSTANCING
	      ph=instanceMatrix[3].x*.35+instanceMatrix[3].z*.27;
	      #endif
	      float q=position.y*position.y*${o.wind};transformed.x+=q*sin(uTime*1.3+ph+position.y*.4);transformed.z+=q*.7*cos(uTime*1.05+ph*1.3);}`:''))
      .replace('#include <fog_vertex>',`vec4 wq=vec4(transformed,1.);
	      #ifdef USE_INSTANCING
	      wq=instanceMatrix*wq;
	      #endif
	      wq=modelMatrix*wq;vFg=fogAt(wq.xyz);`+(o.far?'vXZ=wq.xz;':'')+(lam?'{vec3 ln=normalize(transformedNormal);vLit=vec2(dot(ln,(viewMatrix*vec4(uSun,0.)).xyz),dot(ln,(viewMatrix*vec4(0.,1.,0.,0.)).xyz));}':''));
    let f=s.fragmentShader;
    if(lam)f=f.replace('#include <normal_fragment_begin>','').replace('#include <normal_fragment_maps>','').replace('#include <lights_lambert_fragment>','').replace('#include <lights_fragment_maps>','').replace('#include <lights_fragment_end>','').replace('#include <lights_fragment_begin>',LIT);
    s.fragmentShader='varying vec4 vFg;'+(lam?'varying vec2 vLit;':'')+(o.far?'varying vec2 vXZ;uniform vec3 uC;uniform float uNear;':'')+'\n'+f
      .replace('void main() {','void main() {'+(o.far?'if(distance(vXZ,uC.xz)<uNear)discard;':''))
      .replace('#include <fog_fragment>','gl_FragColor.rgb=mix(gl_FragColor.rgb,vFg.rgb,vFg.a);')};
  m.customProgramCacheKey=()=>key;return m};
/* ---------- 合批工具 ---------- */
class Batch{constructor(){this.b=new Map()}
  add(geo,mat,m4,color){let q=this.b.get(mat);if(!q)this.b.set(mat,q={p:[],n:[],u:[],c:[],i:[]});const g=geo,P=g.attributes.position,N=g.attributes.normal,UV=g.attributes.uv,base=q.p.length/3,v=V(),n3=new THREE.Matrix3().getNormalMatrix(m4),c=color?(color.isColor?color:new THREE.Color(color)):null;
    for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).applyMatrix4(m4);q.p.push(v.x,v.y,v.z);v.fromBufferAttribute(N,i).applyMatrix3(n3).normalize();q.n.push(v.x,v.y,v.z);q.u.push(UV?UV.getX(i):0,UV?UV.getY(i):0);q.c.push(c?c.r:1,c?c.g:1,c?c.b:1)}
    if(g.index)for(let i=0;i<g.index.count;i++)q.i.push(base+g.index.getX(i));else for(let i=0;i<P.count;i++)q.i.push(base+i)}
  build(group,shadow=true){for(const[mat,q]of this.b){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(q.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(q.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(q.u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(q.c,3));g.setIndex(q.i);const m=new THREE.Mesh(g,mat);m.castShadow=shadow&&!mat.transparent&&mat!==mats.wire;m.receiveShadow=true;m.userData.own=1;group.add(m)}}}
W.Batch=Batch;
const BOX=new THREE.BoxGeometry(1,1,1),CYL=new THREE.CylinderGeometry(1,1,1,10),PLANE=new THREE.PlaneGeometry(1,1);
const M4=(x,y,z,ry=0,sx=1,sy=1,sz=1,rx=0,rz=0)=>new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')),V(sx,sy,sz));
W.BOX=BOX;W.CYL=CYL;W.M4=M4;
let mats,geos,scene,Q;const SH=52; // 陰影範圍（公尺，半徑）
const quality={low:{R:300,dens:.45,grass:.35,shadow:0,pr:.75,lod:30},mid:{R:430,dens:.72,grass:.55,shadow:1024,pr:1,lod:85},high:{R:580,dens:1,grass:1,shadow:2048,pr:2,lod:170,std:1}};
W.quality=quality;
/* ---------- 初始化 ---------- */
W.init=function(sc,q,custom){scene=sc;W.setQuality(q,custom);
  const L=(o,f)=>W.fog(new THREE.MeshLambertMaterial(o),f);
  const DS=THREE.DoubleSide;
  mats=W.mats={road:W.fog(new THREE.MeshStandardMaterial({map:Tex.road(),roughness:.86,metalness:0})),
    ground:L({map:Tex.ground(),vertexColors:true}),far:L({map:Tex.canopy(),vertexColors:true},{far:1}),
    wall0:L({map:Tex.wall(0)}),wall1:L({map:Tex.wall(1)}),
    rail:W.fog(new THREE.MeshStandardMaterial({color:'#b9bec0',roughness:.45,metalness:.55,side:DS})),
    conc:L({color:'#a9a79e',vertexColors:true}),plain:L({vertexColors:true}),
    tin:L({map:Tex.tin(),vertexColors:true}),
    chev:L({map:Tex.chevron(),side:DS}),slow:L({map:Tex.slow(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}),
    mirror:W.fog(new THREE.MeshStandardMaterial({color:'#dfe9ee',roughness:.06,metalness:1})),
    wire:L({color:'#1c1e20'}),
    broad:L({map:Tex.broad(),alphaTest:.42,side:DS},{wind:'.0011'}),bamboo:L({map:Tex.bamboo(),alphaTest:.36,side:DS},{wind:'.0022'}),
    palm:L({map:Tex.palm(),alphaTest:.4,side:DS},{wind:'.0010'}),banana:L({map:Tex.banana(),alphaTest:.4,side:DS},{wind:'.004'}),
    grass:L({map:Tex.grass(),alphaTest:.38,side:DS},{wind:'.06'}),
    lampG:new THREE.SpriteMaterial({map:Tex.glow(),color:'#ffd9a0',blending:THREE.AdditiveBlending,depthWrite:false,transparent:true}),
    pool:new THREE.MeshBasicMaterial({map:Tex.glow(),color:'#8a5f2c',blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6})};
  mats.fac=[0,1,2,3,4].map(i=>L({map:Tex.facade(i)}));
  for(const k of['Rc','Lc','Rh','Lh','Rs','Ls'])mats['w'+k]=L({map:Tex.warn(k),alphaTest:.5,side:DS});
  geos={broad:treeGeo(),bamboo:bambooGeo(),palm:palmGeo(9.5,.11,8,2.5,.9),fern:palmGeo(4.6,.13,11,2.7,.55),banana:bananaGeo(),grass:grassGeo()};
  geos.low={broad:treeGeo(1),bamboo:bambooGeo(1),palm:palmGeo(9.5,.11,5,2.5,.9,1),fern:palmGeo(4.6,.13,6,2.7,.55,1),banana:bananaGeo(1)};
  geos.far={broad:treeGeo(2),bamboo:bambooGeo(2),palm:palmGeo(9.5,.11,4,2.5,.9,2),fern:palmGeo(4.6,.13,4,2.7,.55,2),banana:palmGeo(1.9,.12,4,2.3,.6,2)}; // 遠樹只有幾十個像素高，用最省的外形
  mats.roadStd=mats.road;mats.roadLam=L({map:mats.road.map});mats.road=Q.std?mats.roadStd:mats.roadLam;
  planSites();buildSky();buildFar();
  W.sun=new THREE.DirectionalLight('#fff',3);W.sun.shadow.bias=-.00012;W.sun.shadow.normalBias=.05;scene.add(W.sun,W.sun.target);
  W.hemi=new THREE.HemisphereLight('#fff','#777',1);scene.add(W.hemi);
  buildCity();
};
W.setQuality=(q,custom)=>{Q=W.Q=q==='custom'&&custom?{...custom,lod:custom.R>=580?170:custom.R>=430?85:30,std:custom.shadow>=2048,abs:1}:quality[q]||quality.mid;W.qn=q;if(mats&&mats.roadStd)mats.road=Q.std?mats.roadStd:mats.roadLam};
W.setTime=function(key){const t=W.TIMES[key];W.time=t;W.timeKey=key;const el=t.el*Math.PI/180,az=t.az*Math.PI/180;
  // 方位角：0=北 90=東；z 為南
  W.sunDir=V(Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el));
  U.uSun.value.copy(W.sunDir);U.uA.value.copy(col(t.hor));U.uS.value.copy(col(t.glow));U.uTop.value.copy(col(t.top));U.uDen.value=t.den;U.uMist.value.set(t.mist[0],t.mist[1],t.mist[2]);U.uCloud.value=t.cloud;U.uHz.value=t.hz;U.uNight.value=t.night?1:0;
  W.sun.color.set(t.sun);W.sun.intensity=t.si;W.hemi.color.set(t.hemi[0]);W.hemi.groundColor.set(t.hemi[1]);W.hemi.intensity=t.hemi[2];
  W.sun.castShadow=!!Q.shadow;if(Q.shadow){const s=W.sun.shadow;if(s.mapSize.x!==Q.shadow){s.mapSize.set(Q.shadow,Q.shadow);if(s.map){s.map.dispose();s.map=null}}const c=s.camera;c.left=c.bottom=-SH;c.right=c.top=SH;c.near=1;c.far=420;c.updateProjectionMatrix()}
  W.city.visible=!!t.night||key==='dusk';W.city.material.opacity=t.night?1:.35;
  for(const m of Object.values(mats).flat())if(m.emissive&&m.map&&(m===mats.chev||[mats.wRc,mats.wLc,mats.wRh,mats.wLh,mats.wRs,mats.wLs].includes(m))){m.emissiveMap=m.map;m.emissive.set(t.night?'#5a5a5a':'#000');m.needsUpdate=true}
  if(W.renderer){W.renderer.toneMappingExposure=t.exp;bakeSky();const pm=new THREE.PMREMGenerator(W.renderer),es=new THREE.Scene(),d=skySrc.clone();es.add(d);if(W.env)W.env.dispose();W.env=pm.fromScene(es,.02,1,20000).texture;pm.dispose();mats.mirror.envMap=W.env;mats.mirror.needsUpdate=true;mats.rail.envMap=W.env;mats.rail.envMapIntensity=.5;mats.rail.needsUpdate=true}
};
/* ---------- 天空 ---------- */
function buildSky(){const m=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,depthTest:false,uniforms:U,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 d;uniform vec3 uA,uS,uTop,uSun;uniform float uTime,uCloud,uNight,uHz;
 float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
 float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
 void main(){vec3 v=normalize(d);float y=max(v.y,0.);
 float s=pow(max(dot(normalize(vec3(v.x,v.y*.4,v.z)),normalize(vec3(uSun.x,.05,uSun.z))),0.),5.);
 vec3 hor=mix(uA,uS,s*.8);vec3 c=mix(hor,uTop,1.-exp(-y*uHz));
 float sd=max(dot(v,uSun),0.);
 if(uNight<.5){c+=uS*pow(sd,90.)*.35;c=mix(c,vec3(1.,.97,.9),smoothstep(.99935,.9996,sd));}
 else{vec2 q=v.xz/(v.y+.35)*150.;vec2 id=floor(q);float st=step(.994,h(id))*smoothstep(.02,.25,v.y)*smoothstep(.34,.08,length(fract(q)-.5));c+=st*vec3(.8,.85,1.)*(.25+h(id+3.));c=mix(c,vec3(.93,.94,.88),smoothstep(.99965,.9998,sd));c+=vec3(.16,.2,.3)*pow(sd,160.);}
 if(v.y>.0){vec2 p=v.xz/(v.y+.16)*1.15+uTime*.0035;float f=fb(p+fb(p*1.7)*.6);float k=smoothstep(uCloud,uCloud+.32,f)*smoothstep(.0,.2,v.y);
 vec3 cc=uNight>.5?vec3(.09,.12,.19):mix(mix(uA,vec3(1.),.6),uS,.35*s+.15)*(.8+.28*smoothstep(uCloud,uCloud+.6,fb(p+uSun.xz*.35)));c=mix(c,cc,k*.72);}
 gl_FragColor=vec4(c,1.);}`});
  skySrc=new THREE.Mesh(new THREE.SphereGeometry(9000,48,24),m);skySrc.frustumCulled=false;
  // 雲層運算很重：換天色時烤成立方體貼圖，騎乘時只查一次表；最後才畫，被山和樹擋住的像素不用算
  W.sky=new THREE.Mesh(new THREE.BoxGeometry(2,2,2),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{t:{value:null}},vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',fragmentShader:'varying vec3 d;uniform samplerCube t;void main(){gl_FragColor=vec4(textureCube(t,d).rgb,1.);}'}));W.sky.frustumCulled=false;W.sky.renderOrder=10;scene.add(W.sky)}
let skySrc,skyRT;
function bakeSky(){const n=Q.pr<1?1024:1536;if(!skyRT||skyRT.width!==n){if(skyRT)skyRT.dispose();skyRT=new THREE.WebGLCubeRenderTarget(n)}const s=new THREE.Scene();s.add(skySrc);new THREE.CubeCamera(1,20000,skyRT).update(W.renderer,s);s.remove(skySrc);W.sky.material.uniforms.t.value=skyRT.texture}
/* 台中盆地夜景 */
function buildCity(){const r=rng(99),n=5200,p=new Float32Array(n*3),c=new Float32Array(n*3),q=new THREE.Color();for(let i=0;i<n;i++){const a=r(),x=-5600-Math.pow(r(),.7)*7600,z=-9000+a*13000;p[i*3]=x;p[i*3+1]=62+r()*22;p[i*3+2]=z;q.set(r()>.3?'#ffc27a':r()>.5?'#e8f0ff':'#ff8f5a');const b=.4+r()*.8;c[i*3]=q.r*b;c[i*3+1]=q.g*b;c[i*3+2]=q.b*b}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('color',new THREE.BufferAttribute(c,3));W.city=new THREE.Points(g,new THREE.PointsMaterial({size:2.6,sizeAttenuation:false,vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,map:Tex.glow()}));W.city.frustumCulled=false;scene.add(W.city)}
/* ---------- 遠景地形 ---------- */
const C1=new THREE.Color(),C2=new THREE.Color();
function forestTint(x,z,y,o){const a=noise(x*.004,z*.004),b=noise(x*.021+9,z*.021);o.setRGB(.13+.10*a+.05*b,.215+.10*b+.05*a,.075+.035*a);return o}
function buildFar(){const g=T.g,st=2,nx=(g.nx-1)/st|0,nz=(g.nz-1)/st|0,P=new Float32Array((nx+1)*(nz+1)*3),CO=new Float32Array(P.length),UV=new Float32Array((nx+1)*(nz+1)*2),I=new Uint32Array(nx*nz*6);
  for(let j=0,k=0;j<=nz;j++)for(let i=0;i<=nx;i++,k++){const x=g.x0+i*st*g.cell,z=g.z0+j*st*g.cell,y=T.dem[j*st*g.nx+i*st];const bas=sstep(-4300,-5600,x)*sstep(170,95,y);P[k*3]=x;P[k*3+1]=y+(bas>.5?0:5+noise(x*.03,z*.03)*7);P[k*3+2]=z;forestTint(x,z,y,C1);C2.setRGB(.34,.35,.33);C1.lerp(C2,bas*.85);CO[k*3]=C1.r*2.3;CO[k*3+1]=C1.g*2.3;CO[k*3+2]=C1.b*2.3;UV[k*2]=x/130;UV[k*2+1]=z/130}
  for(let j=0,k=0;j<nz;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;I[k++]=a;I[k++]=c;I[k++]=b;I[k++]=b;I[k++]=c;I[k++]=d}
  const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.BufferAttribute(P,3));G.setAttribute('color',new THREE.BufferAttribute(CO,3));G.setAttribute('uv',new THREE.BufferAttribute(UV,2));G.setIndex(new THREE.BufferAttribute(I,1));G.computeVertexNormals();// 切成小塊：看不到的方向不必送進顯示卡（各塊共用同一份頂點）
  const BL=48,p=G.attributes.position;for(let bj=0;bj<nz;bj+=BL)for(let bi=0;bi<nx;bi+=BL){const ix=[],bx=new THREE.Box3(),q=new THREE.Vector3();for(let j=bj;j<Math.min(nz,bj+BL);j++)for(let i=bi;i<Math.min(nx,bi+BL);i++){const o=(j*nx+i)*6;for(let e=0;e<6;e++)ix.push(I[o+e]);bx.expandByPoint(q.fromBufferAttribute(p,I[o])).expandByPoint(q.fromBufferAttribute(p,I[o+5]))}
    const g2=new THREE.BufferGeometry();for(const k of['position','normal','color','uv'])g2.setAttribute(k,G.attributes[k]);g2.setIndex(new THREE.BufferAttribute(new Uint32Array(ix),1));g2.boundingSphere=bx.getBoundingSphere(new THREE.Sphere());g2.boundingSphere.radius+=30;const m=new THREE.Mesh(g2,mats.far);m.renderOrder=5;m.matrixAutoUpdate=false;scene.add(m)}}
/* ---------- 植被幾何 ---------- */
class GB{constructor(){this.p=[];this.n=[];this.u=[];this.i=[]}
  quad(c,ax,ay,uv,nrm){const b=this.p.length/3;for(const[a,d,u,v]of[[-1,-1,uv[0],uv[1]],[1,-1,uv[2],uv[1]],[1,1,uv[2],uv[3]],[-1,1,uv[0],uv[3]]]){const x=c.x+ax.x*a+ay.x*d,y=c.y+ax.y*a+ay.y*d,z=c.z+ax.z*a+ay.z*d;this.p.push(x,y,z);const m=nrm?nrm(x,y,z):V(0,1,0);this.n.push(m.x,m.y,m.z);this.u.push(u,v)}this.i.push(b,b+1,b+2,b,b+2,b+3)}
  tube(a,b,r0,r1,seg=5){const base=this.p.length/3;for(let k=0;k<2;k++)for(let i=0;i<=seg;i++){const t=i/seg*6.283,c=Math.cos(t),s=Math.sin(t),r=k?r1:r0,p=k?b:a;this.p.push(p.x+c*r,p.y,p.z+s*r);this.n.push(c,.15,s);this.u.push(i/seg,k?.10:.015)}for(let i=0;i<seg;i++)this.i.push(base+i,base+i+seg+1,base+i+1,base+i+1,base+i+seg+1,base+i+seg+2)}
  geo(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.u,2));g.setIndex(this.i);g.computeBoundingSphere();return g}}
const LEAF=[.01,.135,.99,.995];
function cluster(b,r,c,s,cen){const nf=(x,y,z)=>V(x-cen.x,(y-cen.y)*1.1+1.1,z-cen.z).normalize();for(let k=0;k<2;k++){const a=r()*3.14+k*1.57,t=(r()-.5)*.9;b.quad(c,V(Math.cos(a)*s,0,Math.sin(a)*s),V(Math.sin(t)*-Math.sin(a)*s*.85,Math.cos(t)*s*.85,Math.sin(t)*Math.cos(a)*s*.85),LEAF,nf)}}
function treeGeo(lo){const b=new GB(),r=rng(17),cen=V(0,5.2,0);if(lo!==2)b.tube(V(0,-1,0),V(.2,4.6,.1),.24,.12,lo?3:5);for(const c of lo===2?[[0,5.2,0,3.9]]:lo?[[0,6.1,0,2.9],[1.1,4.6,.9,2.7],[-1.1,4.5,-.6,2.7]]:[[0,6.7,0,2.3],[1.9,5.3,.5,2.1],[-1.6,5.5,1.1,2.1],[.2,5,-1.9,2.1],[-1.3,4.1,-1.2,1.8],[1.2,3.9,1.7,1.8],[-.4,3.4,1.9,1.5]])cluster(b,r,V(c[0],c[1],c[2]),c[3],cen);return b.geo()}
function bambooGeo(lo){const b=new GB(),r=rng(23);const N=lo===2?2:lo?4:8;for(let i=0;i<N;i++){const a=i/N*6.28+r(),q=.3+r()*.8,h=7+r()*3.5,x=Math.cos(a)*q,z=Math.sin(a)*q,l=1.2+r()*1.4;const p1=V(x+Math.cos(a)*l*.35,h*.62,z+Math.sin(a)*l*.35),p2=V(x+Math.cos(a)*l*1.1,h,z+Math.sin(a)*l*1.1);if(lo!==2)b.tube(V(x,-1,z),p1,.055,.045,3);if(!lo)b.tube(p1,p2,.045,.015,3);const cen=V(0,h*.5,0);const nf=(X,Y,Z)=>V(X,Y-h*.5+1,Z).normalize();for(const[t,s]of lo===2?[[.85,2.6]]:lo?[[.9,1.85]]:[[.75,1.15],[1,1.25]]){const c=p1.clone().lerp(p2,(t-.62)/.38);const w=r()*3.14;b.quad(c,V(Math.cos(w)*s,0,Math.sin(w)*s),V(0,s*1.05,0),LEAF,nf)}}return b.geo()}
function frond(b,o,a,len,droop,w,up,N=3){const dx=Math.cos(a),dz=Math.sin(a);droop*=3/N;let p=o.clone(),el=up;const base=b.p.length/3;for(let i=0;i<=N;i++){const t=i/N,u=.004+t*.98;const nx=-dx*Math.sin(el)*.5,ny=Math.cos(el),nz=-dz*Math.sin(el)*.5;for(const s of[-1,1]){b.p.push(p.x-dz*w*s,p.y-(.18*w),p.z+dx*w*s);b.n.push(nx-dz*s*.3,ny,nz+dx*s*.3);b.u.push(u,s<0?.16:.98)}if(i<N){const q=base+i*2;b.i.push(q,q+1,q+2,q+1,q+3,q+2);p=p.clone().add(V(dx*Math.cos(el),Math.sin(el),dz*Math.cos(el)).multiplyScalar(len/N));el-=droop}}}
function palmGeo(h,rad,n,len,dr,lo){const b=new GB(),r=rng(n*7);if(lo!==2||h>8)b.tube(V(0,-1,0),V(.1,h,.05),rad,rad*.8,lo?3:6);for(let i=0;i<n;i++)frond(b,V(.1,h,.05),i/n*6.283+r()*.4,len*(.85+r()*.3),dr*(.7+r()*.3),.62,1.0-(i%3)*.4,lo===2?1:lo?2:3);return b.geo()}
function bananaGeo(lo){const b=new GB(),r=rng(33);for(let k=0;k<3;k++){const x=(r()-.5)*1.6,z=(r()-.5)*1.6,h=1.5+r()*.9;b.tube(V(x,-1,z),V(x,h,z),.13,.09);for(let i=0;i<6;i++)frond(b,V(x,h,z),i/6*6.283+r()*.6,2.0+r()*.5,.62,.36,1.15-r()*.35,lo?2:3)}return b.geo()}
function grassGeo(){const b=new GB();for(let i=0;i<3;i++){const a=i/3*3.14;b.quad(V(0,.42,0),V(Math.cos(a)*.62,0,Math.sin(a)*.62),V(0,.52,0),[.01,.01,.99,.99],()=>V(0,1,0))}return b.geo()}
/* ---------- 建物位置規劃 ---------- */
function planSites(){const S=T.sites=[],o={};
  const clear=(x,z,r)=>{for(const i of T.near(x-r,z-r,x+r,z+r))if(Math.hypot(T.x[i]-x,T.z[i]-z)<r)return false;for(const q of S)if(Math.hypot(q.x-x,q.z-z)<q.r+5)return false;return true};
  const lm=T.lm={};for(const l of T.landmarks)lm[l[0]]=l;
  const top=lm['赤崁頂'][1];T.topS=top;
  const spot=(type,s,d,r,extra)=>{T.at(s,o);const x=o.x-Math.cos(o.h)*d,z=o.z+Math.sin(o.h)*d;S.push({type,s,d,x,z,y:o.y,r,ry:o.h+(d>0?1:-1)*Math.PI/2,...extra})};
  // 地標
  const best=s=>{T.at(s,o);const e=q=>Math.abs(T.demAt(o.x-Math.cos(o.h)*q,o.z+Math.sin(o.h)*q)-o.y);return e(12)<e(-12)?1:-1};
  T.topSide=best(top);
  spot('pavilion',top,T.topSide*13,9);spot('stall',top-17,T.topSide*9.5,5,{n:0});spot('stall',top-27,T.topSide*9.5,5,{n:1});
  for(const[n,t]of[['茄苳腳福德祠','shrine'],['蝙蝠洞','bat'],['福壽公、地理婆','shrine'],['半路店','shrine']]){const s=lm[n][1];spot(t,s,best(s)*(t==='bat'?12:10),7,{name:n})}
  spot('shop',300,9.6,7,{name:'便利商店'});spot('shop',lm['仲益商行'][1]+6,best(lm['仲益商行'][1])*9.6,7,{name:'仲益商行'});spot('shop',lm['太平酒莊'][1],best(lm['太平酒莊'][1])*12,8,{name:'太平酒莊'});
  for(let s=255;s<T.len-60;s+=10){const dens=s<2300?.72:s<5200?.34:s<7400?.26:s<T.len-900?.045:.4;
    for(const sg of[-1,1]){const q=hash(s,sg*7);if(q>dens)continue;const d=9.6+hash(s,sg*3)*2.6,i=T.at(s,o).i;if(T.br[i]>=0||Math.abs(o.k)>1/40)continue;const x=o.x-Math.cos(o.h)*d*sg,z=o.z+Math.sin(o.h)*d*sg;
      const e=T.demAt(x,z)-o.y;if(e>3.4||e<-4||!clear(x,z,8.4))continue;const f=hash(s,sg*11);S.push({type:s<5200&&f>.3?'house':'tin',s,d:d*sg,x,z,y:o.y,r:5.5,ry:o.h+(sg>0?1:-1)*Math.PI/2,v:Math.floor(hash(s,5)*5),fl:2+Math.floor(hash(s,9)*2.4),w:4.6+hash(s,13)*2})}}
  // 建物旁不設護欄/牆
  for(const q of S){const a=Math.round(q.s/3),h=Math.ceil((q.r+1)/3),k=q.d>0?1:0;for(let i=a-h;i<=a+h;i++)if(T.side[k][i]!==3)T.side[k][i]=0}
}
/* ---------- 帶狀網格 ---------- */
const _v=V();
function ribbon(prof,s0,s1,o={}){const st=o.st||3,N=Math.max(1,Math.round((s1-s0)/st)),m=prof.length,P=[],UV=[],I=[];let vacc=o.v0!==undefined?o.v0:s0;
  for(let i=0;i<=N;i++){const s=lerp(s0,s1,i/N);const pf=o.f?o.f(s):prof;let acc=0;for(let j=0;j<m;j++){const q=pf[j];T.pos(s,q[0],q[1],_v);P.push(_v.x,_v.y,_v.z);if(j)acc+=Math.hypot(q[0]-pf[j-1][0],q[1]-pf[j-1][1]);if(o.uv)UV.push(...o.uv(q,j,s,i/N,acc));else UV.push(s/(o.us||4),acc/(o.vs||4))}
    if(i<N)for(let j=0;j<m-1;j++){const a=i*m+j,b=a+1,c=a+m,d=c+1;I.push(a,b,c,b,d,c)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(UV,2));if(o.color){const c=[];for(let i=0;i<P.length/3;i++)c.push(...o.color(i%m,Math.floor(i/m)));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3))}g.setIndex(I);g.computeVertexNormals();return g}
/* ---------- 道路區塊 ---------- */
const CH=40;const chunks=new Map(),tiles=new Map();
const texCache=new Map();const cached=(k,f)=>{let t=texCache.get(k);if(!t)texCache.set(k,t=W.fog(new THREE.MeshLambertMaterial({map:f(),side:THREE.DoubleSide,alphaTest:.3})));return t};
function sideOf(s,sg){return T.side[sg>0?1:0][clamp(Math.round(s/3),0,T.n-1)]}
function buildChunk(ci){
  const G=new THREE.Group(),a=ci*CH,b=Math.min(T.n-1,a+CH),s0=a*3,s1=b*3,B=new Batch(),o={},I=M4(0,0,0);
  const add=(g,m,cast,recv=true)=>{const q=new THREE.Mesh(g,m);q.castShadow=!!cast;q.receiveShadow=recv;q.userData.own=1;G.add(q);return q};
  let kmx=0;for(let i=a;i<=b;i++)kmx=Math.max(kmx,Math.abs(T.k[i]));const rs=kmx>1/70?1.2:3;
  add(ribbon([[-4.7,0],[-2.4,0],[0,.015],[2.4,0],[4.7,0]],s0,s1,{st:rs,uv:(q,j,s)=>[(q[0]+4.7)/9.4,s/18.8]}),mats.road);
  const gc=(j)=>j<1?[.2,.25,.1]:[.3,.3,.22];
  add(ribbon([[-7.4,-1],[-5.7,-.22],[-4.7,0]],s0,s1,{st:rs,us:7,vs:7,color:j=>gc(j)}),mats.ground);
  add(ribbon([[4.7,0],[5.7,-.22],[7.4,-1]],s0,s1,{st:rs,us:7,vs:7,color:j=>gc(2-j)}),mats.ground);
  for(const sg of[-1,1]){const A=T.side[sg>0?1:0],H=T.wallH[sg>0?1:0];
    for(let i=a;i<b;){let j=i;while(j<b&&A[j]===A[i])j++;const t=A[i],q0=i*3,q1=j*3;
      if(t===1){const kind=hash(Math.floor(i/90),sg)>.5?1:0;const hh=s=>{const f=clamp(s/3,0,T.n-1.01),k=f|0;return lerp(H[k]||1.1,H[k+1]||1.1,f-k)};
        add(ribbon([[0,0],[0,0],[0,0]],q0,q1,{f:s=>{const h=hh(s),p=[[5.05,-.5],[5.05+h*.16,h],[5.05+h*.16+.42,h],[6.6+h*.16,h*.55]];return(sg>0?p:p.map(v=>[-v[0],v[1]]).reverse()).slice(sg>0?0:1,sg>0?3:4)},us:6,vs:3.2,st:rs}),mats['wall'+kind],true)}
      else if(t===2){const p=[[4.98,.42],[4.92,.5],[4.99,.58],[4.92,.66],[4.98,.74]];add(ribbon(p.map(v=>[v[0]*sg,v[1]]),q0,q1,{st:rs}),mats.rail,true,false);
        for(let s=q0;s<q1;s+=3){T.pos(s,5.07*sg,.28,_v);B.add(BOX,mats.plain,M4(_v.x,_v.y,_v.z,T.at(s,o).h,.1,1.15,.1),'#8f9596')}}
      else if(t===3){const p=[[4.62,0],[4.62,.95],[4.95,.95],[4.95,-.9]];add(ribbon(sg>0?p:p.map(v=>[-v[0],v[1]]).reverse(),q0,q1,{st:rs,color:()=>[.95,.95,.92]}),mats.conc,true);
        for(let s=q0;s<q1;s+=6){T.pos(s,4.78*sg,1.05,_v);B.add(BOX,mats.plain,M4(_v.x,_v.y,_v.z,T.at(s,o).h,.36,.24,.5),'#c33a2c')}}
      i=j}}
  // 橋墩、橋名
  T.bridges.forEach((br,bi)=>{if(br[1]>=s0&&br[1]<s1){for(const[s,sg]of[[br[1]+1,1],[br[2]-1,-1],[br[1]+1,-1],[br[2]-1,1]]){T.at(s,o);T.pos(s,4.8*sg,.75,_v);B.add(BOX,mats.plain,M4(_v.x,_v.y,_v.z,o.h,.5,1.6,.5),'#8c8a82');const f=s<(br[1]+br[2])/2?Math.PI:0;const m=cached('b'+br[0],()=>Tex.bridge(br[0]));B.add(PLANE,m,M4(_v.x-Math.sin(o.h)*(f?.27:-.27),_v.y+.05,_v.z-Math.cos(o.h)*(f?.27:-.27),o.h+f,.36,1.2,1))}
      for(let s=br[1]+14;s<br[2]-9;s+=20){T.at(s,o);T.pos(s,0,-5.2,_v);B.add(BOX,mats.plain,M4(_v.x,_v.y,_v.z,o.h,6.4,9,1.1),'#8f8d85')}if(br[2]-br[1]>25)add(ribbon([[4.9,-.35],[4.2,-1.1],[-4.2,-1.1],[-4.9,-.35]],br[1],br[2],{color:()=>[.7,.7,.68]}),mats.conc)}});
  // 公里牌
  for(let k=Math.ceil(s0/1000);k*1000<s1;k++)if(k)for(const sg of[1,-1]){T.at(k*1000,o);T.pos(k*1000,5.55*sg,0,_v);const f=sg>0?Math.PI:0;post(B,_v,1.9);B.add(PLANE,cached('km'+k,()=>Tex.km(k)),M4(_v.x-Math.sin(o.h)*.05*sg,_v.y+1.75,_v.z-Math.cos(o.h)*.05*sg,o.h+f,.62,.93,1))}
  // 彎道設施
  T.corners.forEach((c,ci)=>{
    if(c.apex>=s0&&c.apex<s1){const sg=c.left?1:-1;
      if(c.R<34){for(let s=c.s0+2;s<c.s1;s+=Math.max(5,c.R*.34)){if(sideOf(s,sg)===3)continue;T.at(s,o);const wl=sideOf(s,sg)===1;T.pos(s,(wl?4.72:5.35)*sg,0,_v);post(B,_v,1.45);
          for(const f of[0,1]){const ry=o.h+(f?0:Math.PI)+(f?-1:1)*sg*-.55;const m=M4(_v.x-Math.cos(o.h)*-.12*sg,_v.y+1.3,_v.z+Math.sin(o.h)*-.12*sg,ry,(sg>0?-1:1)*(f?-1:1)*.62,.62,1);B.add(PLANE,mats.chev,m)}}
        if(c.R<19&&c.ang>70){T.at(c.apex,o);T.pos(c.apex,5.7*sg,0,_v);const y=_v.y;B.add(CYL,mats.plain,M4(_v.x,y+1.3,_v.z,0,.05,2.9,.05),'#e2701c');for(const f of[-1,1]){const ry=o.h+(sg>0?1:-1)*Math.PI/2+f*.5;const cx=_v.x+Math.sin(ry)*.22,cz=_v.z+Math.cos(ry)*.22;B.add(CYL,mats.plain,M4(cx,y+2.65,cz,ry,.46,.08,.46,Math.PI/2),'#e2701c');B.add(CYL,mats.mirror,M4(cx+Math.sin(ry)*.04,y+2.65,cz+Math.cos(ry)*.04,ry,.4,.08,.4,Math.PI/2))}}}}
    if(c.R<40)for(const dir of[1,-1]){const s=dir>0?c.s0-48:c.s1+48;if(s<s0||s>=s1||s<10)continue;const pv=T.corners[ci-dir];if(pv&&Math.abs((dir>0?pv.s1:pv.s0)-s)<8&&pv.R<40)continue;const left=dir>0?c.left:!c.left,nx=T.corners[ci+dir],ser=nx&&Math.abs(nx.apex-c.apex)<75&&nx.left!==c.left;const kd=(left?'L':'R')+(ser?'s':c.ang>100&&c.R<24?'h':'c');T.at(s,o);T.pos(s,5.6*dir,0,_v);post(B,_v,2.3);B.add(PLANE,mats['w'+kd],M4(_v.x-Math.sin(o.h)*.05*dir,_v.y+2.05,_v.z-Math.cos(o.h)*.05*dir,o.h+(dir>0?Math.PI:0),.95,.95,1));
      if(hash(ci,dir)>.35)add(ribbon([[0,.02],[0,.02]],s-3,s+3,{f:()=>dir>0?[[1.1,.03],[2.9,.03]]:[[-2.9,.03],[-1.1,.03]],st:1,uv:(q,j,S,t)=>dir>0?[j,t]:[1-j,1-t]}),mats.slow)}});
  // 地標告示
  for(const l of T.landmarks){if(['一江橋','樹頭寮','鹿食水','乾溪灣'].includes(l[0])&&0)continue;for(const dir of[1,-1]){const s=l[1]-dir*70;if(s<s0||s>=s1||s<20)continue;T.at(s,o);T.pos(s,6.1*dir,0,_v);for(const e of[-.7,.7])B.add(CYL,mats.plain,M4(_v.x-Math.cos(o.h)*e,_v.y+1.2,_v.z+Math.sin(o.h)*e,0,.04,3.2,.04),'#8d9294');B.add(PLANE,cached('l'+l[0],()=>Tex.brown(l[0],l[0]==='赤崁頂'?'海拔 '+Math.round(T.at(l[1],{}).y)+' 公尺':'')),M4(_v.x-Math.sin(o.h)*.06*dir,_v.y+2.4,_v.z-Math.cos(o.h)*.06*dir,o.h+(dir>0?Math.PI:0),2,.78,1))}}
  // 電線桿與電線
  const PS=42,side=s=>hash(Math.floor(s/840),77)>.5?1:-1;let prev=null;
  for(let s=Math.ceil(s0/PS)*PS;s<s1+PS;s+=PS){if(s>T.len-5)break;const sg=side(s);T.at(s,o);const bri=T.br[o.i]>=0;T.pos(s,6.5*sg,0,_v);const p=_v.clone();if(!bri&&s<s1){B.add(CYL,mats.plain,M4(p.x,p.y+3.4,p.z,0,.13,9.2,.13),'#a3a099');B.add(BOX,mats.plain,M4(p.x,p.y+7.5,p.z,o.h,1.7,.1,.1),'#6f6d68');if(hash(s,3)>.8)B.add(CYL,mats.plain,M4(p.x+.35,p.y+6.3,p.z,0,.27,.8,.27),'#8a9092');if(W.time.night&&(s<7400||hash(s,8)>.86||Math.abs(s-T.topS)<90)){const sp=new THREE.Sprite(mats.lampG);const lx=p.x+Math.cos(o.h)*1.9*sg,lz=p.z-Math.sin(o.h)*1.9*sg;sp.position.set(lx,p.y+6,lz);sp.scale.setScalar(2.4);G.add(sp);add(ribbon([[0,0],[0,0],[0,0]],s-11,s+11,{f:()=>sg>0?[[-3,.06],[1,.06],[5.4,.06]]:[[-5.4,.06],[-1,.06],[3,.06]],uv:(q,j,S,t)=>[j/2,t]}),mats.pool,false,false)}}
    if(prev&&prev.sg===sg)for(const e of[-.7,0,.7]){const A=prev.p.clone().add(V(-Math.cos(prev.h)*e,7.6,Math.sin(prev.h)*e)),Z=p.clone().add(V(-Math.cos(o.h)*e,7.6,Math.sin(o.h)*e));for(let q=0;q<5;q++){const f=t=>A.clone().lerp(Z,t).add(V(0,-3.2*t*(1-t),0));const u=f(q/5),v=f((q+1)/5),m=u.clone().add(v).multiplyScalar(.5),d=v.clone().sub(u),L=d.length();B.add(BOX,mats.wire,M4(m.x,m.y,m.z,Math.atan2(d.x,d.z),.028,.028,L,-Math.asin(d.y/L)))}}
    prev={p,sg,h:o.h}}
  for(const q of T.sites)if(q.s>=s0&&q.s<s1)buildSite(B,q,G);
  // 芒草
  if(Q.grass>0){const L=[],r=rng(ci+900),m=new THREE.Matrix4(),e=new THREE.Object3D(),cc=[];for(let s=s0;s<s1;s+=.62/Q.grass){for(const sg of[-1,1]){if(r()>.72)continue;const t=sideOf(s,sg);if(t===3)continue;if(noise(s*.05,sg*9)<.28)continue;const d=t===1?5.6+T.wallH[sg>0?1:0][Math.round(s/3)]*.16+r()*.5:5.15+r()*2.6;if(T.sites.length&&siteNear(s,d*sg))continue;const y=t===1?T.wallH[sg>0?1:0][Math.min(T.n-1,Math.round(s/3))]-.15:-(d-4.7)*.36;T.pos(s,d*sg,y-.05,_v);e.position.copy(_v);e.rotation.set((r()-.5)*.2,r()*6.28,(r()-.5)*.2);const z=.55+r()*r()*1.25;e.scale.set(z*(.9+r()*.4),z,z);e.updateMatrix();L.push(e.matrix.clone());const g=r();cc.push(new THREE.Color().setRGB(.55+g*.45,.6+g*.3,.38+g*.3))}}
    if(L.length){const im=new THREE.InstancedMesh(geos.grass,mats.grass,L.length);L.forEach((x,i)=>{im.setMatrixAt(i,x);im.setColorAt(i,cc[i])});im.receiveShadow=true;im.computeBoundingSphere();G.add(im)}}
  B.build(G);
  G.traverse(q=>{q.updateMatrix();q.matrixAutoUpdate=false});scene.add(G);return G}
const siteNear=(s,d)=>{for(const q of T.sites)if(Math.abs(q.s-s)<q.r+1&&q.d*d>0)return true;return false};
function post(B,p,h){B.add(CYL,mats.plain,M4(p.x,p.y+h/2-.3,p.z,0,.035,h+.6,.035),'#a5aaac')}
/* ---------- 建物 ---------- */
const HC=['#d8d2c4','#c9b8a0','#cfd3d0','#c49a86','#b7beb9'];
function buildSite(B,q,G){const y=q.y-.35,c=Math.cos(q.ry),s=Math.sin(q.ry); // 區域座標：+z 面向道路
  const at=(x,h,z,sx,sy,sz,mat,color,rx,rz,g=BOX,ry=0)=>B.add(g,mat,M4(q.x+x*c+z*s,y+h,q.z-x*s+z*c,q.ry+ry,sx,sy,sz,rx||0,rz||0),color);
  const P=mats.plain,TN=mats.tin;
  if(q.type==='house'){const h=q.fl*3.1,w=q.w,D=7;at(0,h/2-1.5,-1.4,w,h+3,D,P,HC[q.v]);at(0,h/2,D/2-1.4+.03,w,h,1,mats.fac[q.v],null,0,0,PLANE);at(0,h+.45,-1.4,w+.1,.9,.16,P,'#bdb7aa');at(0,h+.45,-1.4,.16,.9,D,P,'#bdb7aa');
    if(q.v%2)at(0,h+1.6,-2,w*.96,.12,D*.72,TN,['#4f7f78','#8f4b3a','#5b738c'][q.fl%3],.05);at(w*.25,h+1.5,-3,.55,1.5,.55,mats.rail,null,0,0,CYL);at(0,2.95,D/2-.6,w*.94,.09,1.9,TN,['#5c8d84','#a34d3b','#4f6f93'][q.v%3],.14)}
  else if(q.type==='tin'){const w=q.w+1.6,h=3.1,cl=['#7f9a92','#a5644e','#73869a','#a8a79d'][q.v%4];at(0,h/2-1.2,-1,w,h+2.4,5.5,TN,'#c9ccc8');at(-w*.255,h+.35,-1,w*.54,.09,6.4,TN,cl,0,.2);at(w*.255,h+.35,-1,w*.54,.09,6.4,TN,cl,0,-.2);at(-w*.2,1.15,1.78,w*.42,2.3,.05,P,'#59605f');at(w*.26,1.5,1.78,w*.24,1,.05,P,'#26323a')}
  else if(q.type==='shop'){const w=9,cv=q.name==='便利商店';at(0,1.7-1,-2,w,5.4,6,P,'#e2e0d8');at(0,1.4,1.03,w*.9,2.5,.06,P,W.time.night?'#fff3cf':'#3a5560');at(0,3.55,1.15,w,.95,.35,P,cv?'#1c8a5a':'#8a2f24');const m=cached('s'+q.name,()=>Tex.banner(q.name,cv?'24H ・ 出發前先補水':'太平・長龍路',cv?'#127a4d':'#8a2f24'));at(0,3.55,1.35,5,.93,1,m,null,0,0,PLANE);for(const x of[-3.6,-2.9,-2.2])at(x,.55,3,.34,.75,1.5,P,['#2b2f36','#b5261e','#e9e6df'][Math.round(x*-1.2)%3])}
  else if(q.type==='shrine'){at(0,.1,0,4.2,1.4,3.6,P,'#a49c8e');at(0,1.9,-.4,3,2.4,2.2,P,'#a63a2a');at(0,1.7,.73,1.3,1.9,.06,P,'#3a1512');at(0,1.2,.8,.5,.6,.1,P,'#f0c24c');for(const x of[-1.55,1.55])at(x,1.9,1.2,.13,2.5,.13,P,'#c9402c',0,0,CYL);for(const z of[1,-1])at(0,3.45,-.1+z*.8,4.2,.14,1.9,P,'#d2712a',z*.48);at(0,3.9,-.1,4.4,.22,.24,P,'#3f7d57');for(const x of[-2.1,2.1])at(x,4.05,-.1,.7,.16,.22,P,'#3f7d57',0,x>0?.5:-.5);at(0,.95,1.6,.6,.5,.4,P,'#7a6f5d');const m=cached('t'+q.name,()=>Tex.banner(q.name,'合境平安','#7d1d15'));at(0,3.0,1.1,2.4,.45,1,m,null,0,0,PLANE);for(const x of[-1,1])at(x,2.6,1.25,.2,.28,.2,P,'#e23b28',0,0,CYL)}
  else if(q.type==='bat'){ // 蝙蝠洞：岩壁洞口 + 蝙蝠意象
    const r=rng(4);for(let i=0;i<26;i++){const a=i/25*3.14,R=3.2+r()*.9;at(Math.cos(a)*R,Math.sin(a)*R*.95,-.6-r(),1.5+r(),1.4+r(),1.8+r(),P,['#7a756a','#8b8577','#686458'][i%3],r(),r()*3)}at(0,1.5,-1,5.4,4.2,.1,P,'#0b0b0c');
    at(5.6,1.6,1,.16,3.6,.16,P,'#555',0,0,CYL);for(const e of[-1,1]){at(5.6+e*.62,3.55,1,1.15,.34,.1,P,'#2a2730',0,e*.42);at(5.6+e*1.45,3.6,1,.8,.24,.1,P,'#2a2730',0,-e*.4)}at(5.6,3.45,1,.4,.7,.3,P,'#2a2730');const m=cached('batsign',()=>Tex.brown('蝙蝠洞','長龍路三段'));at(-5,1.7,1.5,2.4,.94,1,m,null,0,0,PLANE);for(const x of[-5.9,-4.1])at(x,.9,1.45,.08,2.4,.08,P,'#5a4632')}
  else if(q.type==='pavilion'){at(0,0,0,10,.9,9,P,'#aaa598');for(let i=0;i<6;i++){const a=i/6*6.283;at(Math.cos(a)*2.9,2,Math.sin(a)*2.9,.15,3.4,.15,P,'#9a3324',0,0,CYL)}B.add(CONE,mats.plain,M4(q.x,y+4.35,q.z,q.ry,4,1.7,4),'#b0562c');B.add(CONE,mats.plain,M4(q.x,y+5.35,q.z,q.ry,.5,.9,.5),'#e0b04a');for(let i=0;i<5;i++){const a=i/6*6.283+.52;at(Math.cos(a)*2.5,.85,Math.sin(a)*2.5,1.9,.12,.45,P,'#7d5a3b',0,0,BOX,-a+Math.PI/2)}}
  else if(q.type==='stall'){at(0,.5,0,3.2,1.1,1.1,P,q.n?'#d9d5c9':'#c7372a');at(0,2.75,.1,4.2,.1,3,TN,q.n?'#3f77a8':'#c7372a',.1);for(const x of[-1.9,1.9])for(const z of[-1.2,1.4])at(x,1.2,z,.05,3,.05,P,'#999',0,0,CYL);const m=cached('st'+q.n,()=>Tex.banner(q.n?'愛玉冰・仙草茶':'香腸・茶葉蛋','赤崁頂',q.n?'#245e8a':'#a62a1c'));at(0,2.35,1.62,3.4,.62,1,m,null,0,0,PLANE);for(const x of[-1,-.3,.5,1.1])at(x,1.2,.2,.22,.3,.22,P,['#e0a030','#5a8f3c','#d64b2a'][Math.abs(x*10|0)%3],0,0,CYL)}
}
const CONE=new THREE.ConeGeometry(1,1,6);
/* ---------- 地形圖磚 ---------- */
const TS=160,TN=32;
function buildTile(tx,tz){const G=new THREE.Group(),x0=tx*TS,z0=tz*TS,c=T.near(x0-45,z0-45,x0+TS+45,z0+TS+45),n=TN+1,P=new Float32Array(n*n*3),CO=new Float32Array(n*n*3),UV=new Float32Array(n*n*2),I=new Uint16Array(TN*TN*6),RD=new Float32Array(n*n);
  for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k++){const x=x0+i*5,z=z0+j*5,y=T.ground(x,z,c),d=T.rd;RD[k]=d;P[k*3]=x;P[k*3+1]=y;P[k*3+2]=z;forestTint(x,z,y,C1);const e=sstep(24,6,d);C2.setRGB(.30,.31,.17);C1.lerp(C2,e*.75);const f=1.15;CO[k*3]=C1.r*f;CO[k*3+1]=C1.g*f;CO[k*3+2]=C1.b*f;UV[k*2]=x/7;UV[k*2+1]=z/7}
  for(let j=0,k=0;j<TN;j++)for(let i=0;i<TN;i++){const a=j*n+i;I[k++]=a;I[k++]=a+n;I[k++]=a+1;I[k++]=a+1;I[k++]=a+n;I[k++]=a+n+1}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('color',new THREE.BufferAttribute(CO,3));g.setAttribute('uv',new THREE.BufferAttribute(UV,2));g.setIndex(new THREE.BufferAttribute(I,1));g.computeVertexNormals();
  const N=g.attributes.normal;for(let k=0;k<n*n;k++){const s=sstep(.82,.6,N.getY(k));if(s>0){CO[k*3]=lerp(CO[k*3],.27,s*.6);CO[k*3+1]=lerp(CO[k*3+1],.23,s*.6);CO[k*3+2]=lerp(CO[k*3+2],.15,s*.6)}}
  const m=new THREE.Mesh(g,mats.ground);m.receiveShadow=true;m.userData.own=1;G.add(m);
  // 植被
  const LQ=[0,1,2,3].map(()=>({broad:[],bamboo:[],palm:[],fern:[],banana:[]})),r=rng(tx*733+tz*9176+5),st=6.4/Math.sqrt(Q.dens),e=new THREE.Object3D(),si=T.sites.filter(q=>q.x>x0-9&&q.x<x0+TS+9&&q.z>z0-9&&q.z<z0+TS+9);
  const yAt=(x,z)=>{const u=(x-x0)/5,v=(z-z0)/5,i=Math.min(TN-1,u|0),j=Math.min(TN-1,v|0),a=u-i,b=v-j,q=j*n+i;T.rd=RD[q]*(1-a)*(1-b)+RD[q+1]*a*(1-b)+RD[q+n]*(1-a)*b+RD[q+n+1]*a*b;return(P[q*3+1]*(1-a)+P[q*3+4]*a)*(1-b)+(P[(q+n)*3+1]*(1-a)+P[(q+n)*3+4]*a)*b};
  for(let z=z0+st/2;z<z0+TS;z+=st)for(let x=x0+st/2;x<x0+TS;x+=st){let X=x+(r()-.5)*st*.95,Z=z+(r()-.5)*st*.95;const q=r(),h=r(),y0=yAt(clamp(X,x0,x0+TS-.01),clamp(Z,z0,z0+TS-.01)),d=T.rd;
    if(d<8.6)continue;let bad=false;for(const w of si)if(Math.hypot(w.x-X,w.z-Z)<w.r+3.2){bad=true;break}if(bad)continue;
    const nb=noise(X*.011+50,Z*.011),np=noise(X*.009-20,Z*.009+80),ng=noise(X*.02+7,Z*.02-7);if(ng<.17&&d>14)continue;
    let k='broad',sc=.72+h*.75;
    if(np>.66&&y0<520){k='palm';X=x+(r()-.5)*1.4;Z=z+(r()-.5)*1.4;sc=.8+h*.45}else if(nb>.6)k='bamboo',sc=.8+h*.5;else if(q<.07)k='banana',sc=.8+h*.6;else if(q<.14)k='fern',sc=.7+h*.6;else if(q<.2)k='bamboo',sc=.7+h*.5;
    if(d<11.5&&(k==='broad'||k==='bamboo'))sc*=.8;
    e.position.set(X,y0-.15,Z);e.rotation.set((r()-.5)*.1,r()*6.283,(r()-.5)*.1);e.scale.set(sc*(.9+r()*.25),sc,sc*(.9+r()*.25));e.updateMatrix();const t=r(),v=.72+r()*.42;
    const cc=k==='broad'?(t>.86?[.95*v,.88*v,.5*v]:t>.5?[.62*v,.78*v,.5*v]:[.78*v,.92*v,.55*v]):k==='bamboo'?[.86*v,.92*v,.52*v]:[.85*v,.95*v,.68*v];LQ[(X>=x0+TS/2?1:0)+(Z>=z0+TS/2?2:0)][k].push([e.matrix.clone(),cc])}
  // 遠處整塊一次畫完；近處分四格，看不到的方向可以省略
  const cc=new THREE.Color();m.renderOrder=.5;
  const put=(L,geo)=>{const ms=[];for(const k in L){const a=L[k];if(!a.length)continue;const im=new THREE.InstancedMesh(geo[k],mats[k==='fern'?'palm':k],a.length);a.forEach((q,i)=>{im.setMatrixAt(i,q[0]);im.setColorAt(i,cc.setRGB(...q[1]))});im.receiveShadow=true;im.computeBoundingSphere();im.userData.k=k;im.visible=false;G.add(im);ms.push(im)}return ms};
  const all={};for(const k in LQ[0])all[k]=[].concat(...LQ.map(q=>q[k]));
  G.userData.all=put(all,geos.far);G.userData.q=LQ.map((L,qi)=>({x:x0+(qi&1)*TS/2,z:z0+(qi>>1)*TS/2,ms:put(L,geos),lo:0}));
  G.traverse(q=>{q.matrixAutoUpdate=false});scene.add(G);return G}
function dispose(G){scene.remove(G);G.traverse(q=>{if(q.isInstancedMesh)q.dispose();else if(q.userData.own)q.geometry.dispose()})}
W.clear=()=>{for(const g of chunks.values())dispose(g);for(const g of tiles.values())dispose(g);chunks.clear();tiles.clear()};
/* 串流：每次最多建構 budget 個；回傳剩餘數 */
W.stream=function(px,pz,budget,lx=px,lz=pz){const R=Q.R,want=[],l0=Q.lod*(W.lite?.2:.5),l1=Math.max(W.lite?50:70,Q.lod*(W.lite?.8:1.25)); // W.lite：顯示卡吃力時自動減負
  for(let a=Math.floor((px-R-TS)/TS);a<=Math.floor((px+R+TS)/TS);a++)for(let b=Math.floor((pz-R-TS)/TS);b<=Math.floor((pz+R+TS)/TS);b++){const dx=Math.max(a*TS-px,0,px-(a+1)*TS),dz=Math.max(b*TS-pz,0,pz-(b+1)*TS),d=Math.hypot(dx,dz);if(d<R){const k=a+','+b;if(!tiles.has(k))want.push([d,k,a,b])}}
  const nc=Math.ceil((T.n-1)/CH);for(let i=0;i<nc;i++){const m=Math.min(T.n-1,i*CH+20),d=Math.hypot(T.x[m]-px,T.z[m]-pz)-60;if(d<R&&!chunks.has(i))want.push([d-200,'c',i])}
  want.sort((a,b)=>a[0]-b[0]);let n=0;for(const w of want){if(n>=budget)break;if(w[1]==='c')chunks.set(w[2],buildChunk(w[2]));else tiles.set(w[1],buildTile(w[2],w[3]));n++}
  for(const[k,g]of tiles){const[a,b]=k.split(',').map(Number);const dx=Math.max(a*TS-px,0,px-(a+1)*TS),dz=Math.max(b*TS-pz,0,pz-(b+1)*TS);const d=Math.hypot(dx,dz);if(d>R+90){dispose(g);tiles.delete(k);continue}const lo=d>Math.max(120,Q.lod*1.6)?2:d>Q.lod?1:0;const td=Math.hypot(Math.max(a*TS-lx,0,lx-(a+1)*TS),Math.max(b*TS-lz,0,lz-(b+1)*TS)),far=td>l1;for(const m of g.userData.all){m.visible=far;m.renderOrder=1+td/999}
    for(const q of g.userData.q){if(far){for(const m of q.ms)m.visible=false;continue}const e=Math.hypot(Math.max(q.x-lx,0,lx-q.x-TS/2),Math.max(q.z-lz,0,lz-q.z-TS/2)),lo=e>l1?2:e>l0?1:0,cs=e<SH&&!W.lite;for(const m of q.ms){m.visible=true;m.renderOrder=1+e/999;m.castShadow=cs;if(q.lo!==lo)m.geometry=(lo===2?geos.far:lo?geos.low:geos)[m.userData.k]}q.lo=lo}}
  for(const[i,g]of chunks){const m=Math.min(T.n-1,i*CH+20);if(Math.hypot(T.x[m]-px,T.z[m]-pz)-60>R+90){dispose(g);chunks.delete(i)}}
  let miss=R;for(let i=n;i<want.length;i++)if(want[i][1]!=='c')miss=Math.min(miss,want[i][0]);U.uC.value.set(px,0,pz);U.uNear.value=Math.max(0,miss-15);
  return want.length-n};
W.update=function(cam,focus,dt){U.uTime.value+=dt;
  const s=W.sun;const tx=2*SH/(Q.shadow||1024);const f=focus.clone();f.x=Math.round(f.x/tx/8)*tx*8;f.z=Math.round(f.z/tx/8)*tx*8;f.y=Math.round(f.y/2)*2;s.target.position.copy(f);s.position.copy(f).addScaledVector(W.sunDir,200);s.target.updateMatrixWorld()};
W.stats=()=>({chunks:chunks.size,tiles:tiles.size});
/* 起終點拱門 */
W.gate=function(s,dir,t,sub,bg){const G=new THREE.Group(),B=new Batch(),o=T.at(s,{});for(const d of[-5.5,5.5]){T.pos(s,d,2.6,_v);B.add(BOX,mats.plain,M4(_v.x,_v.y,_v.z,o.h,.34,6.4,.34),'#d9d6cc')}T.pos(s,0,5.5,_v);B.add(BOX,mats.plain,M4(_v.x,_v.y,_v.z,o.h,11.4,1.7,.3),'#eceae2');const m=W.fog(new THREE.MeshLambertMaterial({map:Tex.banner(t,sub,bg)}));m.emissiveMap=m.map;m.emissive.set(W.time.night?'#999':'#6a6a6a');for(const f of[0,1])B.add(PLANE,m,M4(_v.x+Math.sin(o.h)*(f?.17:-.17),_v.y,_v.z+Math.cos(o.h)*(f?.17:-.17),o.h+(f?0:Math.PI),11,1.55,1));B.build(G);scene.add(G);return G};
})();
