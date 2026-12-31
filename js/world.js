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
// 實拍材質用的光線：太陽低一點、對比強一點、顏色收斂。gr=[R,G,B,飽和度]
const PT={dawn:{el:14,si:4,tint:[1.03,1,.93],sun:'#ffd3a0',hemi:['#b9c8da','#7a7660',2.1],exp:1.2,gr:[1.03,1.0,.96,.86]},noon:{el:46,az:228,si:4.4,sun:'#fff0d8',hemi:['#c3d4e8','#8a8468',2.2],exp:1.0,gr:[1.02,1.0,.965,.86]},
 dusk:{el:11,si:4.6,tint:[1.05,.975,.87],sun:'#ffbf88',hemi:['#bfc2cc','#7d6c58',2.05],exp:1.28,gr:[1.05,1.0,.93,.88]},night:{hemi:['#5a71a0','#2c343d',1.0],gr:[.97,1,1.05,.85]}};
const col=c=>{const q=new THREE.Color();q.setStyle(c,THREE.LinearSRGBColorSpace);return q}; // 直接當顯示色
const U=W.U={uA:{value:col('#fff')},uS:{value:col('#fff')},uTop:{value:col('#fff')},uSun:{value:V(0,1,0)},uDen:{value:.001},uMist:{value:V(150,100,.001)},uTime:{value:0},uC:{value:V(0,0,0)},uNear:{value:0},uCloud:{value:.5},uHz:{value:3},uNight:{value:0},uGr:{value:new THREE.Vector4(1,1,1,1)},uPano:{value:null},uPa:{value:new THREE.Vector2(-9,1)},uTi:{value:new THREE.Vector3(1,1,1)}};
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
/* 實拍材質：一張貼圖裝凹凸（RG）和細部明暗（B），再算太陽反光與天空的掠射反光 */
const PHO=`uniform sampler2D uNm;uniform vec4 uNr;uniform vec2 uNs;
mat3 tbnOf(vec3 p,vec3 n,vec2 uv){vec3 a=dFdx(p),b=dFdy(p);vec2 s=dFdx(uv),t=dFdy(uv);vec3 q=cross(b,n),r=cross(n,a);vec3 T=q*s.x+r*t.x,B=q*s.y+r*t.y;float d=max(dot(T,T),dot(B,B));float k=d==0.?0.:inversesqrt(d);return mat3(T*k,B*k,n);}
`;
W.FOG=FOG;
const LITP=road=>`float fd=1.;
#ifdef DOUBLE_SIDED
fd=gl_FrontFacing?1.:-1.;
#endif
vec2 nu=vMapUv*uNr.xy;vec3 pk=texture2D(uNm,nu).xyz;float nk=uNs.x${road?'*step(abs(vMapUv.x-.5),.436)':''};
diffuseColor.rgb*=1.+(pk.b-.5)*uNr.w${road?'*step(abs(vMapUv.x-.5),.436)':''};${road?`
{float lx=abs(vMapUv.x-.5)*9.4,q1=(lx-1.15)/.3,q2=(lx-2.8)/.32,q3=(lx-1.97)/.35;diffuseColor.rgb*=1.-.13*(exp(-q1*q1)+exp(-q2*q2))-.06*exp(-q3*q3);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.29,.23),smoothstep(3.95,4.75,lx)*.42);}`:''}
vec3 gn=normalize(vNormal)*fd,mn=vec3((pk.xy*2.-1.)*nk,1.),N=normalize(tbnOf(-vViewPosition,gn,nu)*mn),Vv=normalize(vViewPosition);
float sl=dot(N,directionalLights[0].direction);vec3 sky=hemisphereLights[0].skyColor;
vec3 irr=mix(hemisphereLights[0].groundColor,sky,.5+.5*dot(N,hemisphereLights[0].direction)),sp=vec3(0.);float fr=pow(1.-clamp(dot(N,Vv),0.,1.),5.);
if(sl>0.&&dot(gn,directionalLights[0].direction)>0.){float sh=1.;
#if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
if(receiveShadow)sh=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]);
#endif
irr+=directionalLights[0].color*(sl*sh);vec3 H=normalize(directionalLights[0].direction+Vv);float nh=clamp(dot(N,H),0.,1.),lh=clamp(dot(directionalLights[0].direction,H),0.,1.),a2=uNr.z*uNr.z*uNr.z*uNr.z,d=nh*nh*(a2-1.)+1.;
sp+=directionalLights[0].color*(sl*sh*a2/(12.57*d*d*max(.1,lh*lh)*(uNr.z+.5))*.05*uNs.y);}
#if NUM_SPOT_LIGHTS>0
{IncidentLight il;getSpotLightInfo(spotLights[0],-vViewPosition,il);if(il.visible)irr+=il.color*max(dot(N,il.direction),0.);}
#endif
sp+=sky*.32*fr*(1.-uNr.z*.72)*uNs.y;
reflectedLight.directDiffuse=irr*RECIPROCAL_PI*diffuseColor.rgb+sp;`;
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
W.fog=function(m,o={}){const lam=!!m.isMeshLambertMaterial,key='f'+(o.wind||0)+(o.far||0)+(lam?'L':'')+(o.pho?'P'+(o.road||0):'')+(o.leaf?'T':'')+(o.back?'K':'')+(o.cloth?'C':'')+(o.flip?'V'+o.flip:'')+(o.grain?'G'+o.grain+o.grainK:'');
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);if(o.pho)Object.assign(s.uniforms,o.pho);if(o.cloth)s.uniforms.uCl=o.cloth;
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
    if(lam)f=f.replace('#include <normal_fragment_begin>','').replace('#include <normal_fragment_maps>','').replace('#include <lights_lambert_fragment>','').replace('#include <lights_fragment_maps>','').replace('#include <lights_fragment_end>','').replace('#include <lights_fragment_begin>',o.pho?LITP(o.road):o.leaf?LIT.replace('float sl=vLit.x*fd;','float sl=vLit.x*fd;vec3 thru=vec3(1.);if(sl<0.){sl*=-.62;thru=vec3(.86,1.02,.42);}else sl=sl*.72+.28;').replace('directionalLights[0].color*(sl*sh)','directionalLights[0].color*thru*(sl*sh)'):LIT);
    if(o.cloth){ // 外套隨風：往下風處跑的波浪（頂點）＋細皺褶（法線）。uCl＝風力、相位、鬆緊
      const PH='float wl(vec3 p){return mix(1.45-p.y,-1.15*abs(p.x),smoothstep(.2,.3,abs(p.x)));}';
      s.vertexShader='attribute float flap;varying vec3 vCp;varying float vFl;uniform vec4 uCl;'+PH+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      {float fw=flap*uCl.x*uCl.z,q=wl(position);vCp=position;vFl=fw;transformed+=objectNormal*fw*(.024+.019*sin(q*26.-uCl.y)+.011*sin(q*41.-uCl.y*1.63+position.x*19.)+.008*sin(position.x*31.+uCl.y*.71));}`);
      f='varying vec3 vCp;varying float vFl;uniform vec4 uCl;'+PH+'float ch(vec3 p){float q=wl(p),w=.7*sin(p.x*23.+uCl.y*.37)+.5*sin(p.y*17.-uCl.y*.29);return sin(q*62.-uCl.y*1.3+w*1.7)*.0042+sin(q*97.-uCl.y*2.1+p.x*34.+w)*.0022;}\n'+f.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      if(vFl>.01){float h=ch(vCp)*vFl*clamp(3.-length(vViewPosition)*.25,0.,1.);vec3 X=dFdx(-vViewPosition),Y=dFdy(-vViewPosition),r1=cross(Y,normal),r2=cross(normal,X);float dt=dot(X,r1);vec3 gr=sign(dt)*(dFdx(h)*r1+dFdy(h)*r2);normal=normalize(abs(dt)*normal-gr);}`)}
    if(o.grain){ // 塑膠、皮革、鑄件的細微顆粒：用物件座標的雜訊擾動法線
      s.vertexShader='varying vec3 vOp;'+s.vertexShader.replace('#include <fog_vertex>','vOp=position;#include <fog_vertex>').replace('vec4 wq=','vOp=position;vec4 wq=');
      f=`varying vec3 vOp;float gh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}vec3 gn3(vec3 x){vec3 i=floor(x);return vec3(gh(i),gh(i+vec3(3.,7.,1.)),gh(i+vec3(9.,2.,5.)))-.5;}
`+f.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(normal+gn3(vOp*'+o.grain+')*'+o.grainK.toFixed(2)+'*clamp(3.2-length(vViewPosition)*.5,0.,1.));')}
    if(o.flip)f=f.replace('#include <lights_physical_fragment>','{float ff=1.-abs(dot(normalize(vNormal),normalize(vViewPosition)));diffuseColor.rgb*=mix(vec3(1.),vec3('+o.flip+'),smoothstep(.18,.85,ff));}\n#include <lights_physical_fragment>'); // 變色漆：側看偏藍
    if(o.back)f=f.replace('#include <alphatest_fragment>','#include <alphatest_fragment>\nif(!gl_FrontFacing)diffuseColor.rgb=vec3(.26,.27,.28);'); // 標誌背面是鐵板，不是左右相反的圖案
    s.fragmentShader='varying vec4 vFg;uniform vec4 uGr;'+(o.pho?PHO:'')+(lam?'varying vec2 vLit;':'')+(o.far?'varying vec2 vXZ;uniform vec3 uC;uniform float uNear;':'')+'\n'+f
      .replace('void main() {','void main() {'+(o.far?'if(distance(vXZ,uC.xz)<uNear)discard;':''))
      .replace('#include <fog_fragment>','{vec3 g=gl_FragColor.rgb;g=mix(vec3(dot(g,vec3(.3,.59,.11))),g,uGr.w)*uGr.rgb;gl_FragColor.rgb=mix(g,vFg.rgb,vFg.a);}')};
  m.customProgramCacheKey=()=>key;return m};
