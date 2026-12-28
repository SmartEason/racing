/* 對向/同向車流 */
(function(){
const X=window.Traffic={list:[],on:true};const T=Track,{clamp,lerp}=T;let scene,_v=new THREE.Vector3();
const KIND={truck:{L:4.7,W:1.75,v:11.5},car:{L:4.3,W:1.78,v:13},suv:{L:4.6,W:1.86,v:12.5},moped:{L:1.8,W:.7,v:10.5},cyclist:{L:1.7,W:.5,v:5}};
const POOL=['truck','truck','car','car','car','suv','moped','moped','cyclist','cyclist','cyclist'];
/* 車輛模型：同車種同顏色只建一次，之後共用 */
const memo=new Map();
function model(k,r){const n={truck:4,car:6,suv:6,moped:5,cyclist:5}[k],v=Math.min(n-1,r*n|0),key=k+v+(World.photo?'p':'');let m=memo.get(key);if(!m)memo.set(key,m=make(k,v));const g=new THREE.Group();for(const q of m){const w=new THREE.Mesh(q.geometry,q.material);w.castShadow=true;w.receiveShadow=true;g.add(w)}const q=KIND[k];g.add(World.contact(q.L*(q.W<1?1.05:1.1),q.W<1?.62:q.W*1.22,q.W<1?1:0));if(World.time.night)glow(k,g);return g}
function make(k,vr){const g=new THREE.Group(),B=new World.Batch(),M=World.M4,P=World.mats.plain,C=World.mats.car,S=Bike.surf,I=M(0,0,0),cy=World.CYL,b=World.BOX;
  const bx=(x,y,z,sx,sy,sz,c,rx=0,m=P)=>B.add(b,m,M(x,y,z,0,sx,sy,sz,rx),c),put=(geo,c,m=C,m4=I)=>B.add(geo,m,m4,c),both=(s,c,u0,u1,a0,a1,off=.012,m=C)=>{put(s.patch(u0,u1,a0,a1,off,4,4),c,m);const f=q=>Array.isArray(q)?q.map(x=>180-x):180-q;put(s.patch(u0,u1,f(a1),f(a0),off,4,4),c,m)};
  const wh=(x,z,q,w)=>{B.add(WC,P,M(x,q,z,0,q,w,q,0,Math.PI/2),'#1a1b1d');const s=Math.sign(x);B.add(cy,C,M(x+s*w*.32,q,z,0,q*.66,w*.42,q*.66,0,Math.PI/2),'#b4b9be');B.add(cy,C,M(x+s*w*.5,q,z,0,q*.18,w*.14,q*.18,0,Math.PI/2),'#6c7176');for(let i=0;i<5;i++){const a=i*1.257;B.add(b,P,M(x+s*w*.535,q+Math.cos(a)*q*.4,z+Math.sin(a)*q*.4,0,.012,q*.2,q*.2,a),'#2a2c2e')}};
  const lg=(A,Z,r0,r1,c)=>{const h=new THREE.Group(),m=Bike.limb(new THREE.Vector3(...A),new THREE.Vector3(...Z),r0,r1,P,h,7);m.updateMatrix();B.add(m.geometry,P,m.matrix,c)},ball=(x,y,z,q,c,a=1,e=1,f=1)=>B.add(SPH,P,M(x,y,z,0,q*a,q*e,q*f),c);
  const dark='#141b20',plate=(y,z,s)=>{bx(0,y,z,.38,.17,.02,'#f1f1ec');bx(0,y,z+s*.012,.28,.07,.01,'#22262a')};
  if(k==='truck'){const c=['#2458a8','#2458a8','#e4e6e6','#2f6f4a'][vr];
    const cab=S([[2.36,.84,.78,.3,9,.98],[2.32,.9,.82,.42,9,.97],[2.16,1.08,.845,.64,9,.93],[1.86,1.28,.85,.84,9,.88],[1.2,1.31,.85,.87,10,.88],[.62,1.31,.85,.87,10,.88],[.58,1.3,.82,.84,9,.88]]);put(cab.mesh(16,40),c);
    put(cab.patch(.22,.47,47,133,.012,8,8),dark);both(cab,dark,.54,.80,[3,2],[44,45]);for(const x of[-1,1]){bx(x*.58,.86,2.35,.32,.2,.05,'#f6f3e4');bx(x*.58,.72,2.36,.32,.06,.05,'#e8901c')}bx(0,.86,2.355,.76,.16,.04,'#2a2d30');bx(0,.5,2.3,1.66,.24,.14,'#d3d6d8');plate(.62,2.4,1);bx(0,1.02,2.34,.62,.06,.02,'#c9ced2',0,C);
    for(const x of[-1,1]){bx(x*.98,1.5,1.98,.07,.26,.16,'#17191b');bx(x*.9,1.55,1.94,.14,.03,.03,'#17191b');bx(x*.86,1.18,1.0,.02,.03,.13,'#17191b')}
    bx(0,.62,-.95,.72,.14,3.0,'#24272a');bx(0,.8,-.92,1.72,.1,3.06,'#4a5055');for(const x of[-.85,.85]){bx(x,1.04,-.92,.05,.4,3.06,c,0,C);for(let i=0;i<7;i++)bx(x*1.03,1.04,-2.3+i*.46,.03,.36,.05,c,0,C);bx(x,1.27,-.92,.07,.05,3.1,'#c9ccce')}bx(0,1.04,-2.44,1.74,.4,.05,c,0,C);bx(0,1.04,.6,1.74,.4,.05,c,0,C);for(const x of[-.6,.6])bx(x,1.62,.58,.06,.9,.06,'#c9ccce');bx(0,2.05,.58,1.3,.06,.06,'#c9ccce');
    if(vr!==1){const cc=['#c98f3b','#4f8a3a','#d9d2bd','#b5562f'];for(let i=0;i<12;i++){const x=-.55+(i%3)*.55,y=1.02+(i/6|0)*.36,z=-2.05+(i%6>>1)*.62+(i>5?.2:0);bx(x,y,z,.5,.32,.56,cc[(i*7+vr)%4]);for(let q=0;q<3;q++)bx(x,y-.1+q*.1,z-.285,.44,.03,.01,'#5d4a2c')}}else{for(let i=0;i<9;i++)lg([-.6+i*.15,.98+(i%3)*.1,-2.35],[-.6+i*.15,.98+(i%3)*.1,.3],.06,.05,'#8a9a4a')}
    for(const x of[-.72,.72]){wh(x,1.5,.31,.2);wh(x,-1.5,.31,.26);bx(x*1.02,.98-.28,-2.47,.26,.12,.04,'#a81a16');bx(x*.72,.7,-2.47,.1,.12,.04,'#e8901c')}plate(.6,-2.48,-1)}
  else if(k==='car'||k==='suv'){const su=k==='suv',c=['#e9eaec','#8b9198','#24272b','#a3222a','#2b4a72','#c9c2b0'][vr],h=su?.16:0,L=su?2.28:2.13,z=q=>q*L/2.13;
    const bd=S([[z(2.15),.57+h*.5,.78,.2+h*.2,6,.96,.96],[z(2.12),.57+h*.5,.81,.23+h*.2,6,.95,.96],[z(2.0),.575+h*.5,.84,.265+h*.3,6.5,.94,.96],[z(1.6),.61+h*.6,.875,.33+h*.4,7,.93,.97],[z(.85),.64+h*.6,.89,.37+h*.4,7.5,.94,.97],[z(-.6),.65+h*.6,.89,.38+h*.4,7.5,.94,.97],[z(-1.6),.66+h*.6,.875,.38+h*.4,7,.92,.97],[z(-2.0),.66+h*.6,.845,.345+h*.4,6.5,.93,.96],[z(-2.12),.66+h*.6,.82,.31+h*.4,6,.94,.96],[z(-2.15),.66+h*.6,.78,.28+h*.4,6,.95,.96]]);put(bd.mesh(28,40),c);
    const gh=S(su?[[1.15,1.1,.66,.04,5,.92],[.7,1.32,.76,.25,7,.86],[.25,1.42,.78,.34,8,.84],[-1.0,1.43,.78,.34,8,.84],[-1.85,1.40,.77,.32,8,.84],[-2.1,1.22,.72,.14,6,.88]]:[[1.12,.98,.64,.04,5,.92],[.6,1.13,.74,.2,6.5,.84],[.05,1.20,.76,.265,7.5,.8],[-.75,1.20,.76,.265,7.5,.8],[-1.35,1.12,.74,.2,6.5,.84],[-1.8,.98,.66,.04,5,.92]]);put(gh.mesh(26,36),'#0a0e11');
    put(gh.patch(su?.33:.34,su?.82:.66,46,134,.014,8,10),c);for(const u of su?[.36,.56,.78]:[.37,.52,.66])both(gh,c,u-.014,u+.014,0,47,.014);
    for(const s of[-1,1]){bx(s*.6,.67+h*.7,z(2.12),.36,.11,.12,'#f7f4e6');bx(s*.6,.585+h*.7,z(2.12),.3,.03,.11,'#e8901c');bx(s*.6,.75+h*.8,z(-2.12),.34,.13,.12,'#b01c17');bx(s*.6,.65+h*.8,z(-2.12),.3,.04,.11,'#e8901c')}bx(0,.66+h*.7,z(2.15),.78,.1,.04,'#15171a');bx(0,.66+h*.7,z(2.16),.78,.02,.04,'#c9ced2',0,C);bx(0,.44+h*.4,z(2.15),1.1,.12,.04,'#15171a');for(const u of[.395,.555,.71])put(bd.patch(u,u+.005,-58,44,.009,1,14),'#050607',P),put(bd.patch(u,u+.005,136,238,.009,1,14),'#050607',P);put(bd.patch(.05,.95,-66,-114,.006,20,4),'#0c0d0e',P);both(bd,'#101214',.12,.90,-70,-57,.008,P);bx(0,.42+h*.5,z(2.1),1.5,.1,.08,'#191b1d');bx(0,.42+h*.5,z(-2.1),1.5,.1,.08,'#191b1d');plate(.56+h*.6,z(2.15),1);plate(.74+h*.6,z(-2.15),-1);
    for(const s of[-1,1]){bx(s*.93,1.0+h*1.2,z(.78),.16,.1,.08,c,0,C);bx(s*.892,.86+h*1.1,z(-.12),.02,.03,.16,'#c9ced2',0,C);bx(s*.892,.86+h*1.1,z(-1.0),.02,.03,.16,'#c9ced2',0,C);for(const e of[1.33,-1.33]){B.add(WC,P,M(s*.80,.35+h*.35,z(e),0,.375+h*.35,.186,.375+h*.35,0,Math.PI/2),'#0b0c0d');wh(s*.815,z(e),.325+h*.3,.2)}bx(s*.885,.40+h*.4,0,.03,.09,z(1.9),'#17191b');if(su)bx(s*.6,1.86,-.6,.04,.05,1.9,'#a9aeb3',0,C)}}
  else{const cyc=k==='cyclist',c=cyc?['#d93a2b','#2a9a60','#e8a51f','#2c6bd0','#f0f0ea'][vr]:['#5b6b7a','#7d5a4c','#38485a','#6a7a4a','#8a8f94'][vr],w=cyc?.335:.25;
    for(const z of[.52,-.52]){B.add(cyc?TR1:TR2,P,M(0,w,z),'#16171a');B.add(cy,cyc?P:C,M(0,w,z,0,.035,.09,.035,0,Math.PI/2),'#aab0b5');if(cyc)for(let i=0;i<6;i++)B.add(b,P,M(0,w,z,0,.006,w*1.92,.006,i*Math.PI/6),'#9aa0a5');else for(let i=0;i<5;i++){const a=i*1.257;B.add(b,C,M(0,w+Math.cos(a)*w*.42,z+Math.sin(a)*w*.42,0,.03,w*.72,.04,a),'#aab0b5')}}
    if(cyc){const f=['#1b1d20','#c9402c','#f0f0ea','#1f6fb0','#1b1d20'][vr],T_=(...p)=>put(Bike.pipe(p,.017,5,3),f);T_([0,.86,.38],[0,.8,-.18]);T_([0,.78,.4],[0,.28,.0]);T_([0,.9,-.2],[0,.28,.0]);T_([0,.28,0],[0,.335,-.52]);T_([0,.78,-.17],[0,.335,-.52]);T_([0,.9,.37],[0,.62,.44],[0,.335,.52]);put(Bike.pipe([[-.2,.93,.42],[-.2,.95,.5],[-.12,.95,.4],[.12,.95,.4],[.2,.95,.5],[.2,.93,.42]],.014,5,14),'#1b1d20');put(S([[-.05,.94,.02,.012,3],[-.2,.95,.05,.02,3],[-.3,.96,.07,.02,3]]).mesh(6,8),'#17181a',P);B.add(cy,C,M(.03,.28,0,0,.09,.012,.09,0,Math.PI/2),'#5a6066');
      if(!person(g,'cycle',vr))put(S([[-.24,.98,.13,.09,2.4],[-.12,1.1,.14,.095,2.5],[.08,1.28,.165,.1,2.5],[.2,1.38,.17,.08,2.5],[.26,1.42,.08,.05,2.3]],{s:1}).mesh(14,14),c,P);if(!g.userData.av)for(const x of[-1,1]){lg([x*.17,1.36,.2],[x*.24,1.12,.3],.05,.042,c);lg([x*.24,1.12,.3],[x*.2,.97,.46],.04,.034,'#d4a37e');ball(x*.2,.965,.47,.042,'#22252a');const u=x>0;lg([x*.09,.96,-.2],[x*.1,u?.82:.66,u?.16:.1],.085,.06,'#1d2024');lg([x*.1,u?.82:.66,u?.16:.1],[x*.1,u?.46:.2,u?.02:-.02],.052,.036,'#d4a37e');bx(x*.1,u?.41:.14,u?.06:.03,.075,.06,.24,'#e9e9e4')}
      const cz=g.userData.av?-.05:0,cy0=g.userData.av?.0:0;lg([0,1.4+cy0,.24+cz],[0,1.52+cy0,.32+cz],.05,.05,'#d4a37e');ball(0,1.57+cy0,.36+cz,.1,'#d4a37e',.86,1.05,1);ball(0,1.625+cy0,.345+cz,.128,c==='#f0f0ea'?'#c9402c':'#f3f3ee',.82,.72,1.2);bx(0,1.565+cy0,.452+cz,.15,.045,.03,'#16181a')}
    else{const p=['#b8322a','#dfe3e4','#2c3f66','#e4e6e8','#3a3d41'][vr];put(S([[.44,.32,.1,.04,3],[.47,.56,.17,.07,3,1,.7],[.42,.8,.15,.06,3,1,.7],[.36,.98,.1,.04,3]],{s:1}).mesh(12,14),p);put(S([[-.02,.42,.1,.12,3],[-.25,.52,.16,.15,3],[-.55,.62,.14,.12,3],[-.84,.74,.05,.04,3]]).mesh(12,16),p);put(S([[.36,.29,.13,.04,4],[-.05,.29,.14,.045,4],[-.55,.3,.1,.07,4]]).mesh(6,12),'#26282b',P);put(S([[-.02,.68,.08,.03,3],[-.25,.76,.15,.045,3],[-.75,.82,.08,.03,3]]).mesh(8,12),'#1b1b1d',P);put(Bike.pipe([[-.3,1.02,.28],[-.1,1.0,.36],[.1,1.0,.36],[.3,1.02,.28]],.016,5,12),'#1c1d20');bx(0,.78,.49,.16,.09,.05,'#f7f4e6',-.2);bx(0,.72,-.86,.13,.05,.04,'#b01c17');bx(0,.52,-.88,.2,.11,.012,'#f1f1ec',.3);for(const x of[-1,1]){put(Bike.pipe([[x*.26,1.02,.3],[x*.33,1.24,.33]],.007,4,3),'#1c1d20');bx(x*.34,1.27,.33,.12,.07,.03,'#1c1d20')}
      if(!person(g,'scooter',vr))put(S([[-.3,.78,.15,.11,2.4],[-.27,.95,.16,.12,2.5],[-.2,1.2,.185,.12,2.6],[-.17,1.36,.17,.085,2.5],[-.16,1.42,.07,.05,2.3]],{s:1}).mesh(14,16),c,P);if(!g.userData.av)for(const x of[-1,1]){lg([x*.19,1.34,-.17],[x*.27,1.1,-.02],.06,.05,c);lg([x*.27,1.1,-.02],[x*.27,1.04,.25],.047,.036,c);ball(x*.28,1.035,.28,.045,'#e4c0a0');lg([x*.1,.8,-.24],[x*.15,.72,.12],.092,.066,'#2a2f38');lg([x*.15,.72,.12],[x*.12,.4,.08],.062,.045,'#2a2f38');bx(x*.12,.355,.12,.09,.08,.25,'#e2e2dc')}
      const hc=['#f0f0ea','#29405e','#c9402c','#f0c63a','#2a2c30'][vr];lg([0,1.4,-.16],[0,1.5,-.14],.055,.055,'#e4c0a0');ball(0,1.6,-.12,.1,'#e4c0a0',.9,1,1);ball(0,1.645,-.135,.15,hc,.94,.86,1.08);put(S([[.0,1.61,.115,.045,2.6],[.03,1.6,.09,.05,2.6]]).mesh(3,12),'#1a2228')}}
  const extra=g.children.slice();for(const q of extra)g.remove(q);B.build(g);if(World.photo){const hold=new THREE.Group(),L=g.children.slice(),old=L.map(q=>q.geometry.attributes.color.array);for(const q of L)hold.add(q);Bike.bakeAO(hold,'npc'+k+vr,.9);L.forEach((q,i)=>{const a=q.geometry.attributes.color.array,f=new Float32Array(old[i].length);for(let j=0;j<f.length;j++)f[j]=old[i][j]*a[(j/3|0)*4]/255;q.geometry.setAttribute('color',new THREE.BufferAttribute(f,3));g.add(q)})}for(const q of extra)g.add(q);return g.children.slice()}
/* 真人比例的騎士（有實拍材質包時） */
const PM={};function person(g,pose,v){if(!World.photo)return false;const n=v%2?'rider10':'rider18',a=Bike.avatar(n);if(!a||!a.P[pose])return false;const m=PM[n]||(PM[n]=World.fog(new THREE.MeshLambertMaterial({map:a.map,vertexColors:true})));g.add(new THREE.Mesh(Bike.avGeo(a,pose,'all',['#ffffff','#e8ecf4','#a9b8c8','#ffffff','#c9b8a0'][v]),m));g.userData.av=1;return true}
const WC=new THREE.CylinderGeometry(1,1,1,22),SPH=new THREE.SphereGeometry(1,12,9),TR1=new THREE.TorusGeometry(.335,.016,6,26).rotateY(Math.PI/2),TR2=new THREE.TorusGeometry(.19,.062,7,20).rotateY(Math.PI/2);
/* 夜間：車燈光暈 */
function glow(k,g){const s=k==='moped'||k==='cyclist',hz=KIND[k].L/2+.05;for(const x of s?[0]:[-.62,.62]){const a=new THREE.Sprite(new THREE.SpriteMaterial({map:World.mats.lampG.map,color:'#fff1cf',blending:THREE.AdditiveBlending,depthWrite:false}));a.position.set(x,.75,hz);a.scale.setScalar(s?.9:1.8);g.add(a);const z=new THREE.Sprite(new THREE.SpriteMaterial({map:World.mats.lampG.map,color:'#ff2a1c',blending:THREE.AdditiveBlending,depthWrite:false}));z.position.set(x,.75,-hz);z.scale.setScalar(.7);g.add(z)}}
X.init=sc=>{scene=sc};X.model=model;
X.clear=()=>{for(const c of X.list)kill(c);X.list=[]};
function kill(c){scene.remove(c.g)}
/* 方向燈／雙黃燈：四個角的小光點 */
const sig={};function lamps(k,g){if(k==='cyclist')return null;sig.m=sig.m||new THREE.SpriteMaterial({map:World.mats.lampG.map,color:'#ff9a1a',blending:THREE.AdditiveBlending,depthWrite:false});const{L,W}=KIND[k],o=[];
  for(const x of[-1,1])for(const z of[-1,1]){const s=new THREE.Sprite(sig.m);s.position.set(x*W*.44,k==='moped'?.75:.8,z*(L/2+.06));s.scale.setScalar(k==='moped'?.45:.75);s.visible=false;s.userData.r=x<0;g.add(s);o.push(s)}return o}
/* 喇叭或閃大燈：前方 60 公尺內的同向車，隔一下才反應過來並靠邊 */
X.signal=p=>{let n=0;for(const c of X.list){const g=(c.s-p.s)*p.dir;if(c.dir===p.dir&&g>0&&g<60&&!c.stop){if(!c.yield)c.react=.35+Math.random()*.6;c.yield=9;n++}}return n};
/* 同向慢車擋在前面（給提示用） */
X.blocked=p=>X.list.some(c=>{const g=(c.s-p.s)*p.dir;return c.dir===p.dir&&!c.yield&&!c.stop&&g>2&&g<22&&c.v<p.v+2});
/* 前方 gap 公尺處有個以 ov 移動的障礙（沿該車行進方向，負值＝迎面而來）時，最多能開多快 */
const safe=(gap,ov,v)=>ov>0?Math.sqrt(ov*ov+9*Math.max(0,gap-2.5)):Math.sqrt(10*Math.max(0,gap*v/(v-ov+.01)-2));
/* obs：路上的人或倒地的車 [{s,d,v}]，v 為沿里程增加方向的速度 */
X.update=function(p,dt,range,level,obs=[]){const dir=p.dir;clock+=dt;const blink=clock%.8<.42;
  const want=X.on?level:0;
  if(X.list.length<want&&Math.random()<dt*1.6){const on=Math.random()<.68,k=POOL[Math.random()*POOL.length|0];const s=p.s+dir*(230+Math.random()*190);const cd=on?-dir:dir;if(s>range[0]&&s<range[1]&&!X.list.some(c=>Math.abs(c.s-s)<28)){const g=model(k,Math.random());g.rotation.order='YXZ';scene.add(g);X.list.push({k,g,s,dir:cd,d:1.9*cd,v:KIND[k].v,L:KIND[k].L,W:KIND[k].W,o:{},lamp:lamps(k,g),stop:0,yield:0,react:0,hitT:0})}}
  for(let i=X.list.length-1;i>=0;i--){const c=X.list[i];T.at(c.s,c.o);const up=c.o.g*c.dir,small=c.W<1;let v=KIND[c.k].v*(c.k==='cyclist'?clamp(1-up*7,.62,2):1),B=4;v=Math.min(v,T.allowed(c.s,c.dir,c.v,3.2,2.5));
    c.hitT=Math.max(0,c.hitT-dt);if(c.react>0)c.react-=dt;else if(c.yield>0){c.yield-=dt;if((p.s-c.s)*c.dir>8)c.yield=0;v*=.62}
    // 會擋到自己的東西：玩家、摔在地上的人、前車
    const see=(s,d,vs,len,m)=>{const g=(s-c.s)*c.dir-c.L/2-len;if(g<-1.2||g>75||Math.abs(d-c.d)>c.W/2+m)return;const q=safe(g,vs*c.dir,c.v);if(q<v){v=q;B=9}};
    see(p.s,p.d,p.v*dir,.9,1.05);for(const o of obs)see(o.s,o.d,o.v,.9,.95);
    for(const q of X.list)if(q!==c&&(q.dir===c.dir||q.stop))see(q.s,q.d,q.v*q.dir,q.L/2,q.W/2+.1);
    if(c.stop){v=0;B=9;if(c.stop<99&&(c.stop-=dt)<=0){c.stop=0;c.yield=9;c.react=0}}
    c.v=Math.max(0,c.v+clamp(v-c.v,-B*dt,2.2*dt));c.s+=c.v*c.dir*dt;
    const side=c.yield>0&&c.react<=0||c.stop?(small?3.7:3.15):small?2.9:1.95;c.d=lerp(c.d,side*c.dir,Math.min(1,dt*1.3*Math.min(1,c.v/4)));
    if(c.lamp){const y=c.yield>0&&c.react<=0;for(const s of c.lamp)s.visible=blink&&(c.stop>0||y&&s.userData.r)}
    T.pos(c.s,c.d,0,_v);c.g.position.copy(_v);c.g.rotation.set(-Math.atan(up),c.o.h+(c.dir<0?Math.PI:0),small?clamp(-c.o.k*c.dir*c.v*c.v/9.8,-.4,.4):0);
    if((c.s-p.s)*dir<-90||Math.abs(c.s-p.s)>480||c.s<6||c.s>T.len-6){kill(c);X.list.splice(i,1)}}};
let clock=0;
/* 碰撞：回傳 {rel,c,first} 或 null */
X.check=function(p){for(const c of X.list){if(Math.abs(c.s-p.s)<c.L/2+.85&&Math.abs(c.d-p.d)<c.W/2+.3){const first=c.hitT<=0;c.hitT=.8;return{first,rel:Math.abs(p.v-(c.dir===p.dir?1:-1)*c.v),c}}}return null};
/* 碰撞後停車：對向車停在原地；同向車停幾秒再靠邊開走，免得堵住車道 */
X.halt=(c,p,hard)=>{c.stop=Math.max(c.stop,hard?c.dir===p.dir?7:99:3)};
/* 騎士飛過車子上方時，腳下車頂的高度 */
X.top=o=>{for(const c of X.list)if(c.W>1&&Math.abs(c.s-o.s)<c.L/2+.25&&Math.abs(c.d-o.d)<c.W/2+.25)return Math.abs(c.s-o.s)<c.L*.3?1.45:1;return 0};
/* 扶車位置：往後退到車道上前後都沒車的地方 */
X.clearS=(s,dir)=>{const d=1.85*dir;for(let n=0;n<12;n++){const c=X.list.find(c=>Math.abs(c.d-d)<c.W/2+.6&&(c.s-s)*dir>-(c.L/2+1.5)&&(c.s-s)*dir<c.L/2+4);if(!c)break;s=c.s-dir*(c.L/2+4.2)}return clamp(s,8,T.len-8)};
})();