/* ---------- 合批工具 ---------- */
class Batch{constructor(){this.b=new Map()}
  add(geo,mat,m4,color){let q=this.b.get(mat);if(!q)this.b.set(mat,q={p:[],n:[],u:[],c:[],i:[]});const g=geo,P=g.attributes.position,N=g.attributes.normal,UV=g.attributes.uv,base=q.p.length/3,v=V(),n3=new THREE.Matrix3().getNormalMatrix(m4),c=color?(color.isColor?color:new THREE.Color(color)):null;
    for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).applyMatrix4(m4);q.p.push(v.x,v.y,v.z);v.fromBufferAttribute(N,i).applyMatrix3(n3).normalize();q.n.push(v.x,v.y,v.z);q.u.push(UV?UV.getX(i):0,UV?UV.getY(i):0);q.c.push(c?c.r:1,c?c.g:1,c?c.b:1)}
    if(g.index)for(let i=0;i<g.index.count;i++)q.i.push(base+g.index.getX(i));else for(let i=0;i<P.count;i++)q.i.push(base+i)}
  build(group,shadow=true){for(const[mat,q]of this.b){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(q.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(q.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(q.u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(q.c,3));g.setIndex(q.i);const m=new THREE.Mesh(g,mat);m.castShadow=shadow&&!mat.transparent&&mat!==mats.wire;m.receiveShadow=true;m.userData.own=1;group.add(m)}}}
W.Batch=Batch;
const BOX=new THREE.BoxGeometry(1,1,1),CYL=new THREE.CylinderGeometry(1,1,1,10),PLANE=new THREE.PlaneGeometry(1,1);const PLANEF=PLANE.clone();{const u=PLANEF.attributes.uv;for(let i=0;i<4;i++)u.setX(i,1-u.getX(i))} // 圖案左右相反、正面朝向不變
const M4=(x,y,z,ry=0,sx=1,sy=1,sz=1,rx=0,rz=0)=>new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')),V(sx,sy,sz));
const CT={};W.contact=(L,B,two)=>{const m=CT[two]||(CT[two]=new THREE.MeshBasicMaterial({map:Tex.contact(two),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-8,polygonOffsetUnits:-8,toneMapped:false})),q=new THREE.Mesh(CT.g||(CT.g=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2)),m);q.scale.set(B,1,L);q.position.y=.028;q.renderOrder=.8;q.userData.shared=1;return q};
W.BOX=BOX;W.CYL=CYL;W.M4=M4;
let mats,geos,scene,Q;const SH=52; // 陰影範圍（公尺，半徑）
const quality={low:{simple:1,R:300,dens:.45,grass:.35,shadow:0,pr:.75,lod:30},mid:{mir:1,R:430,dens:.72,grass:.55,shadow:1024,pr:1,lod:85},high:{mir:1,R:580,dens:1,grass:1,shadow:2048,pr:2,lod:170,std:1}};
W.quality=quality;
/* ---------- 初始化 ---------- */
W.init=function(sc,q,custom){scene=sc;W.setQuality(q,custom);
  const L=(o,f)=>W.fog(new THREE.MeshLambertMaterial(o),f);
  const DS=THREE.DoubleSide;
  mats=W.mats={road:W.fog(new THREE.MeshStandardMaterial({map:Tex.road(matchMedia('(pointer:coarse)').matches?512:1024),roughness:.86,metalness:0})),
    ground:L({map:Tex.ground(),vertexColors:true}),far:L({map:Tex.canopy(),vertexColors:true},{far:1}),
    wall0:L({map:Tex.wall(0)}),wall1:L({map:Tex.wall(1)}),
    rail:W.fog(new THREE.MeshStandardMaterial({color:'#b9bec0',roughness:.45,metalness:.55,side:DS})),
    conc:L({map:Tex.concrete(),vertexColors:true}),plain:L({vertexColors:true}),side:L({map:Tex.side(),vertexColors:true}),
    car:W.fog(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.3,metalness:.25})),
    cglass:W.fog(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.07,metalness:.35})),
    tin:L({map:Tex.tin(),vertexColors:true}),
    hole:L({map:Tex.hole(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}),
    chev:L({map:Tex.chevron(),side:DS},{back:1}),slow:L({map:Tex.slow(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}),
    mirror:W.Mirror.roadMat(),
    wire:W.fog(new THREE.LineBasicMaterial({color:'#1a1c1e',transparent:true,opacity:.75})),
    broad:L({map:Tex.broad(),alphaTest:.42,side:DS},{wind:'.0011'}),bamboo:L({map:Tex.bamboo(),alphaTest:.36,side:DS},{wind:'.0022'}),
    palm:L({map:Tex.palm(),alphaTest:.4,side:DS},{wind:'.0010'}),banana:L({map:Tex.banana(),alphaTest:.4,side:DS},{wind:'.004'}),
    grass:L({map:Tex.grass(),alphaTest:.38,side:DS},{wind:'.06'}),
    lampG:new THREE.SpriteMaterial({map:Tex.glow(),color:'#ffd9a0',blending:THREE.AdditiveBlending,depthWrite:false,transparent:true}),
    pool:new THREE.MeshBasicMaterial({map:Tex.glow(),color:'#8a5f2c',blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6})};
  mats.fac=[0,1,2,3,4].map(i=>L({map:Tex.facade(i)}));
  for(const k of['Rc','Lc','Rh','Lh','Rs','Ls'])mats['w'+k]=L({map:Tex.warn(k),alphaTest:.5,side:DS},{back:1});
  geos={broad:treeGeo(),bamboo:bambooGeo(),palm:palmGeo(9.5,.11,8,2.5,.9),fern:palmGeo(4.6,.13,11,2.7,.55),banana:bananaGeo(),bush:bushGeo(3),grass:grassGeo()};
  geos.low={broad:treeGeo(1),bamboo:bambooGeo(1),palm:palmGeo(9.5,.11,5,2.5,.9,1),fern:palmGeo(4.6,.13,6,2.7,.55,1),banana:bananaGeo(1),bush:bushGeo(2)};
  geos.far={broad:treeGeo(2),bamboo:bambooGeo(2),palm:palmGeo(9.5,.11,4,2.5,.9,2),fern:palmGeo(4.6,.13,4,2.7,.55,2),banana:palmGeo(1.9,.12,4,2.3,.6,2),bush:bushGeo(1)}; // 遠樹只有幾十個像素高，用最省的外形
  for(const g of[geos,geos.low,geos.far]){g.broad2=g.broad;g.bush2=g.bush}mats.broad2=mats.broad;mats.bush=mats.broad;W.geosBase=geos;
  mats.roadStd=mats.road;mats.roadLam=L({map:mats.road.map});mats.road=Q.std?mats.roadStd:mats.roadLam;base={};for(const k of['road','ground','wall0','wall1','conc','tin','fac','side','broad','bamboo','palm','banana','grass','far','broad2','bush','hole'])base[k]=mats[k];
  planSites();planEdges();planSigns();planHoles();buildSky();buildFar();
  W.sun=new THREE.DirectionalLight('#fff',3);W.sun.shadow.bias=-.00012;W.sun.shadow.normalBias=.05;scene.add(W.sun,W.sun.target);
  W.hemi=new THREE.HemisphereLight('#fff','#777',1);scene.add(W.hemi);
  buildCity();
};
W.setQuality=(q,custom)=>{Q=W.Q=q==='custom'&&custom?{...custom,lod:custom.R>=580?170:custom.R>=430?85:30,std:custom.shadow>=2048,simple:custom.photo===0?1:0,mir:custom.mir===0?0:1,abs:1}:quality[q]||quality.mid;W.qn=q;if(mats&&mats.roadStd){mats.road=Q.std?mats.roadStd:mats.roadLam;base.road=mats.road;pick()}};
/* 實拍材質包：第一次用到時才載入；「順暢」檔不載入 */
let base=null,photo=null,loading=null;const farL=[];
function pick(){W.photo=!Q.simple&&!!photo;Object.assign(mats,W.photo?{...base,...photo}:base);geos=W.photo&&W.geosPhoto?W.geosPhoto:W.geosBase;for(const m of farL)m.material=mats.far}
W.prepare=async function(){if(Q.simple)return;if(!photo)await(loading=loading||loadPhoto().catch(e=>{console.warn('實拍材質載入失敗，改用簡化材質',e);photo=null}));pick()};
async function loadPhoto(){if(!window.ASSETS)await new Promise((ok,no)=>{const s=document.createElement('script');s.src=(document.querySelector('meta[name=assets]')||{}).content||'js/assets.js';s.onload=ok;s.onerror=()=>no(new Error('assets.js'));document.head.append(s)});
  const A=window.ASSETS,tx={};await Promise.all(Object.keys(A.img).map(async k=>{const im=new Image();im.src=A.img[k];await im.decode();const lin=/_n$/.test(k),t=new THREE.Texture(im);t.colorSpace=lin?THREE.NoColorSpace:THREE.SRGBColorSpace;t.wrapS=t.wrapT=/^card|^sky/.test(k)?THREE.ClampToEdgeWrapping:THREE.RepeatWrapping;if(/^sky/.test(k)){t.wrapS=THREE.RepeatWrapping;t.generateMipmaps=false;t.minFilter=THREE.LinearFilter}t.anisotropy=/^road/.test(k)?8:/^card/.test(k)?1:4;t.needsUpdate=true;tx[k]=t}));A.img=null;W.tx=tx;
  // rep：凹凸貼圖相對顏色貼圖的重複次數；[粗糙度, 細部明暗, 凹凸強度, 反光]
  const L=(o,f)=>W.fog(new THREE.MeshLambertMaterial(o),f),P=(d,n,rep,[ro,det,nk,sp],o={},f={})=>L({map:tx[d],...o},{...f,pho:{uNm:{value:tx[n]},uNr:{value:new THREE.Vector4(rep[0],rep[1],ro,det)},uNs:{value:new THREE.Vector2(nk,sp)}}}),rp=(k,x,y)=>{const t=tx[k];t.repeat.set(x,y);return k},VC={vertexColors:true},rp2=(k,s)=>{tx[k].repeat.set(s,s);return tx[k]};
  photo={road:P('road_d','road_n',[9.4/3.5,18.8/3.5],[.6,1.1,1,1],{color:'#aeadac'},{road:1}),ground:P(rp('ground_d',7/2.6,7/2.6),'ground_n',[1,1],[.9,.6,1.2,.3],{...VC,color:'#a3a78e'}),wall0:P('wall_d','wall_n',[1,1],[.82,.5,1,.5],{color:'#cfcfca'}),wall1:P(rp('stone_d',3,1.6),'stone_n',[1,1],[.85,.3,1.2,.5]),conc:L({map:tx.conc_d,...VC}),tin:P('tin_d','tin_n',[1,1],[.5,0,1,1.3],VC)};
  if(tx.hole_d){const DC=k=>({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-k,polygonOffsetUnits:-k});photo.hole=P('hole_d','hole_n',[1,1],[.85,.2,1.5,.5],DC(3));photo.litter=L({map:tx.litter,...DC(2)});photo.vine=L({map:tx.vine,alphaTest:.34,side:THREE.DoubleSide},{leaf:1});photo.plume=L({map:tx.card_plume,color:'#d9cdb8',alphaTest:.26,side:THREE.DoubleSide},{wind:'.018',leaf:1})}
  Tex.plasterImg=tx.plaster.image;photo.fac=[0,1,2,3,4].map(i=>L({map:Tex.facade(i)}));photo.side=L({map:Tex.side(),...VC});if(tx.far_d)photo.far=L({map:rp2('far_d',1.35),vertexColors:true},{far:1}),photo.far.color.setRGB(1.6,1.5,1.55);if(W.photoPlants)W.photoPlants(photo,tx,L,A)}
W.setTime=function(key){const t=W.photo?{...W.TIMES[key],...PT[key]}:W.TIMES[key];
  // 實拍天空：太陽方位對到照片，霧的顏色取自照片的地平線
  const pn=W.photo&&W.tx['sky_'+key],pm=pn&&window.ASSETS.meta.sky[key];U.uPano.value=pn||W.tx1||(W.tx1=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1));U.uPa.value.set(pn?t.az*Math.PI/180:-9,pm?pm.frac:1);if(pm){const g=c=>{const q=new THREE.Color();q.setStyle(c,THREE.LinearSRGBColorSpace);const T3=t.tint||[1,1,1];return'#'+[q.r*T3[0],q.g*T3[1],q.b*T3[2]].map(v=>Math.round(Math.min(1,v)*255).toString(16).padStart(2,'0')).join('')};t.hor=g(pm.hor);t.glow=g(pm.glow);t.top=g(pm.top)}U.uTi.value.set(...(t.tint||[1,1,1]));
  const gr=W.photo?t.gr:[1,1,1,1];U.uGr.value.set(...gr);W.time=t;W.timeKey=key;const el=t.el*Math.PI/180,az=t.az*Math.PI/180;
  // 方位角：0=北 90=東；z 為南
  W.sunDir=V(Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el));
  U.uSun.value.copy(W.sunDir);U.uA.value.copy(col(t.hor));U.uS.value.copy(col(t.glow));U.uTop.value.copy(col(t.top));U.uDen.value=t.den;U.uMist.value.set(t.mist[0],t.mist[1],t.mist[2]);U.uCloud.value=t.cloud;U.uHz.value=t.hz;U.uNight.value=t.night?1:0;
  W.sun.color.set(t.sun);W.sun.intensity=t.si;W.hemi.color.set(t.hemi[0]);W.hemi.groundColor.set(t.hemi[1]);W.hemi.intensity=t.hemi[2];
  W.sun.castShadow=!!Q.shadow;if(Q.shadow){const s=W.sun.shadow;if(s.mapSize.x!==Q.shadow){s.mapSize.set(Q.shadow,Q.shadow);if(s.map){s.map.dispose();s.map=null}}const c=s.camera;c.left=c.bottom=-SH;c.right=c.top=SH;c.near=1;c.far=420;c.updateProjectionMatrix()}
  W.city.visible=!!t.night||key==='dusk';W.city.material.opacity=t.night?1:.35;
  for(const m of Object.values(mats).flat())if(m.emissive&&m.map&&(m===mats.chev||[mats.wRc,mats.wLc,mats.wRh,mats.wLh,mats.wRs,mats.wLs].includes(m))){m.emissiveMap=m.map;m.emissive.set(t.night?'#5a5a5a':'#000');m.needsUpdate=true}
  if(W.renderer){W.renderer.toneMappingExposure=t.exp;bakeSky();const pm=new THREE.PMREMGenerator(W.renderer),es=new THREE.Scene(),d=skySrc.clone();es.add(d);if(W.env)W.env.dispose();W.env=pm.fromScene(es,.02,1,20000).texture;pm.dispose();mats.rail.envMap=W.env;mats.rail.envMapIntensity=.5;mats.rail.needsUpdate=true;mats.cglass.envMap=W.env;mats.cglass.envMapIntensity=.9;mats.cglass.needsUpdate=true;mats.car.envMap=W.env;mats.car.envMapIntensity=.7;mats.car.needsUpdate=true}
};
/* ---------- 天空 ---------- */
function buildSky(){const m=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,depthTest:false,uniforms:U,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 d;uniform vec3 uA,uS,uTop,uSun;uniform float uTime,uCloud,uNight,uHz;uniform sampler2D uPano;uniform vec2 uPa;uniform vec3 uTi;
 float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
 float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
 void main(){vec3 v=normalize(d);float y=max(v.y,0.);
 float s=pow(max(dot(normalize(vec3(v.x,v.y*.4,v.z)),normalize(vec3(uSun.x,.05,uSun.z))),0.),5.);
 vec3 hor=mix(uA,uS,s*.8);if(uPa.x>-8.){float az=atan(v.x,-v.z),e=asin(clamp(v.y,-1.,1.))*57.29578;vec3 p=texture2D(uPano,vec2(fract(.5+(az-uPa.x)/6.2831853),1.-clamp((90.-e)/(180.*uPa.y),0.,1.))).rgb*uTi;p=mix(p,vec3(dot(p,vec3(.3,.59,.11))),.26);p=pow(p,vec3(.80))*vec3(.97,1.,1.);gl_FragColor=vec4(mix(hor,p,smoothstep(-.02,.11,v.y)),1.);return;}vec3 c=mix(hor,uTop,1.-exp(-y*uHz));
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
function bakeSky(){const n=Q.pr<1?1024:1536;if(!skyRT||skyRT.width!==n){if(skyRT)skyRT.dispose();skyRT=new THREE.WebGLCubeRenderTarget(n)}const s=new THREE.Scene();s.add(skySrc);new THREE.CubeCamera(1,20000,skyRT).update(W.renderer,s);s.remove(skySrc);W.sky.material.uniforms.t.value=skyRT.texture;W.Mirror.sky(skyRT.texture)}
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
    const g2=new THREE.BufferGeometry();for(const k of['position','normal','color','uv'])g2.setAttribute(k,G.attributes[k]);g2.setIndex(new THREE.BufferAttribute(new Uint32Array(ix),1));g2.boundingSphere=bx.getBoundingSphere(new THREE.Sphere());g2.boundingSphere.radius+=30;const m=new THREE.Mesh(g2,mats.far);farL.push(m);m.renderOrder=5;m.matrixAutoUpdate=false;scene.add(m)}}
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
function bushGeo(n){const b=new GB(),r=rng(52),cen=V(0,-.2,0);for(let i=0;i<n;i++){const a=i/3*6.28;cluster(b,r,V(n>1?Math.cos(a)*.42:0,.42+(i%2)*.16,n>1?Math.sin(a)*.42:0),n>1?.62:.95,cen)}return b.geo()}
function grassGeo(){const b=new GB();for(let i=0;i<3;i++){const a=i/3*3.14;b.quad(V(0,.42,0),V(Math.cos(a)*.62,0,Math.sin(a)*.62),V(0,.52,0),[.01,.01,.99,.99],()=>V(0,1,0))}return b.geo()}
/* ---------- 實拍植物的面片外形 ---------- */
const UPN=()=>V(0,1,0);
/* 直立面片：hw 半寬、h 高、uv [u0,v0,u1,v1]、底部在 y0；n 片繞中心交叉 */
function upright(b,n,hw,h,uvs,y0=-.05,rot=0,cen,ox=0,oz=0){for(let i=0;i<n;i++){const a=rot+i/n*Math.PI,uv=uvs[i%uvs.length];b.quad(V(ox,y0+h/2,oz),V(Math.cos(a)*hw,0,Math.sin(a)*hw),V(0,h/2,0),uv,cen?(x,y,z)=>V((x-cen.x)*1.2,(y-cen.y)*.9+1.2,(z-cen.z)*1.2).normalize():UPN)}}
const GC=[[.02,.462,.98,.998],[.03,.012,.97,.420]],BA=[.01,.576,.99,.998],BB=[.01,.262,.99,.550],BF=[.02,.008,.98,.236];
W.photoPlants=function(ph,tx,L){const lf=(k,at,wind)=>L({map:tx[k],alphaTest:at,side:THREE.DoubleSide},{wind,leaf:1});
  ph.bamboo=lf('card_bamboo',.34,'.0022');ph.palm=lf('card_palm',.34,'.0010');ph.banana=lf('card_banana',.4,'.004');ph.grass=lf('card_grass',.3,'.05');ph.bush=lf('card_bush',.3,'.012');
  const g=f=>{const b=new GB();f(b);return b.geo()},P={...geos},A={...geos.low},Z={...geos.far};
  P.plume=g(b=>upright(b,2,.82,2.35,[[.01,.004,.99,.996]],-.05));
  P.grass=g(b=>upright(b,3,.66,.72,[GC[0],GC[1],GC[0]]));
  P.bush=A.bush=g(b=>{upright(b,2,.95,.92,[BA],-.08);upright(b,1,1.15,.78,[BB],-.06,.8,null,.1,.25)});Z.bush=g(b=>upright(b,2,.95,.92,[BA]));
  P.bush2=A.bush2=g(b=>{upright(b,3,.78,.52,[BF],-.05);upright(b,1,.9,.6,[BB],-.05,.5,null,-.3,.2)});Z.bush2=Z.bush;
  // 竹叢：整叢照片交叉，近處再加竹竿和外圍枝葉
  const CB=[.03,.135,.625,.995],S1=[.64,.60,.995,.985],S2=[.64,.17,.995,.56],cb=V(0,4.5,0),H=9.4,HW=3.3;
  P.bamboo=g(b=>{upright(b,3,HW,H,[CB],-.3,.2,cb);const r=rng(41);for(let i=0;i<5;i++){const a=i*1.3,q=.25+r()*.5;b.tube(V(Math.cos(a)*q,-1,Math.sin(a)*q),V(Math.cos(a)*q*1.7,5.2,Math.sin(a)*q*1.7),.05,.042,5)}for(let i=0;i<9;i++){const a=i*.698+r()*.4,q=1.3+r()*1.1,y=3.6+r()*4.2,s=1.05+r()*.5,w=a+1.57+(r()-.5)*.8;b.quad(V(Math.cos(a)*q,y,Math.sin(a)*q),V(Math.cos(w)*s,(r()-.5)*.3,Math.sin(w)*s),V(-Math.cos(a)*.25*s,.98*s,-Math.sin(a)*.25*s),i%2?S1:S2,(x,y,z)=>V(x,(y-4.5)*.5+1.4,z).normalize())}});
  A.bamboo=g(b=>{upright(b,3,HW,H,[CB],-.3,.2,cb);const r=rng(43);for(let i=0;i<3;i++){const a=i*2.1,s=1.5;b.quad(V(Math.cos(a)*1.5,5+r()*2.4,Math.sin(a)*1.5),V(Math.cos(a+1.57)*s,0,Math.sin(a+1.57)*s),V(0,s,0),S1,(x,y,z)=>V(x,(y-4.5)*.5+1.4,z).normalize())}});Z.bamboo=g(b=>upright(b,2,HW,H,[CB],-.3,.2,cb));
  // 闊葉樹：整棵樹的照片交叉，近處再包一圈枝葉特寫，看起來有厚度
  const tree=(k,H,mt)=>{const n=tx['card_'+mt]?mt:tx.card_tree2?'tree2':null;if(!n)return;const m=window.ASSETS.meta.plants['card_'+n],w=H*(m.ara+m.arb)/4,cen=V(0,H*.55,0),vw=[m.a,m.b,[m.a[2],m.a[1],m.a[0],m.a[3]]],up=(b,n)=>vw.slice(0,n).forEach((v,i)=>upright(b,1,H*(i===1?m.arb:m.ara)/2,H,[v],-.15,.4+i*Math.PI/n,cen));ph[k]=ph[k+'_']||lf('card_'+n,.3,'.0011');
    Z[k]=g(b=>up(b,2));A[k]=g(b=>up(b,3));
    P[k]=g(b=>{up(b,3);const r=rng(H*10|0);for(let i=0;i<14;i++){const a=i*2.4+r()*.5,q=.35+.6*Math.sqrt((i+.5)/14),y=H*(.62+.27*(1-q)+(r()-.5)*.12),s=H*(.115+r()*.04),c=V(Math.cos(a)*w*q*.82,y,Math.sin(a)*w*q*.82),t=a+1.57+(r()-.5)*.9;b.quad(c,V(Math.cos(t)*s*m.car,(r()-.5)*.2*s,Math.sin(t)*s*m.car),V(-Math.cos(a)*s*.45,s*.9,-Math.sin(a)*s*.45),m.c,(x,yy,z)=>V((x-cen.x)*1.2,(yy-cen.y)*.9+1.2,(z-cen.z)*1.2).normalize())}})};
  tree('broad',8.2,'tree1');tree('broad2',6.6,'tree2');P.low=A;P.far=Z;W.geosPhoto=P};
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
/* ---------- 開放路側的邊界 ----------
   沒有牆和護欄的地方，離路中心 5.95 公尺做一道看得到的水泥路緣；旁邊有房屋就以房屋正面為界；
   放不下的地方（岔路、兩段路緊鄰）是草地，只會慢下來 */
const CURB=5.95,FRONT={house:[q=>q.w/2+.15,3.75],tin:[q=>q.w/2+1,3.4],shop:[()=>4.6,3.7],shrine:[()=>2.6,3.1],bat:[()=>6.6,2.2],pavilion:[()=>7.2,6.7],stall:[()=>3,2.75]};
function planEdges(){const n=T.n,N=Math.ceil(T.len)+2;T.curb=[new Uint8Array(n),new Uint8Array(n)];T.lim=[new Float32Array(N).fill(6.9),new Float32Array(N).fill(6.9)];T.ek=[new Uint8Array(N),new Uint8Array(N)];T.cb=[new Float32Array(N).fill(CURB),new Float32Array(N).fill(CURB)];
  for(let q=0;q<2;q++){const sg=q?1:-1,C=T.curb[q],L=T.lim[q],E=T.ek[q];
    for(let i=0;i<n-1;i++){if(T.side[q][i]||T.br[i]>=0||T.br[Math.min(n-1,i+1)]>=0)continue;let ok=1;for(const w of T.sites)if(w.d*sg>0&&Math.abs(w.s-(i+.5)*3)<w.r+2.5){ok=0;break}
      if(ok)for(const e of[0,1]){const j=i+e,x=T.x[j]-Math.cos(T.h[j])*6.2*sg,z=T.z[j]+Math.sin(T.h[j])*6.2*sg;for(const m of T.near(x-9,z-9,x+9,z+9))if(Math.abs(m-i)>9){const u=Math.hypot(T.x[m]-x,T.z[m]-z);if(u<5.6){ok=0;break}}}
      C[i]=ok}
    for(let i=0;i<n;){let j=i;while(j<n&&C[j]===C[i])j++;if(C[i]&&j-i<3)C.fill(0,i,j);i=j}
    for(let s=0;s<N;s++){const i=T.sideI(s);if(C[i]){L[s]=CURB-.2;E[s]=1}
      else if(!T.side[q][i]){let m=6.9;const o=T.at(s,{}),x=o.x-Math.cos(o.h)*6*sg,z=o.z+Math.sin(o.h)*6*sg;for(const k of T.near(x-9,z-9,x+9,z+9))if(Math.abs(k-i)>9)m=Math.min(m,Math.max(5.2,Math.hypot(T.x[k]-o.x,T.z[k]-o.z)-5.2));L[s]=m}}
    /* 接到牆、護欄、橋欄之前，路緣慢慢收進來，騎在路肩上不會突然被橫移 */
    const K=T.cb[q],ty=s=>T.side[q][T.sideI(s)],D=new Float32Array(N).fill(99);let u=99;for(let s=0;s<N;s++){u=ty(s+.01)?ty(s+.01)===3?-3:0:u+1;D[s]=u}u=99;for(let s=N-1;s>=0;s--){u=ty(s-.01)?ty(s-.01)===3?-3:0:u+1;D[s]=Math.min(D[s],u)}
    for(let s=0;s<N;s++){const c=Math.min(CURB,5.06+.11*D[s]);K[s]=c;L[s]=ty(s+.01)?4.86:Math.min(L[s],c-.2+(E[s]?0:.9*clamp(D[s]/8,0,1)))}
    for(const w of T.sites){if(w.d*sg<=0)continue;const f=FRONT[w.type],h=f[0](w),l=Math.max(4.95,Math.abs(w.d)-f[1]-.35);for(let s=Math.max(0,Math.floor(w.s-h));s<=Math.min(N-1,Math.ceil(w.s+h));s++)if(!T.side[q][T.sideI(s)]&&l<6.9){L[s]=l;E[s]=2}}
    for(const g of[1,-1])for(let s=g>0?1:N-2;s>0&&s<N-1;s+=g)if(!ty(s+.01)&&!E[s]&&!ty(s-g+.01))L[s]=Math.min(L[s],L[s-g]+.22)}} // 草地邊界不會突然跳一截
/* ---------- 帶狀網格 ---------- */
const _v=V();
/* 路面破損：固定位置。k 0 大坑、1 雙坑、2 龜裂、3 補丁；d 離路中心、r 半徑、b 顛簸強度 */
function planHoles(){const L=T.holes=[],r=rng(1361),lm=s=>noise(s*.0021+40,7.3);let s=70;while(s<T.len-40){const bad=lm(s);s+=12+r()*r()*125*(1.35-bad);const n=r()<.3?2+(r()*2|0):1;for(let i=0;i<n;i++){const S=s+i*(1.4+r()*2.6);if(S>T.len-30||T.br[clamp(Math.round(S/3),0,T.n-1)]>=0)continue;const q=r(),k=q<.31?0:q<.57?1:q<.84?2:3,z=k===3?.6+r()*.55:k===2?.9+r()*1.0:.46+r()*r()*.62,d=(r()<.5?1:-1)*(.75+z*.6+r()*(3.3-z*.8));L.push({s:S,d,k,r:z,l:k===3?z*(1+r()*1.6):z*(.9+r()*.5),f:r()*4|0,b:k===0?1:k===1?.75:k===2?.3:.2})}}L.sort((a,b)=>a.s-b.s)}
/* ---------- 標誌與反光鏡位置規劃 ----------
   全線一次排好，避開擋土牆、橋、房屋、電線桿、隔壁路段和其他標誌。
   矮牆：桿子立在牆頂；高牆：桿子立在牆前，牌面抬高 */
const PS=42,poleSide=s=>hash(Math.floor(s/840),77)>.5?1:-1;
function planSigns(){const L=T.signs=[],MR=T.mirrors=[],o={},n=T.n;
  const wall=(s,sg,l)=>{const q=sg>0?1:0;let h=0;for(let i=Math.max(0,Math.floor((s-l)/3)-1);i<=Math.min(n-1,Math.ceil((s+l)/3));i++)if(T.side[q][i]===1)h=Math.max(h,T.wallH[q][i]);return h};
  const face=(y,h)=>5.05+.16*h*clamp((y+.5)/(h+.5),0,1);
  /* hw 牌面半寬（垂直路的方向）、hh 半高、l 沿路佔用的半長、yc 平常的中心高度、out 平常離路中心 */
  const at=(s,sg,{hw,hh,l,yc,out,front})=>{if(s<8||s>T.len-8)return null;const i=Math.round(s/3);for(let k=-1;k<=1;k++){const j=clamp(i+k,0,n-1);if(T.br[j]>=0||T.side[sg>0?1:0][j]===3)return null}
    for(const q of L)if(q.sg===sg&&Math.abs(q.s-s)<q.l+l+.25)return null;
    const h=wall(s,sg,l);let d=out,y=yc,y0=0,dp=out;
    let arm=0,flush=0;const C=T.curb[sg>0?1:0],sd=T.side[sg>0?1:0][T.sideI(s)];
    if(h){if(front&&h>1.25){flush=1;y=clamp(1.8,.5,h-hh-.06);d=dp=face(y,h)}
      else if(h<=2.35||front){d=dp=5.05+.16*h+.21;y0=h-.35;y=Math.max(front?0:yc,h+(front?.12:.3)+hh)}
      else{y=Math.max(yc,2.12+hh);if(y+.1>h){d=dp=5.05+.16*h+.21;y0=h-.35;y=h+.3+hh}else{arm=1;dp=face(y,h)+.05;d=face(y-hh,h)-hw-.06}}}
    else{if(!sd&&C[T.sideI(s)]&&C[T.sideI(s-l)]&&C[T.sideI(s+l)]){d=dp=Math.max(out,CURB+.13+(yc-hh>1.95?0:hw));y0=-.55}let near=false;for(const q of T.sites)if(q.d*sg>0&&Math.abs(q.s-s)<q.r+l+.4){near=true;if(Math.abs(q.d)-4.3<4.75+hw*2)return null}if(near){d=dp=Math.min(out,4.78+hw);y=Math.max(yc,2.1+hh)}}
    if(d+hw>6.25&&poleSide(s)===sg&&Math.abs(s-Math.round(s/PS)*PS)<l+.5)return null;
    T.pos(s,(d+hw*.5)*sg,0,_v);for(const m of T.near(_v.x-9,_v.z-9,_v.x+9,_v.z+9))if(Math.abs(m-i)>9&&Math.hypot(T.x[m]-_v.x,T.z[m]-_v.z)<5.3+hw)return null;
    return{s,sg,d,y,y0,dp,l,h,arm,flush}};
  const put=(s,sg,off,z,e)=>{for(const k of off){const q=at(s+k,sg,z);if(q){L.push(Object.assign(q,e));return q}}return null};
  const J=[0,3,-3,6,-6,9,-9,12,-12,16,-16,20,-20];
  T.corners.forEach(c=>{if(c.R<22&&c.ang>62){const sg=c.left?1:-1,q=put(c.apex,sg,J.slice(0,7),{hw:.22,hh:.46,l:.95,yc:2.65,out:5.7},{k:'mirror'});if(q){T.at(q.s,o);T.pos(q.s,(q.d-.35)*sg,q.y,_v);MR.push({s:q.s,sg,x:_v.x,y:_v.y,z:_v.z,ry:o.h+sg*Math.PI/2})}}});
  T.corners.forEach((c,ci)=>{if(c.R>=40)return;for(const dir of[1,-1]){const s=dir>0?c.s0-48:c.s1+48;if(s<10)continue;const pv=T.corners[ci-dir];if(pv&&Math.abs((dir>0?pv.s1:pv.s0)-s)<8&&pv.R<40)continue;const left=dir>0?c.left:!c.left,nx=T.corners[ci+dir],ser=nx&&Math.abs(nx.apex-c.apex)<75&&nx.left!==c.left;
    put(s,dir,J.map(x=>x*-dir),{hw:.475,hh:.475,l:.12,yc:2.05,out:5.6},{k:'warn',m:'w'+(left?'L':'R')+(ser?'s':c.ang>100&&c.R<24?'h':'c')})}});
  for(let k=1;k*1000<T.len;k++)for(const sg of[1,-1])put(k*1000,sg,J.slice(0,7),{hw:.31,hh:.465,l:.12,yc:1.75,out:5.55},{k:'km',n:k});
  for(const l of T.landmarks)for(const dir of[1,-1]){const s=l[1]-dir*70,e={k:'brown',n:l[0],hs:l[1],w:1};if(!put(s,dir,wall(s,dir,1)?[]:J.concat([26,-26,32,-32]),{hw:1,hh:.39,l:.15,yc:2.4,out:6.1},e))put(s,dir,J.concat([26,-26,32,-32]),{hw:.64,hh:.25,l:.15,yc:2.35,out:5.75},{...e,w:.64})}
  T.corners.forEach(c=>{if(c.R>=34)return;const sg=c.left?1:-1;for(let s=c.s0+2;s<c.s1;s+=Math.max(5,c.R*.34))put(s,sg,[0,1.2,-1.2],{hw:.27,hh:.31,l:.3,yc:1.3,out:5.45,front:1},{k:'chev'})});
  // 桿子站在騎得到的地方就要有碰撞；電線桿也是
  for(const q of L){if(q.arm||q.flush||q.h||T.side[q.sg>0?1:0][T.sideI(q.s)])continue;for(const e of q.k==='brown'&&q.dp===q.d?[-.7*q.w,.7*q.w]:[0])T.addPost(q.s,(q.dp+e)*q.sg,.045,q.k==='mirror'?'反光鏡桿':'標誌桿')}
  for(let s=PS;s<T.len-5;s+=PS){const sg=poleSide(s);if(!T.side[sg>0?1:0][T.sideI(s)]&&T.br[T.sideI(s)]<0)T.addPost(s,6.5*sg,.14,'電線桿')}
  T.signXZ=L.map(q=>{T.pos(q.s,q.d*q.sg,0,_v);return[_v.x,_v.z]});T.signBin=new Map();L.forEach(q=>{const k=Math.floor(q.s/6)+(q.sg>0?.5:0);T.signBin.set(k,1)})}
/* 標誌前後幾公尺不種高草，免得擋住牌面 */
const signNear=(s,sg,w)=>{for(let k=Math.floor((s-w)/6);k<=Math.floor((s+w)/6);k++)if(T.signBin.has(k+(sg>0?.5:0)))return true;return false}
function ribbon(prof,s0,s1,o={}){const st=o.st||3,N=Math.max(1,Math.round((s1-s0)/st)),m=prof.length,P=[],UV=[],I=[];let vacc=o.v0!==undefined?o.v0:s0;
  for(let i=0;i<=N;i++){const s=lerp(s0,s1,i/N);const pf=o.f?o.f(s):prof;let acc=0;for(let j=0;j<m;j++){const q=pf[j];T.pos(s,q[0],q[1],_v);P.push(_v.x,_v.y,_v.z);if(j)acc+=Math.hypot(q[0]-pf[j-1][0],q[1]-pf[j-1][1]);if(o.uv)UV.push(...o.uv(q,j,s,i/N,acc));else UV.push(s/(o.us||4),acc/(o.vs||4))}
    if(i<N)for(let j=0;j<m-1;j++){const a=i*m+j,b=a+1,c=a+m,d=c+1;I.push(a,b,c,b,d,c)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(UV,2));if(o.color){const c=[];for(let i=0;i<P.length/3;i++)c.push(...o.color(i%m,Math.floor(i/m)));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3))}g.setIndex(I);g.computeVertexNormals();return g}
/* 斷面封口：prof 是 [d,y] 多邊形，兩面都看得到 */
function cap(B,prof,s,mat,col){const o=T.at(s,{}),P=[],Nn=[],U=[],I=[];for(const f of[1,-1])for(const q of prof){T.pos(s,q[0],q[1],_v);P.push(_v.x,_v.y,_v.z);Nn.push(Math.sin(o.h)*f,.2,Math.cos(o.h)*f);U.push(q[0]/6,q[1]/3.2)}const n=prof.length;for(let i=1;i<n-1;i++)I.push(0,i,i+1,n,n+i+1,n+i);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(Nn,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);B.add(g,mat,IDM,col)}
const IDM=new THREE.Matrix4();
/* ---------- 道路區塊 ---------- */
const CH=40;const chunks=new Map(),tiles=new Map();
const texCache=new Map();const cached=(k,f)=>{let t=texCache.get(k);if(!t)texCache.set(k,t=W.fog(new THREE.MeshLambertMaterial({map:f(),side:THREE.DoubleSide,alphaTest:.3}),{back:1}));return t};
function sideOf(s,sg){return T.side[sg>0?1:0][T.sideI(s)]}
function buildChunk(ci){
  const G=new THREE.Group(),a=ci*CH,b=Math.min(T.n-1,a+CH),s0=a*3,s1=b*3,B=new Batch(),o={},I=M4(0,0,0);
  const add=(g,m,cast,recv=true)=>{const q=new THREE.Mesh(g,m);q.castShadow=!!cast;q.receiveShadow=recv;q.userData.own=1;G.add(q);return q};
  let kmx=0;for(let i=a;i<=b;i++)kmx=Math.max(kmx,Math.abs(T.k[i]));const rs=kmx>1/70?1.2:3,fl=hash(ci,61)>.5,vo=hash(ci,62); // 每 120 公尺換一種鋪法，看不出貼圖重複
  add(ribbon([[-4.7,0],[-2.4,0],[0,.015],[2.4,0],[4.7,0]],s0,s1,{st:rs,uv:(q,j,s)=>{const u=(q[0]+4.7)/9.4;return[fl?1-u:u,s/18.8+vo]}}),mats.road);
  const gc=(j)=>W.photo?j<1?[.66,.7,.52]:[.86,.82,.7]:j<1?[.2,.25,.1]:[.3,.3,.22];
  add(ribbon([[-7.4,-1],[-5.7,-.22],[-4.7,0]],s0,s1,{st:rs,us:7,vs:7,color:j=>gc(j)}),mats.ground);
  add(ribbon([[4.7,0],[5.7,-.22],[7.4,-1]],s0,s1,{st:rs,us:7,vs:7,color:j=>gc(2-j)}),mats.ground);
  for(const sg of[-1,1]){const A=T.side[sg>0?1:0],H=T.wallH[sg>0?1:0];
    for(let i=a;i<b;){let j=i;while(j<b&&A[j]===A[i])j++;const t=A[i],q0=i*3,q1=j*3;
      if(t===1){const kind=hash(Math.floor(i/90),sg)>.5?1:0;const hh=s=>{const f=clamp(s/3,0,T.n-1.01),k=f|0;return lerp(H[k]||1.1,H[k+1]||1.1,f-k)};
        add(ribbon([[0,0],[0,0],[0,0]],q0,q1,{f:s=>{const h=hh(s),p=[[5.05,-.5],[5.05+h*.16,h],[5.05+h*.16+.42,h],[6.6+h*.16,h*.55]];return(sg>0?p:p.map(v=>[-v[0],v[1]]).reverse()).slice(sg>0?0:1,sg>0?3:4)},us:6,vs:3.2,st:rs}),mats['wall'+kind],true)}
      else if(t===2&&hash(Math.floor(i/60),sg+5)>.62){ // 水泥矮牆：頂面長青苔
        const R=p=>sg>0?p:p.map(v=>[-v[0],v[1]]).reverse(),mo=[.40,.43,.28],di=[.50,.47,.40],bo=[.60,.59,.55],cl=[di,bo,[.56,.56,.50],mo,mo,di];add(ribbon(R([[4.90,-.08],[4.97,.16],[5.05,.40],[5.08,.74],[5.24,.74],[5.34,-.35]]),q0,q1,{st:rs,us:3,vs:2.4,color:(j,n)=>{const c=cl[sg>0?j:5-j],q=.82+.3*noise(n*.9+a,j*3+sg);return[c[0]*q,c[1]*q,c[2]*q]}}),mats.conc,true)}
      else if(t===2){const p=[[4.98,.42],[4.92,.5],[4.99,.58],[4.92,.66],[4.98,.74]];add(ribbon(p.map(v=>[v[0]*sg,v[1]]),q0,q1,{st:rs}),mats.rail,true,false);
        for(let s=q0;s<q1;s+=3){T.pos(s,5.07*sg,.28,_v);B.add(BOX,mats.plain,M4(_v.x,_v.y,_v.z,T.at(s,o).h,.1,1.15,.1),'#8f9596');if(Math.round(s/3)%4===0){T.pos(s,4.9*sg,.62,_v);const h=T.at(s,o).h;for(const f of[-1,1])B.add(BOX,mats.plain,M4(_v.x+Math.sin(h)*.03*f,_v.y,_v.z+Math.cos(h)*.03*f,h,.09,.09,.02),f*sg>0?'#e8a21a':'#e9ebea')}}}
      else if(t===3){const R=p=>sg>0?p:p.map(v=>[-v[0],v[1]]).reverse(),cc=()=>[.62,.61,.57],red=()=>[.42,.05,.03];add(ribbon(R([[4.62,0],[4.62,.46],[4.62,.46],[4.97,.46],[4.97,.46],[4.97,-.9]]),q0,q1,{st:rs,us:3,vs:2.4,color:cc}),mats.conc,true);
        for(const y of[.66,.93])add(ribbon(R([[4.74,y],[4.74,y+.08],[4.84,y+.08],[4.84,y],[4.74,y]]),q0,q1,{st:rs,color:red}),mats.plain,false);
        for(let s=q0;s<=q1;s+=3){T.pos(s,4.79*sg,.55,_v);const h=T.at(s,o).h;B.add(BOX,mats.conc,M4(_v.x,_v.y,_v.z,h,.26,1.14,.26),'#c9c6bc');B.add(BOX,mats.conc,M4(_v.x,_v.y+.6,_v.z,h,.34,.07,.34),'#dedbd1')}}
      else if(t===0){const CB=T.curb[sg>0?1:0];for(let e=i;e<j;){let f=e;while(f<j&&CB[f]===CB[e])f++;if(CB[e]){const a0=e*3,a1=f*3,R=p=>sg>0?p:p.map(v=>[-v[0],v[1]]).reverse(),cl=[[.46,.44,.37],[.60,.59,.54],[.52,.53,.44],[.40,.43,.28],[.42,.41,.33]];
          const K=T.cb[sg>0?1:0],pf=s=>{const f=clamp(s,0,K.length-1.01),k=f|0,c=lerp(K[k],K[k+1],f-k),z=(CURB-c)*.36;return R([[c,-.7],[c+.03,-.12+z],[c+.06,-.02+z],[c+.26,-.02+z],[c+.34,-.9]])};
          add(ribbon(pf(a0),a0,a1,{f:pf,st:rs,us:3,vs:2.4,color:(k,m)=>{const c=cl[sg>0?k:4-k],q=.8+.34*noise(m*.8+a0,k*3+sg);return[c[0]*q,c[1]*q,c[2]*q]}}),mats.conc,true);
          for(const[s,on]of[[a0,CB[e-1]],[a1,CB[f]]])if(!on)cap(B,pf(s),s,mats.conc,'#8f8c80');
          for(let s=Math.ceil(a0/12)*12;s<a1;s+=12){T.at(s,o);if(Math.abs(o.k)<1/90)continue;T.pos(s,(T.cb[sg>0?1:0][T.edgeI(s)]+.16)*sg,.05+(CURB-T.cb[sg>0?1:0][T.edgeI(s)])*.36,_v);const h=o.h;B.add(BOX,mats.plain,M4(_v.x,_v.y,_v.z,h,.09,.16,.05),'#5b5e60');for(const g of[-1,1])B.add(BOX,mats.plain,M4(_v.x+Math.sin(h)*.03*g,_v.y+.02,_v.z+Math.cos(h)*.03*g,h,.075,.09,.01),g*sg>0?'#e8a21a':'#e9ebea')}}e=f}}
      // 牆和護欄的端點封口，不會看到空心或薄片
      if(t){const W0=T.wallH[sg>0?1:0],mr=p=>sg>0?p:p.map(v=>[-v[0],v[1]]).reverse();for(const[s,m,on]of[[q0,i,i>0&&A[i-1]===t],[q1,j,j<T.n&&A[j]===t]]){if(on||m<=0||m>=T.n-1)continue;const h=W0[Math.min(m,T.n-1)]||1.1;
        if(t===1){const kind=hash(Math.floor(i/90),sg)>.5?1:0;cap(B,mr([[5.05,-.6],[5.05+h*.16,h],[5.05+h*.16+.42,h],[6.6+h*.16,h*.55],[6.6+h*.16,-1.4]]),s,mats['wall'+kind])}
        else if(t===2&&hash(Math.floor(i/60),sg+5)>.62)cap(B,mr([[4.90,-.08],[4.97,.16],[5.05,.40],[5.08,.74],[5.24,.74],[5.34,-.35]]),s,mats.conc,'#98958a');
        else if(t===2){T.pos(s,5.0*sg,.42,_v);const h=T.at(s,o).h;B.add(CYL,mats.plain,M4(_v.x,_v.y,_v.z,h,.11,.86,.11),'#8f9596');B.add(CYL,mats.plain,M4(_v.x,_v.y+.17,_v.z,h,.114,.36,.114),'#e8b21a')}}}
      i=j}}
  // 路旁落石與露岩
  for(let s=s0+hash(ci,71)*9;s<s1;s+=7+hash(s|0,72)*20)for(const sg of[-1,1]){const t=sideOf(s,sg);if(t===3||t===2||hash(s|0,sg+73)>.34||siteNear(s,7*sg)||signNear(s,sg,2))continue;const n=1+(hash(s|0,74)*3|0);for(let e=0;e<n;e++){const r=hash(s|0,e*5+sg),z=.28+r*r*.95,w=t===1?T.wallH[sg>0?1:0][T.sideI(s)]:0,d=t===1?6.9+w*.16+r*1.2:7.0+z+r*2.2,S=s+e*1.3;T.pos(S,d*sg,0,_v);let bad=false;for(const m of T.near(_v.x-9,_v.z-9,_v.x+9,_v.z+9))if(Math.abs(m-T.sideI(S))>9&&Math.hypot(T.x[m]-_v.x,T.z[m]-_v.z)<6.5+z){bad=true;break}if(bad)continue;const y=T.ground(_v.x,_v.z);B.add(ROCK,mats.conc,M4(_v.x,y+z*.18,_v.z,r*9,z*1.2,z*.8,z,r-.5,e),['#8b8574','#a09a88','#77725f','#7f8468'][(r*97|0)%4])}}
  // 橋墩、橋名
  T.bridges.forEach((br,bi)=>{if(br[1]>=s0&&br[1]<s1){for(const[s,sg]of[[br[1]+1,1],[br[2]-1,-1],[br[1]+1,-1],[br[2]-1,1]]){T.at(s,o);T.pos(s,4.93*sg,.75,_v);B.add(BOX,mats.plain,M4(_v.x,_v.y,_v.z,o.h,.5,1.6,.5),'#8c8a82');const f=s<(br[1]+br[2])/2?Math.PI:0;const m=cached('b'+br[0],()=>Tex.bridge(br[0]));B.add(PLANE,m,M4(_v.x-Math.sin(o.h)*(f?.27:-.27),_v.y+.05,_v.z-Math.cos(o.h)*(f?.27:-.27),o.h+f,.36,1.2,1))}
      for(let s=br[1]+14;s<br[2]-9;s+=20){T.at(s,o);T.pos(s,0,-5.2,_v);B.add(BOX,mats.plain,M4(_v.x,_v.y,_v.z,o.h,6.4,9,1.1),'#8f8d85')}if(br[2]-br[1]>25)add(ribbon([[4.9,-.35],[4.2,-1.1],[-4.2,-1.1],[-4.9,-.35]],br[1],br[2],{color:()=>[.7,.7,.68]}),mats.conc)}});
  // 標誌、反光鏡、導引牌（位置在 planSigns 排好）
  for(const q of T.signs){if(q.s<s0||q.s>=s1)continue;const sg=q.sg;T.at(q.s,o);const c=Math.cos(o.h),sn=Math.sin(o.h),P=mats.plain,stand=(d,top,r=.035,col='#a5aaac')=>{T.pos(q.s,d*sg,0,_v);B.add(CYL,P,M4(_v.x,_v.y+(top+q.y0-.6)/2,_v.z,0,r,top-q.y0+.6,r),col)},wd=(q.dp-q.d);
    const face=(w,h,mat,g=PLANE)=>{T.pos(q.s,q.d*sg,q.y,_v);B.add(g,mat,M4(_v.x-sn*.055*sg,_v.y,_v.z-c*.055*sg,o.h+(sg>0?Math.PI:0),w,h,1));if(Math.abs(wd)>.05)for(const e of[-.3,.3]){T.pos(q.s,(q.dp+q.d)/2*sg,q.y+e*h,_v);B.add(BOX,P,M4(_v.x-sn*.03*sg,_v.y,_v.z-c*.03*sg,o.h,Math.abs(wd)+w*.5,.035,.03),'#8d9294')}};
    if(q.k==='warn'){q.arm||stand(q.dp,q.y+.4);face(.95,.95,mats[q.m])}
    else if(q.k==='km'){q.arm||stand(q.dp,q.y+.4);face(.62,.93,cached('km'+q.n,()=>Tex.km(q.n)))}
    else if(q.k==='brown'){if(Math.abs(wd)>.05)q.arm||stand(q.dp,q.y+.3,.04);else for(const e of[-.7,.7])stand(q.d+e*q.w,q.y+.34*q.w,.04);face(2*q.w,.78*q.w,cached('l'+q.n,()=>Tex.brown(q.n,q.n==='赤崁頂'?'海拔 '+Math.round(T.at(q.hs,{}).y)+' 公尺':'')))}
    else if(q.k==='chev'&&q.flush){for(const f of[0,1]){T.pos(q.s+(f?.225:-.225),(q.d-.19)*sg,0,_v);const ry=o.h+(f?0:Math.PI)+(f?-1:1)*sg*-.92;B.add((sg>0?-1:1)*(f?-1:1)<0?PLANEF:PLANE,mats.chev,M4(_v.x,_v.y+q.y,_v.z,ry,.54,.62,1));B.add(BOX,P,M4(_v.x-Math.sin(ry)*.02,_v.y+q.y,_v.z-Math.cos(ry)*.02,ry,.54,.62,.02),'#8d9294')}}
    else if(q.k==='chev'){const d=q.d;stand(d,q.y+.3);T.pos(q.s,d*sg,0,_v);for(const f of[0,1]){const ry=o.h+(f?0:Math.PI)+(f?-1:1)*sg*-.55;B.add((sg>0?-1:1)*(f?-1:1)<0?PLANEF:PLANE,mats.chev,M4(_v.x+c*.12*sg+Math.sin(ry)*.2,_v.y+q.y,_v.z-sn*.12*sg+Math.cos(ry)*.2,ry,.62,.62,1))}}
    else if(q.k==='mirror'){q.arm||stand(q.dp,q.y+.12,.05,'#e2701c');const ry0=o.h+sg*Math.PI/2;T.pos(q.s,(q.d-.05)*sg,q.y-.02,_v);B.add(BOX,P,M4(_v.x,_v.y,_v.z,o.h,.07,.07,1.1),'#e2701c');if(Math.abs(wd)>.05){T.pos(q.s,(q.dp+q.d)/2*sg,q.y-.02,_v);B.add(BOX,P,M4(_v.x,_v.y,_v.z,o.h,Math.abs(wd)+.1,.07,.07),'#e2701c')}
      for(const f of[-1,1]){const ry=ry0+f*.42;T.pos(q.s-f*sg*.47,(q.d-.16)*sg,q.y,_v);const D=(g,mat,z,r,t,col)=>B.add(g,mat,M4(_v.x+Math.sin(ry)*z,_v.y,_v.z+Math.cos(ry)*z,ry,r,r,t),col);D(DISH,P,-.03,.46,1,'#e2701c');D(DOME,mats.mirror,.0225,.405,.405)}}}
  // 路面坑洞與補丁
  for(const q of T.holes){if(q.s<s0||q.s>=s1)continue;const cu=(q.k&1)*.5,cv=q.k>1?0:.5,cr=d=>.007+.015*Math.max(0,1-Math.abs(d)/2.4);B.add(ribbon([[0,0],[0,0],[0,0]],q.s-q.l,q.s+q.l,{st:.8,f:()=>[-1,0,1].map(e=>[q.d+e*q.r,cr(q.d+e*q.r)]),uv:(p,j,S,t)=>{let u=j/2,v=t;if(q.f&1)u=1-u;if(q.f&2)v=1-v;return[cu+.004+u*.492,cv+.004+v*.492]}}),mats.hole,I)}
  if(W.photo&&mats.litter)for(const sg of[-1,1])for(let s=s0;s<s1;s+=12){const t=sideOf(s+6,sg),h=hash(s,sg*13),e=Math.min(s1,s+12),mr=p=>sg>0?p:p.map(v=>[-v[0],v[1]]).reverse();if(t===3)continue;
    if(h>(t===1?.12:.5)){const w=.95+h*.65,y=d=>d>4.7?-(d-4.7)*.22+.014:.012;B.add(ribbon([[0,0],[0,0],[0,0]],s,e,{st:rs,f:()=>mr([[5.2-w*1.05,y(5.2-w*1.05)],[4.72,y(4.72)],[5.2,y(5.2)]]),uv:(q,j,S)=>[clamp((Math.abs(q[0])-5.2+w*1.05)/(w*1.05),.02,.98),S/5.2+h]}),mats.litter,I)}
    if(t===1&&sideOf(s+1,sg)===1&&sideOf(e-1,sg)===1&&noise(s*.017+sg*30,4.2)>.46){const H=T.wallH[sg>0?1:0],hh=S=>{const f=clamp(S/3,0,T.n-1.01),k=f|0;return lerp(H[k]||1.1,H[k+1]||1.1,f-k)};B.add(ribbon([[0,0],[0,0],[0,0]],s,e,{st:rs,f:S=>{const h=hh(S),b=Math.max(.12,h-1.45),fx=y=>5.05+.16*h*clamp((y+.5)/(h+.5),0,1);return mr([[fx(b)-.05,b],[fx(h)-.05,h-.02],[fx(h)+.22,h+.05]])},uv:(q,j,S)=>{const k=sg>0?j:2-j,h=hh(S);return[S/4,k===2?.985:k===1?.87:Math.max(.01,.87-.87*Math.min(1,(h-.12)/1.45))]}}),mats.vine,I)}}
  // 開花的芒草
  if(W.photo&&mats.plume&&Q.grass>0){const L=[],r=rng(ci+4400),e=new THREE.Object3D();for(let s=s0;s<s1;s+=1.5/Math.max(.3,Q.grass))for(const sg of[-1,1]){const t=sideOf(s,sg),nz=noise(s*.012+sg*17,9.1);if(t===3||nz<.47||r()>(nz-.35)*2.1)continue;const h=t===1?T.wallH[sg>0?1:0][T.sideI(s)]:0,d=t===1?5.75+h*.16+r()*.9:(t===2?6.25:5.9)+r()*1.8;if(siteNear(s,d*sg)||signNear(s,sg,7))continue;T.pos(s,d*sg,t===1?h*(d>6.2+h*.16?.72:.95)-.1:-(d-4.7)*.40,_v);e.position.copy(_v);e.rotation.set((r()-.5)*.12,r()*6.28,(r()-.5)*.12);const z=.72+r()*.5;e.scale.set(z*(.9+r()*.3),z,z);e.updateMatrix();L.push(e.matrix.clone())}
    if(L.length){const im=new THREE.InstancedMesh(geos.plume,mats.plume,L.length);L.forEach((x,i)=>im.setMatrixAt(i,x));im.receiveShadow=true;im.computeBoundingSphere();G.add(im)}}
  // 路面「慢」字
  T.corners.forEach((c,ci)=>{if(c.R<40)for(const dir of[1,-1]){const s=dir>0?c.s0-48:c.s1+48;if(s<s0||s>=s1||s<10)continue;const pv=T.corners[ci-dir];if(pv&&Math.abs((dir>0?pv.s1:pv.s0)-s)<8&&pv.R<40)continue;
      if(hash(ci,dir)>.35)add(ribbon([[0,.02],[0,.02]],s-3,s+3,{f:()=>dir>0?[[1.1,.03],[2.9,.03]]:[[-2.9,.03],[-1.1,.03]],st:1,uv:(q,j,S,t)=>dir>0?[j,t]:[1-j,1-t]}),mats.slow)}});
  // 電線桿與電線
  const WR=[];const side=poleSide;let prev=null;
  for(let s=Math.ceil(s0/PS)*PS;s<s1+PS;s+=PS){if(s>T.len-5)break;const sg=side(s);T.at(s,o);const bri=T.br[o.i]>=0;T.pos(s,6.5*sg,0,_v);const p=_v.clone();if(!bri&&s<s1){B.add(CYL,mats.plain,M4(p.x,p.y+3.4,p.z,0,.13,9.2,.13),'#a3a099');B.add(BOX,mats.plain,M4(p.x,p.y+7.45,p.z,o.h,1.7,.1,.1),'#6f6d68');for(const e of[-.7,0,.7])B.add(CYL,mats.plain,M4(p.x-Math.cos(o.h)*e,p.y+7.56,p.z+Math.sin(o.h)*e,0,.05,.16,.05),'#d9d6cc');for(let y=0;y<4;y++)B.add(CYL,mats.plain,M4(p.x,p.y+.5+y*.36,p.z,0,.136,.18,.136),y%2?'#1c1d1f':'#e6b11e');if(hash(s,3)>.8)B.add(CYL,mats.plain,M4(p.x+.35,p.y+6.3,p.z,0,.27,.8,.27),'#8a9092');if(W.time.night&&(s<7400||hash(s,8)>.86||Math.abs(s-T.topS)<90)){const sp=new THREE.Sprite(mats.lampG);const lx=p.x+Math.cos(o.h)*1.9*sg,lz=p.z-Math.sin(o.h)*1.9*sg;sp.position.set(lx,p.y+6,lz);sp.scale.setScalar(2.4);G.add(sp);add(ribbon([[0,0],[0,0],[0,0]],s-11,s+11,{f:()=>sg>0?[[-3,.06],[1,.06],[5.4,.06]]:[[-5.4,.06],[-1,.06],[3,.06]],uv:(q,j,S,t)=>[j/2,t]}),mats.pool,false,false)}}
    if(prev&&prev.sg===sg)for(const e of[-.7,0,.7,1.1]){const hi=e===1.1?5.6:7.6,ex=e===1.1?0:e,A=prev.p.clone().add(V(-Math.cos(prev.h)*ex,hi,Math.sin(prev.h)*ex)),Z=p.clone().add(V(-Math.cos(o.h)*ex,hi,Math.sin(o.h)*ex)),f=t=>[A.x+(Z.x-A.x)*t,A.y+(Z.y-A.y)*t-3.4*t*(1-t),A.z+(Z.z-A.z)*t];for(let q=0;q<9;q++)WR.push(...f(q/9),...f((q+1)/9))}
    prev={p,sg,h:o.h}}
  if(WR.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(WR,3));const l=new THREE.LineSegments(g,mats.wire);l.userData.own=1;G.add(l)}
  // 彎道中線的反光路釘
  for(let s=Math.ceil(s0/4)*4;s<s1;s+=4){T.at(s,o);if(Math.abs(o.k)<1/70)continue;T.pos(s,0,.024,_v);B.add(BOX,mats.plain,M4(_v.x,_v.y,_v.z,o.h,.1,.03,.1),'#e0a020')}
  if(s0<7400)for(let s=Math.ceil(s0/54)*54+hash(ci,5)*20;s<s1;s+=54){const d=hash(s,9)>.5?2:-1.6;T.at(s,o);if(T.br[o.i]>=0)continue;T.pos(s,d,.012,_v);B.add(CYL,mats.plain,M4(_v.x,_v.y,_v.z,o.h,.4,.02,.4,-Math.atan(o.g)),'#47484a');B.add(CYL,mats.plain,M4(_v.x,_v.y+.004,_v.z,o.h,.33,.02,.33,-Math.atan(o.g)),'#6d6a66')}
  for(const q of T.sites)if(q.s>=s0&&q.s<s1)buildSite(B,q,G);
  // 芒草
  if(Q.grass>0){const L=[],r=rng(ci+900),m=new THREE.Matrix4(),e=new THREE.Object3D(),cc=[];for(let s=s0;s<s1;s+=.62/Q.grass){for(const sg of[-1,1]){if(r()>.72)continue;const t=sideOf(s,sg);if(t===3)continue;if(noise(s*.05,sg*9)<.28)continue;const d=t===1?5.6+T.wallH[sg>0?1:0][T.sideI(s)]*.16+r()*.5:5.15+r()*2.6;if(t===0&&d>5.75&&d<6.35&&T.curb[sg>0?1:0][T.sideI(s)])continue;if(T.sites.length&&siteNear(s,d*sg))continue;const y=t===1?T.wallH[sg>0?1:0][T.sideI(s)]-.15:-(d-4.7)*.36;T.pos(s,d*sg,y-.05,_v);e.position.copy(_v);e.rotation.set((r()-.5)*.2,r()*6.28,(r()-.5)*.2);const z=.55+r()*r()*1.25;e.scale.set(z*(.9+r()*.4),z,z);e.updateMatrix();L.push(e.matrix.clone());const g=r();cc.push(new THREE.Color().setRGB(.55+g*.45,.6+g*.3,.38+g*.3))}}
    if(L.length){const im=new THREE.InstancedMesh(geos.grass,mats.grass,L.length);L.forEach((x,i)=>{im.setMatrixAt(i,x);im.setColorAt(i,W.photo?cc[i].setRGB(1+cc[i].r*.25,1+cc[i].g*.12,1):cc[i])});im.receiveShadow=true;im.computeBoundingSphere();G.add(im)}}
  B.build(G);
  G.traverse(q=>{q.updateMatrix();q.matrixAutoUpdate=false});scene.add(G);return G}
const siteNear=(s,d)=>{for(const q of T.sites)if(Math.abs(q.s-s)<q.r+1&&q.d*d>0)return true;return false};
/* 反光鏡：凸面鏡片（球面一角，半張角 30 度）與橘色外框，半徑 1、面向 +z */
const DOME=(()=>{const A=Math.PI/6,R=1/Math.sin(A),g=new THREE.SphereGeometry(R,40,8,0,Math.PI*2,0,A);g.rotateX(Math.PI/2);g.translate(0,0,-R*Math.cos(A));return g})(); // 半徑 1 時鏡面凸起 .27
const DISH=(()=>{const g=new THREE.LatheGeometry([[0,-.05],[.9,-.05],[1,0],[1.06,.02],[1.06,.05],[.86,.05]].map(p=>new THREE.Vector2(p[0],p[1])),40);g.rotateX(Math.PI/2);return g})();
/* ---------- 建物 ---------- */
const HC=['#cfc8b8','#c9b8a0','#d0d2cd','#c49a86','#b4bab5'];
const SIGNS=[['檳榔','#1d7a3e','#ffe14a'],['早餐店','#e0a31c','#7a1410'],['機車行','#1f4f8f','#ffffff'],['五金行','#a8231d','#ffffff'],['自助餐','#c8501c','#fff2c8'],['理髮','#2a6f8a','#ffffff'],['雜貨店','#8a2f24','#ffe9b0'],['茶行','#2f5a34','#f2e6bd'],['檳榔攤','#c21f4a','#ffffff']];
const ROCK=(()=>{const g=new THREE.IcosahedronGeometry(1,2),p=g.attributes.position,v=V();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const n=.82+.32*noise(v.x*2.3+9,v.y*2.1+v.z*1.7);p.setXYZ(i,v.x*n,v.y*n,v.z*n)}g.computeVertexNormals();return g})();
const CONE12=new THREE.ConeGeometry(1,1,14);let sG;
/* 路邊停放的速克達（低面數，與車身同一套曲面工具） */
function parked(at,x,z,ry,col){if(!sG){const S=Bike.surf;sG={b:S([[-.05,.45,.1,.13,3],[-.3,.55,.16,.15,3],[-.7,.66,.13,.1,3],[-.92,.75,.05,.03,3]]).mesh(6,10),a:S([[.4,.32,.1,.04,3],[.46,.62,.17,.08,3,1,.7],[.38,.96,.12,.05,3]],{s:1}).mesh(6,10),s:S([[-.06,.7,.08,.03,3],[-.35,.76,.15,.05,3],[-.84,.84,.07,.03,3]]).mesh(6,8),f:S([[.4,.3,.13,.05,4],[-.4,.3,.12,.07,4]]).mesh(3,8),w:new THREE.TorusGeometry(.2,.055,6,14).rotateY(Math.PI/2),h:new THREE.CylinderGeometry(.13,.13,.05,10).rotateZ(Math.PI/2),g:Bike.pipe([[-.3,1.05,.3],[0,1.02,.38],[.3,1.05,.3]],.018,5,6)}}
  const c=Math.cos(ry),s=Math.sin(ry),P=mats.plain,put=(g,k,y=0,dz=0)=>at(x+dz*s,y+.35,z+dz*c,1,1,1,P,k,0,.1,g,ry);put(sG.b,col);put(sG.a,col);put(sG.s,'#1c1c1f');put(sG.f,'#26282b');put(sG.g,'#1c1c1f');for(const d of[.66,-.62]){put(sG.w,'#17181a',.255,d);put(sG.h,'#a9afb4',.255,d)}}
function buildSite(B,q,G){const y=q.y-.35,c=Math.cos(q.ry),s=Math.sin(q.ry); // 區域座標：+z 面向道路
  const at=(x,h,z,sx,sy,sz,mat,color,rx,rz,g=BOX,ry=0)=>B.add(g,mat,M4(q.x+x*c+z*s,y+h,q.z-x*s+z*c,q.ry+ry,sx,sy,sz,rx||0,rz||0),color);
  const P=mats.plain,TN=mats.tin;
  if(q.type==='house'){const h=q.fl*3.1,w=q.w,D=7,zf=D/2-1.4,SD=mats.side,wc=HC[q.v],rn=k=>hash(q.s|0,k+(q.d>0?50:0));
    at(0,-1.4,-1.4,w+.12,3.2,D+.12,P,'#8b887e');at(0,h/2,-1.4,w,h,D,SD,wc);at(0,h/2,zf+.03,w,h,1,mats.fac[q.v],null,0,0,PLANE);
    // 女兒牆（中空）與屋頂
    for(const x of[-1,1])at(x*(w/2-.07),h+.45,-1.4,.14,.9,D,SD,wc);for(const z of[zf-.07,zf-D+.07])at(0,h+.45,z,w,.9,.14,SD,wc);at(0,h+.02,-1.4,w-.2,.05,D-.2,P,'#7f8279');at(0,h+.92,zf-.05,w+.12,.07,.26,P,'#d8d4c8');
    // 陽台：樓板、欄杆、立柱
    if(rn(1)>.35)for(let f=1;f<q.fl;f++){const y=f*3.1,bw=w*.92;at(0,y+.05,zf+.5,bw,.14,1,P,'#cfcabd');if(rn(2)>.5){at(0,y+.5,zf+.96,bw,.78,.08,SD,wc);at(0,y+.92,zf+.96,bw+.06,.07,.14,P,'#e2dfd5')}else{for(let i=0;i<=8;i++)at(-bw/2+bw*i/8,y+.52,zf+.96,.035,.86,.035,P,'#d9dcda');at(0,y+.97,zf+.96,bw,.05,.06,P,'#d9dcda')}if(rn(f+5)>.5)for(let i=0;i<3;i++)at(-bw*.3+i*.34,y+1.55,zf+.6,.26,.5,.04,P,['#d8584a','#e9e4d2','#5a83b0','#e0b64a'][(q.v+i+f)%4])}
    // 屋頂加蓋鐵皮屋、不鏽鋼水塔
    if(q.v%2){at(0,h+1.25,-2.5,w*.9,2.3,D*.6,TN,'#c3c8c4');at(0,h+2.55,-2.3,w,.1,D*.78,TN,['#4f7f78','#8f4b3a','#5b738c'][q.fl%3],.07)}
    {const tx=q.v%2?w*.3:w*.22,ty=h+(q.v%2?2.6:.05),tz=-3.1;for(const a of[-1,1])for(const b of[-1,1])at(tx+a*.36,ty+.35,tz+b*.36,.05,.7,.05,P,'#7d8280');at(tx,ty+1.35,tz,.55,1.3,.55,mats.rail,null,0,0,CYL);at(tx,ty+2.08,tz,.57,.22,.57,mats.rail,null,0,0,CONE12)}
    // 一樓雨遮、冷氣、盆栽
    at(0,2.95,zf+.85,w*.96,.07,1.8,TN,['#5c8d84','#a34d3b','#4f6f93'][q.v%3],.13);for(const x of[-1,1])at(x*w*.45,1.4,zf+1.6,.05,2.9,.05,P,'#8e9491');for(let i=0;i<3;i++){const x=w*(.1+.15*i),gz=zf+.35;at(x,.22,gz,.15,.4,.15,P,'#9a5334',0,0,CYL);at(x,.72,gz,.27,.75,.27,P,['#3f6b2a','#5b8434','#4a7a3a'][i],0,0,CONE)}
    if(rn(3)>.5){const S=SIGNS[Math.floor(rn(4)*SIGNS.length)],m=cached('sg'+S[0],()=>Tex.sign(...S)),sx=rn(6)>.5?1:-1,H=Math.min(2.8,h-3.2);if(H>1.5){at(sx*(w/2-.1),3.4+H/2,zf+.62,.12,H+.08,H*.36,P,'#dcdcd6');for(const f of[-1,1])at(sx*(w/2-.1)+f*.066,3.4+H/2,zf+.62,H*.34,H,1,m,null,0,0,PLANE,f*Math.PI/2)}}}
  else if(q.type==='tin'){const w=q.w+1.6,h=3.1,cl=['#7f9a92','#a5644e','#73869a','#a8a79d'][q.v%4];at(0,-.9,-1,w+.1,1.9,5.6,P,'#8b887e');at(0,h/2-.1,-1,w,h,5.5,TN,'#c9ccc8');for(const x of[-1,1]){at(x*w*.255,h+.35,-1,w*.54,.09,6.6,TN,cl,0,x>0?-.2:.2);at(x*w*.51,h-.12,-1,.1,.12,6.6,P,'#6c716f')}at(0,h+.78,-1,.3,.08,6.6,P,'#6c716f');
    at(-w*.2,1.15,1.78,w*.44,2.36,.05,P,'#3f4443');at(-w*.2,1.13,1.81,w*.41,2.24,.05,TN,'#8f9a97');at(w*.26,1.5,1.78,w*.28,1.1,.05,P,'#d7d9d5');at(w*.26,1.5,1.81,w*.24,.96,.04,P,'#26323a');at(w*.26,1.5,1.83,.04,.96,.04,P,'#d7d9d5');at(-w*.2,2.75,2.3,w*.5,.06,1.3,TN,cl,.14);
    if(q.v%2){at(w*.32,.45,2.3,.3,.9,.3,P,'#2f5f8f',0,0,CYL);at(w*.42,.4,2.55,.3,.8,.3,P,'#8f3a2c',0,0,CYL)}else for(let i=0;i<4;i++)at(w*.28+i%2*.55,.2+(i>>1)*.38,2.4,.5,.36,.4,P,['#b98a4a','#a67a3e','#c79a58','#9b7038'][i]);if(q.v===3)parked(at,-w*.36,2.9,.5,'#c9cdd0')}
  else if(q.type==='shop'){const w=9,cv=q.name==='便利商店';at(0,1.7-1,-2,w,5.4,6,mats.conc,'#efece2');at(0,1.4,1.03,w*.9,2.5,.06,P,W.time.night?'#fff3cf':'#3a5560');at(0,3.55,1.15,w,.95,.35,P,cv?'#1c8a5a':'#8a2f24');const m=cached('s'+q.name,()=>Tex.banner(q.name,cv?'24H ・ 出發前先補水':'太平・長龍路',cv?'#127a4d':'#8a2f24'));at(0,3.55,1.35,5,.93,1,m,null,0,0,PLANE);at(0,4.55,-2,w+.1,.3,6.1,P,'#c9c6bc');at(0,.12,1.06,w*.9,.18,.08,P,'#8c8f8e');for(let i=0;i<=5;i++)at(-w*.45+w*.18*i,1.4,1.08,.06,2.5,.05,P,'#d8dad7');at(0,2.35,1.08,w*.9,.06,.05,P,'#d8dad7');for(const x of[1.6,2.4,3.2])at(x,.75,1.12,.6,1.2,.05,P,['#d8a73c','#c9402c','#3f77a8'][Math.round(x)%3]);['#e9ebec','#23262a','#b5261e'].forEach((c,i)=>parked(at,-3.6+i*.95,2.9,.25,c));at(3.9,.5,2,.3,1,.3,P,'#3f7d57',0,0,CYL)}
  else if(q.type==='shrine'){at(0,-.7,.3,4.6,2.2,4.6,mats.conc,'#b5ad9d');at(0,.45,.3,4.4,.14,4.4,P,'#c9c1b0');for(let i=0;i<2;i++)at(0,.3-i*.2,2.7+i*.3,1.8,.2,.34,P,'#bdb5a4');
    at(0,1.75,-.6,3,2.5,2.2,P,'#b2402e');for(const x of[-1,1]){at(x*1.02,1.6,.52,.72,1.5,.05,P,'#7c2418');at(x*1.02,1.65,.55,.5,.9,.05,P,'#d8a73c')}at(0,1.55,.52,1.25,1.95,.06,P,'#2c0f0c');at(0,1.0,.62,1.0,.75,.3,P,'#8a2a1c');at(0,1.5,.6,.34,.5,.2,P,'#f0c24c');at(0,1.86,.6,.2,.2,.16,P,'#e9c9a0');for(const x of[-.34,.34])at(x,1.5,.66,.05,.26,.05,P,'#e23b28',0,0,CYL);
    for(const x of[-1.75,1.75]){at(x,1.85,1.7,.13,2.7,.13,P,'#c9402c',0,0,CYL);at(x,.6,1.7,.2,.2,.2,P,'#d9d2c2',0,0,CYL)}at(0,3.05,1.7,4.1,.24,.16,P,'#2f6b4c');at(0,2.86,1.7,4.1,.1,.12,P,'#d8a73c');
    for(const z of[1,-1])at(0,3.62,.25+z*1.05,4.7,.13,2.35,TN,'#d2712a',z*.42);at(0,4.12,.25,4.9,.2,.24,P,'#3f7d57');for(const x of[-1,1]){at(x*2.3,4.3,.25,.95,.16,.22,P,'#3f7d57',0,x*.5);at(x*2.72,4.58,.25,.4,.1,.16,P,'#d8a73c',0,x*.8);at(x*.55,4.42,.25,.5,.3,.12,P,x>0?'#2a6fa8':'#c9402c',0,-x*.4)}at(0,4.4,.25,.3,.34,.3,P,'#e0b04a',0,0,CYL);
    at(0,.85,2.05,.32,.4,.32,P,'#8a7a55',0,0,CYL);at(0,1.08,2.05,.4,.08,.4,P,'#a8935e',0,0,CYL);const m=cached('t'+q.name,()=>Tex.banner(q.name,'合境平安','#7d1d15'));at(0,2.62,1.8,2.5,.47,1,m,null,0,0,PLANE);for(const x of[-1.2,1.2]){at(x,2.55,1.95,.17,.34,.17,P,'#e23b28',0,0,CYL);at(x,2.76,1.95,.09,.06,.09,P,'#e0b04a',0,0,CYL);at(x,2.32,1.95,.05,.12,.05,P,'#e0b04a',0,0,CYL)}}
  else if(q.type==='bat'){ // 蝙蝠洞：岩壁洞口 + 蝙蝠意象
    const r=rng(4);for(let i=0;i<46;i++){const o2=i>25,a=(o2?r():i/25)*3.14,R=(o2?5+r()*1.4:4.1)+r()*.5,z=o2?-2.4-r()*2.4:-.7-r();at(Math.cos(a)*R,Math.sin(a)*R*.95-.2,z,1.1+r()*.6,.9+r()*.6,1.2+r(),mats.conc,['#b0a994','#c9c1ab','#9b947f','#8f9a70'][i%4],r()*3,r()*3,ROCK,r()*3)}at(0,2,-3.6,7,6,2.2,mats.conc,'#948d78',0,0,ROCK);
    for(let i=0;i<9;i++)at((r()-.5)*4.6,4.2+r()*.8,.1-r()*.5,.08,.5+r()*.9,.08,P,'#5d7a34');at(0,1.5,-1,5.4,4.2,.1,P,'#0b0b0c');
    at(5.6,1.6,1,.16,3.6,.16,P,'#555',0,0,CYL);for(const e of[-1,1]){at(5.6+e*.62,3.55,1,1.15,.34,.1,P,'#2a2730',0,e*.42);at(5.6+e*1.45,3.6,1,.8,.24,.1,P,'#2a2730',0,-e*.4)}at(5.6,3.45,1,.4,.7,.3,P,'#2a2730');const m=cached('batsign',()=>Tex.brown('蝙蝠洞','長龍路三段'));at(-5,1.7,1.5,2.4,.94,1,m,null,0,0,PLANE);for(const x of[-5.9,-4.1])at(x,.9,1.45,.08,2.4,.08,P,'#5a4632')}
  else if(q.type==='pavilion'){at(0,-2.6,0,9.6,5.6,8.6,mats.conc,'#aaa598');at(0,.28,0,10,.36,9,mats.conc,'#d2cec2');for(let i=0;i<3;i++)at(0,.06-i*.16,4.7+i*.34,3,.2,.4,P,'#bdb8ab');
    // 石欄杆
    for(const[ax,az,n,dx,dz]of[[-4.8,-4.2,8,0,1.2],[4.8,-4.2,8,0,1.2],[-4.8,-4.2,9,1.2,0]])for(let i=0;i<n;i++){at(ax+dx*i,.8,az+dz*i,.16,.8,.16,P,'#cfcabd');if(i<n-1)for(const y of[.72,1.08])at(ax+dx*(i+.5),y,az+dz*(i+.5),dx?1.2:.08,.09,dz?1.2:.08,P,'#b9b4a6')}
    for(let i=0;i<6;i++){const a=i/6*6.283,x=Math.cos(a)*2.9,z=Math.sin(a)*2.9;at(x,2.05,z,.15,3.2,.15,P,'#9a3324',0,0,CYL);at(x,.55,z,.24,.22,.24,P,'#c9c4b6',0,0,CYL);at(x*.93,3.5,z*.93,.5,.12,.12,P,'#2f6b4c',0,0,BOX,-a)}
    for(let i=0;i<6;i++){const a=i/6*6.283+.52;at(Math.cos(a)*2.52,3.42,Math.sin(a)*2.52,2.95,.26,.14,P,'#7d2a1e',0,0,BOX,-a+Math.PI/2);if(i!==1)at(Math.cos(a)*2.5,.92,Math.sin(a)*2.5,1.9,.1,.45,P,'#7d5a3b',0,0,BOX,-a+Math.PI/2);}
    B.add(CONE,mats.tin,M4(q.x,y+4.35,q.z,q.ry,4.1,1.7,4.1),'#c8602e');B.add(CONE,mats.tin,M4(q.x,y+5.0,q.z,q.ry,1.9,1.1,1.9),'#d2692f');B.add(CONE,P,M4(q.x,y+5.85,q.z,q.ry,.22,.9,.22),'#e0b04a');at(0,5.6,0,.26,.26,.26,P,'#e0b04a',0,0,CYL);
    at(0,.8,0,.62,.08,.62,P,'#a9a496',0,0,CYL);at(0,.6,0,.18,.4,.18,P,'#8f8a7d',0,0,CYL);for(let i=0;i<4;i++){const a=i*1.57+.4;at(Math.cos(a)*1.05,.62,Math.sin(a)*1.05,.2,.38,.2,P,'#a39e90',0,0,CYL)}
    // 車友停的車
    at(-3.6,-1.1,6.0,6.6,3,2.6,mats.conc,'#b9b5a8');['#e9ebec','#23262a','#1f5fa8','#c42a22'].forEach((c,i)=>parked(at,-6+i*1.45,6,.25,c))}
  else if(q.type==='stall'){at(0,.45,0,3.2,1,1.1,P,'#b98a52');for(let i=0;i<7;i++)at(-1.5+i*.5,.45,.56,.04,.96,.02,P,'#8a6236');at(0,.98,.05,3.36,.07,1.3,P,'#d8d5cb');at(0,.5,-1.9,1.5,1,.7,P,'#c9ccd0');at(1.05,1.15,-.2,.7,.28,.5,P,'#2d2f31');for(let i=0;i<5;i++)at(.82+i*.115,1.32,-.2,.035,.035,.4,P,'#9c4a26');for(const x of[-2.7,2.8])for(const z of[1.9,2.5]){at(x,.42,z,.2,.06,.2,P,'#c9402c',0,0,CYL);at(x,.2,z,.03,.42,.03,P,'#777',0,0,CYL)}at(0,2.75,.1,4.2,.1,3,TN,q.n?'#3f77a8':'#c7372a',.1);for(const x of[-1.9,1.9])for(const z of[-1.2,1.4])at(x,1.2,z,.05,3,.05,P,'#999',0,0,CYL);const m=cached('st'+q.n,()=>Tex.banner(q.n?'愛玉冰・仙草茶':'香腸・茶葉蛋','赤崁頂',q.n?'#245e8a':'#a62a1c'));at(0,2.35,1.62,3.4,.62,1,m,null,0,0,PLANE);for(const x of[-1,-.3,.5,1.1])at(x,1.2,.2,.22,.3,.22,P,['#e0a030','#5a8f3c','#d64b2a'][Math.abs(x*10|0)%3],0,0,CYL)}
}
const CONE=new THREE.ConeGeometry(1,1,6);
/* ---------- 地形圖磚 ---------- */
const TS=160,TN=32;
function buildTile(tx,tz){const G=new THREE.Group(),x0=tx*TS,z0=tz*TS,c=T.near(x0-45,z0-45,x0+TS+45,z0+TS+45),n=TN+1,P=new Float32Array(n*n*3),CO=new Float32Array(n*n*3),UV=new Float32Array(n*n*2),I=new Uint16Array(TN*TN*6),RD=new Float32Array(n*n);
  for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k++){const x=x0+i*5,z=z0+j*5,y=T.ground(x,z,c),d=T.rd;RD[k]=d;P[k*3]=x;P[k*3+1]=y;P[k*3+2]=z;forestTint(x,z,y,C1);const e=sstep(24,6,d);C2.setRGB(.30,.31,.17);if(W.photo){const n1=noise(x*.013,z*.013),n2=noise(x*.05+7,z*.05);C1.setRGB(.50+.30*n1+.12*n2,.72+.26*n1+.10*n2,.38+.20*n1);C2.setRGB(.98,.92,.80);C1.lerp(C2,e*.6)}else C1.lerp(C2,e*.75);const f=W.photo?1:1.15;CO[k*3]=C1.r*f;CO[k*3+1]=C1.g*f;CO[k*3+2]=C1.b*f;UV[k*2]=x/7;UV[k*2+1]=z/7}
  for(let j=0,k=0;j<TN;j++)for(let i=0;i<TN;i++){const a=j*n+i;I[k++]=a;I[k++]=a+n;I[k++]=a+1;I[k++]=a+1;I[k++]=a+n;I[k++]=a+n+1}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('color',new THREE.BufferAttribute(CO,3));g.setAttribute('uv',new THREE.BufferAttribute(UV,2));g.setIndex(new THREE.BufferAttribute(I,1));g.computeVertexNormals();
  const N=g.attributes.normal;for(let k=0;k<n*n;k++){const s=sstep(.82,.6,N.getY(k));if(s>0){const a=W.photo?[.86,.74,.56]:[.27,.23,.15];for(let q=0;q<3;q++)CO[k*3+q]=lerp(CO[k*3+q],a[q],s*.6)}}
  const m=new THREE.Mesh(g,mats.ground);m.receiveShadow=true;m.userData.own=1;G.add(m);
  // 植被
  const LQ=[0,1,2,3].map(()=>({broad:[],bamboo:[],palm:[],fern:[],banana:[],bush:[],broad2:[],bush2:[]})),r=rng(tx*733+tz*9176+5),st=6.4/Math.sqrt(Q.dens*(W.photo?.78:1)),e=new THREE.Object3D(),si=T.sites.filter(q=>q.x>x0-9&&q.x<x0+TS+9&&q.z>z0-9&&q.z<z0+TS+9),sx=T.signXZ.filter(q=>q[0]>x0-9&&q[0]<x0+TS+9&&q[1]>z0-9&&q[1]<z0+TS+9);
  const yAt=(x,z)=>{const u=(x-x0)/5,v=(z-z0)/5,i=Math.min(TN-1,u|0),j=Math.min(TN-1,v|0),a=u-i,b=v-j,q=j*n+i;T.rd=RD[q]*(1-a)*(1-b)+RD[q+1]*a*(1-b)+RD[q+n]*(1-a)*b+RD[q+n+1]*a*b;return(P[q*3+1]*(1-a)+P[q*3+4]*a)*(1-b)+(P[(q+n)*3+1]*(1-a)+P[(q+n)*3+4]*a)*b};
  for(let z=z0+st/2;z<z0+TS;z+=st)for(let x=x0+st/2;x<x0+TS;x+=st){let X=x+(r()-.5)*st*.95,Z=z+(r()-.5)*st*.95;const q=r(),h=r(),y0=yAt(clamp(X,x0,x0+TS-.01),clamp(Z,z0,z0+TS-.01)),d=T.rd;
    if(d<8.6)continue;let bad=false;if(d<14)for(const w of sx)if(Math.hypot(w[0]-X,w[1]-Z)<5.6){bad=true;break}if(bad)continue;for(const w of si)if(Math.hypot(w.x-X,w.z-Z)<w.r+3.2){bad=true;break}if(bad)continue;
    const nb=noise(X*.011+50,Z*.011),np=noise(X*.009-20,Z*.009+80),ng=noise(X*.02+7,Z*.02-7);if(ng<.17&&d>14)continue;
    let k='broad',sc=.72+h*.75;
    if(np>.66&&y0<520){k='palm';X=x+(r()-.5)*1.4;Z=z+(r()-.5)*1.4;sc=.8+h*.45}else if(nb>.6)k='bamboo',sc=.8+h*.5;else if(q<.07)k='banana',sc=.8+h*.6;else if(q<.14)k='fern',sc=.7+h*.6;else if(q<.2)k='bamboo',sc=.7+h*.5;
    if(d<11.5&&(k==='broad'||k==='bamboo'))sc*=.8;
    e.position.set(X,y0-.15,Z);e.rotation.set((r()-.5)*.1,r()*6.283,(r()-.5)*.1);e.scale.set(sc*(.9+r()*.25),sc,sc*(.9+r()*.25));e.updateMatrix();const t=r(),v=.72+r()*.42;if(k==='broad'&&t<.45)k='broad2';
    const cc=W.photo?[v*(.86+t*.24),v*(1.06-t*.04),v*(.92+.1*q)]:k==='broad'||k==='broad2'?(t>.86?[.95*v,.88*v,.5*v]:t>.5?[.62*v,.78*v,.5*v]:[.78*v,.92*v,.55*v]):k==='bamboo'?[.70*v,.80*v,.42*v]:[.85*v,.95*v,.68*v];LQ[(X>=x0+TS/2?1:0)+(Z>=z0+TS/2?2:0)][k].push([e.matrix.clone(),cc])}
  // 遠處整塊一次畫完；近處分四格，看不到的方向可以省略
  // 灌木：只種在路旁山坡，打破光禿的草皮
  for(let i=0,n=(Q.grass>0?W.photo?7000:330:0)*Q.dens;i<n;i++){const X=x0+r()*TS,Z=z0+r()*TS,y0=yAt(Math.min(X,x0+TS-.01),Math.min(Z,z0+TS-.01)),d=T.rd,q=r(),h=r(),v=.62+r()*.5;if(d<6.6||d>(W.photo?38:52)||noise(X*.06,Z*.06)<(W.photo?.17:.3)||q>1.15-d/(W.photo?40:60))continue;let bad=false;if(d<9.5)for(const w of sx)if(Math.hypot(w[0]-X,w[1]-Z)<2.6){bad=true;break}if(bad)continue;for(const w of si)if(Math.hypot(w.x-X,w.z-Z)<w.r+.8){bad=true;break}if(bad)continue;
    e.position.set(X,y0-.1,Z);e.rotation.set((r()-.5)*.3,r()*6.283,(r()-.5)*.3);const s=W.photo?.85+h*h*1.35:.7+h*h*1.3;e.scale.set(s*(.9+r()*.5),s,s*(.9+r()*.5));e.updateMatrix();LQ[(X>=x0+TS/2?1:0)+(Z>=z0+TS/2?2:0)][h>.55?'bush2':'bush'].push([e.matrix.clone(),W.photo?[v*1.12,v*1.16,v*1.0]:q>.6?[.95*v,.9*v,.5*v]:[.62*v,.8*v,.46*v]])}
  const cc=new THREE.Color();m.renderOrder=.5;
  const put=(L,geo)=>{const ms=[];for(const k in L){const a=L[k];if(!a.length)continue;const im=new THREE.InstancedMesh(geo[k],mats[k==='fern'?'palm':k==='bush2'?'bush':k],a.length);a.forEach((q,i)=>{im.setMatrixAt(i,q[0]);im.setColorAt(i,cc.setRGB(...q[1]))});im.receiveShadow=true;im.computeBoundingSphere();im.userData.k=k;im.visible=false;G.add(im);ms.push(im)}return ms};
  const all={};for(const k in LQ[0])if(k!=='bush'&&k!=='bush2')all[k]=[].concat(...LQ.map(q=>q[k]));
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
    for(const q of g.userData.q){if(far){for(const m of q.ms)m.visible=false;continue}const e=Math.hypot(Math.max(q.x-lx,0,lx-q.x-TS/2),Math.max(q.z-lz,0,lz-q.z-TS/2)),lo=e>l1?2:e>l0?1:0,cs=e<SH&&!W.lite;for(const m of q.ms){m.visible=true;m.renderOrder=1+e/999;m.castShadow=cs&&m.userData.k!=='bush'&&m.userData.k!=='bush2';if(q.lo!==lo)m.geometry=(lo===2?geos.far:lo?geos.low:geos)[m.userData.k]}q.lo=lo}}
  for(const[i,g]of chunks){const m=Math.min(T.n-1,i*CH+20);if(Math.hypot(T.x[m]-px,T.z[m]-pz)-60>R+90){dispose(g);chunks.delete(i)}}
  let miss=R;for(let i=n;i<want.length;i++)if(want[i][1]!=='c')miss=Math.min(miss,want[i][0]);U.uC.value.set(px,0,pz);U.uNear.value=Math.max(0,miss-15);
  return want.length-n};
W.update=function(cam,focus,dt){U.uTime.value+=dt;
  const s=W.sun;const tx=2*SH/(Q.shadow||1024);const f=focus.clone();f.x=Math.round(f.x/tx/8)*tx*8;f.z=Math.round(f.z/tx/8)*tx*8;f.y=Math.round(f.y/2)*2;s.target.position.copy(f);s.position.copy(f).addScaledVector(W.sunDir,200);s.target.updateMatrixWorld()};
W.stats=()=>({chunks:chunks.size,tiles:tiles.size});W.dbg={chunk:i=>buildChunk(i),tile:(a,b)=>buildTile(a,b),dispose:g=>dispose(g),CH,TS}; // 開發檢查用
/* 起終點拱門 */
W.gate=function(s,dir,t,sub,bg){const G=new THREE.Group(),B=new Batch(),o=T.at(s,{});G.userData.posts=[];for(const d of[-5.4,5.4]){if(!T.side[d>0?1:0][T.sideI(s)])G.userData.posts.push(T.addPost(s,d,.2,'拱門柱'));T.pos(s,d,2.3,_v);B.add(BOX,mats.plain,M4(_v.x,_v.y,_v.z,o.h,.34,7,.34),'#d9d6cc')}T.pos(s,0,5.5,_v);B.add(BOX,mats.plain,M4(_v.x,_v.y,_v.z,o.h,11.4,1.7,.3),'#eceae2');const m=W.fog(new THREE.MeshLambertMaterial({map:Tex.banner(t,sub,bg)}));m.emissiveMap=m.map;m.emissive.set(W.time.night?'#999':'#6a6a6a');for(const f of[0,1])B.add(PLANE,m,M4(_v.x+Math.sin(o.h)*(f?.17:-.17),_v.y,_v.z+Math.cos(o.h)*(f?.17:-.17),o.h+(f?0:Math.PI),11,1.55,1));B.build(G);scene.add(G);return G};
})();
