/* 對向/同向車流 */
(function(){
const X=window.Traffic={list:[],on:true};const T=Track,{clamp,lerp}=T;let scene,_v=new THREE.Vector3();
const KIND={truck:{L:4.7,W:1.75,v:11.5},car:{L:4.62,W:1.78,v:13},suv:{L:4.6,W:1.86,v:12.5},van:{L:4.26,W:1.70,v:12.5},moped:{L:1.8,W:.7,v:10.5},cyclist:{L:1.7,W:.5,v:5}};
const POOL=['truck','truck','car','car','car','suv','suv','van','van','moped','moped','cyclist','cyclist','cyclist'];
/* 車輛模型：同車種同顏色只建一次，之後共用 */
const memo=new Map(),COUNT={truck:4,car:6,suv:6,van:5,moped:5,cyclist:5};let hold=null;
/* 出發前先把所有車建好（藏在場景裡讓著色器一起編譯），騎到一半才不會頓 */
X.warm=async tick=>{const m=World.photo?'p':'l';if(hold&&hold.m===m)return;if(hold)scene.remove(hold.g);hold={m,g:new THREE.Group()};hold.g.visible=false;let t=performance.now();for(const k in COUNT)for(let i=0;i<COUNT[k];i++){hold.g.add(model(k,(i+.5)/COUNT[k]));if(performance.now()-t>60){tick&&tick();await new Promise(r=>setTimeout(r,0));t=performance.now()}}scene.add(hold.g)};
function model(k,r){const n=COUNT[k],v=Math.min(n-1,r*n|0),key=k+v+(World.photo?'p':'');let m=memo.get(key);if(!m){memo.set(key,m=make(k,v));m.vol=Hit.vol({children:m},KIND[k].W>1?KIND[k].W/2+.03:9)}const g=new THREE.Group();for(const q of m){const w=new THREE.Mesh(q.geometry,q.material);w.castShadow=true;w.receiveShadow=true;w.userData.rd=q.userData.rd;w.userData.hd=q.userData.hd;g.add(w)}const q=KIND[k];g.userData.v=v;g.userData.vol=m.vol;g.add(g.userData.ct=World.contact(q.L*(q.W<1?1.05:1.1),q.W<1?.62:q.W*1.22,q.W<1?1:0));if(World.time.night)glow(k,g);return g}
function make(k,vr){const g=new THREE.Group(),B=new World.Batch(),R=new World.Batch(),H=new World.Batch();let cur=B;const M=World.M4,P=World.mats.plain,C=World.mats.car,S=Bike.surf,I=M(0,0,0),cy=World.CYL,b=World.BOX;
  const bx=(x,y,z,sx,sy,sz,c,rx=0,m=P)=>cur.add(b,m,M(x,y,z,0,sx,sy,sz,rx),c),put=(geo,c,m=C,m4=I)=>cur.add(geo,m,m4,c),both=(s,c,u0,u1,a0,a1,off=.012,m=C)=>{put(s.patch(u0,u1,a0,a1,off,4,4),c,m);const f=q=>Array.isArray(q)?q.map(x=>180-x):180-q;put(s.patch(u0,u1,f(a1),f(a0),off,4,4),c,m)};
  const wh=(x,z,q,w)=>{B.add(WC,P,M(x,q,z,0,q,w,q,0,Math.PI/2),'#1a1b1d');const s=Math.sign(x);B.add(cy,C,M(x+s*w*.32,q,z,0,q*.66,w*.42,q*.66,0,Math.PI/2),'#b4b9be');B.add(cy,C,M(x+s*w*.5,q,z,0,q*.18,w*.14,q*.18,0,Math.PI/2),'#6c7176');for(let i=0;i<5;i++){const a=i*1.257;B.add(b,P,M(x+s*w*.535,q+Math.cos(a)*q*.4,z+Math.sin(a)*q*.4,0,.012,q*.2,q*.2,a),'#2a2c2e')}};
  const lg=(A,Z,r0,r1,c)=>{const h=new THREE.Group(),m=Bike.limb(new THREE.Vector3(...A),new THREE.Vector3(...Z),r0,r1,P,h,7);m.updateMatrix();cur.add(m.geometry,P,m.matrix,c)},ball=(x,y,z,q,c,a=1,e=1,f=1)=>cur.add(SPH,P,M(x,y,z,0,q*a,q*e,q*f),c);
  const dark='#141b20',plate=(y,z,s)=>{bx(0,y,z,.38,.17,.02,'#f1f1ec');bx(0,y,z+s*.012,.28,.07,.01,'#22262a')};
  if(k==='truck'){const c=['#2458a8','#2458a8','#e4e6e6','#2f6f4a'][vr];
    Cars.body('truck',c,B,P,C,{alloy:2,glass:World.mats.cglass});
    bx(0,.62,-.95,.72,.14,3.0,'#24272a');bx(0,.8,-.92,1.72,.1,3.06,'#4a5055');for(const x of[-.85,.85]){bx(x,1.04,-.92,.05,.4,3.06,c,0,C);for(let i=0;i<7;i++)bx(x*1.03,1.04,-2.3+i*.46,.03,.36,.05,c,0,C);bx(x,1.27,-.92,.07,.05,3.1,'#c9ccce')}bx(0,1.04,-2.44,1.74,.4,.05,c,0,C);bx(0,1.04,.6,1.74,.4,.05,c,0,C);for(const x of[-.6,.6])bx(x,1.62,.58,.06,.9,.06,'#c9ccce');bx(0,2.05,.58,1.3,.06,.06,'#c9ccce');
    if(vr!==1){const cc=['#c98f3b','#4f8a3a','#d9d2bd','#b5562f'];for(let i=0;i<12;i++){const x=-.55+(i%3)*.55,y=1.02+(i/6|0)*.36,z=-2.05+(i%6>>1)*.62+(i>5?.2:0);bx(x,y,z,.5,.32,.56,cc[(i*7+vr)%4]);for(let q=0;q<3;q++)bx(x,y-.1+q*.1,z-.285,.44,.03,.01,'#5d4a2c')}}else{for(let i=0;i<9;i++)lg([-.6+i*.15,.98+(i%3)*.1,-2.35],[-.6+i*.15,.98+(i%3)*.1,.3],.06,.05,'#8a9a4a')}
    for(const x of[-.72,.72]){for(const q of[0,.17])Cars.wheel(B,P,C,x-Math.sign(x)*(q-.05),-1.5,.31,.16,Math.sign(x),2);bx(x*1.02,.66,-1.5,.30,.03,.72,'#202326');bx(x*1.02,.36,-1.96,.28,.36,.02,'#101112');bx(x*1.02,.98-.28,-2.47,.26,.12,.04,'#a81a16');bx(x*.72,.7,-2.47,.1,.12,.04,'#e8901c')}plate(.6,-2.48,-1)}
  else if(k==='car'||k==='suv'||k==='van'){const cs={car:['#e8eaec','#8d939a','#1d2024','#8f1b22','#24405f','#cfc8b8'],suv:['#e9ebec','#5d646b','#1b1e22','#7f1a1f','#355a4a','#3b6b96'],van:['#eceeee','#9aa0a6','#2a3f5c','#7d2a2e','#c9b98a']}[k][vr];Cars.body(k==='car'?'sedan':k,cs,B,P,C,{glass:World.mats.cglass,chrome:k==='car'&&vr<3,alloy:vr%2,roof:k==='suv'&&vr>3?'#17191c':0})}
  else{const cyc=k==='cyclist',c=cyc?['#d93a2b','#2a9a60','#e8a51f','#2c6bd0','#f0f0ea'][vr]:['#5b6b7a','#7d5a4c','#38485a','#6a7a4a','#8a8f94'][vr],w=cyc?.335:.25;
    if(!cyc){const cl=['#e4e6e8','#1f2226','#8a1e24','#39424e','#d8b23a'][vr],hc=['#f0f0ea','#1c1e22','#c9402c','#e9e9e4','#2c4f7a'][vr];const b=Bike.build('scooter',false,{lo:1,paint:{color:cl,rough:.3,metal:.2},plate:['NBC-2718','MKE-5057','AFR-8863','LAH-3690','NQX-1105'][vr]});b.rider.visible=false;b.root.updateMatrixWorld(true);b.root.traverse(q=>{if(!q.isMesh||q.isSkinnedMesh||q.userData.shared)return;for(let p=q;p;p=p.parent)if(p===b.rider)return;const t=q.material;if(t.isShaderMaterial){B.add(q.geometry,C,q.matrixWorld,'#7d8d99');return}if(t.transparent)return;if(t.map){const u=q.geometry.attributes.uv;if(q.geometry.type==='PlaneGeometry'&&q.geometry.parameters.width>.2){const w=new THREE.Mesh(q.geometry.clone().applyMatrix4(q.matrixWorld),t);w.userData.ex=1;g.add(w)}else B.add(q.geometry,P,q.matrixWorld,t.isMeshBasicMaterial?'#7a120e':t.metalness>.3?'#d3d8db':'#17181a');return}B.add(q.geometry,t.isMeshBasicMaterial||t.roughness>.5?P:C,q.matrixWorld,'#'+t.color.getHexString())});
      cur=R;if(!person(g,'scooter',vr)){put(S([[-.14,.78,.15,.11,2.4],[-.12,.95,.16,.12,2.5],[-.06,1.2,.185,.12,2.6],[-.03,1.36,.17,.085,2.5],[-.02,1.42,.07,.05,2.3]],{s:1}).mesh(14,16),c,P);for(const x of[-1,1]){lg([x*.19,1.34,-.05],[x*.25,1.12,.02],.06,.05,c);lg([x*.25,1.12,.02],[x*.235,1.01,.16],.047,.036,c);lg([x*.1,.86,-.14],[x*.16,.74,.16],.092,.066,'#2a2f38');lg([x*.16,.74,.16],[x*.12,.38,.06],.062,.045,'#2a2f38');bx(x*.12,.35,.10,.09,.08,.25,'#e2e2dc')}}
      const hm=c=>new THREE.MeshStandardMaterial({color:c,roughness:.3}),hg=new THREE.Group(),bk=hm('#15171a');Bike.helmet(hg,{helm:hm(hc),blk:bk,visor:hm('#1a2026'),liner:bk},...HEAD('moped'),true,'round',1);hg.updateMatrixWorld(true);hg.traverse(q=>{if(q.isMesh)H.add(q.geometry,C,q.matrixWorld,'#'+q.material.color.getHexString())});b.root.traverse(q=>{if(q.isMesh&&!q.userData.shared)q.geometry.dispose()})}
    else{
    for(const z of[.52,-.52]){B.add(cyc?TR1:TR2,P,M(0,w,z),'#16171a');B.add(cy,cyc?P:C,M(0,w,z,0,.035,.09,.035,0,Math.PI/2),'#aab0b5');if(cyc)for(let i=0;i<6;i++)B.add(b,P,M(0,w,z,0,.006,w*1.92,.006,i*Math.PI/6),'#9aa0a5');else for(let i=0;i<5;i++){const a=i*1.257;B.add(b,C,M(0,w+Math.cos(a)*w*.42,z+Math.sin(a)*w*.42,0,.03,w*.72,.04,a),'#aab0b5')}}
    if(cyc){const f=['#1b1d20','#c9402c','#f0f0ea','#1f6fb0','#1b1d20'][vr],T_=(...p)=>put(Bike.pipe(p,.017,5,3),f);T_([0,.86,.38],[0,.8,-.18]);T_([0,.78,.4],[0,.28,.0]);T_([0,.9,-.2],[0,.28,.0]);T_([0,.28,0],[0,.335,-.52]);T_([0,.78,-.17],[0,.335,-.52]);T_([0,.9,.37],[0,.62,.44],[0,.335,.52]);put(Bike.pipe([[-.2,.93,.42],[-.2,.95,.5],[-.12,.95,.4],[.12,.95,.4],[.2,.95,.5],[.2,.93,.42]],.014,5,14),'#1b1d20');put(S([[-.05,.94,.02,.012,3],[-.2,.95,.05,.02,3],[-.3,.96,.07,.02,3]]).mesh(6,8),'#17181a',P);B.add(cy,C,M(.03,.28,0,0,.09,.012,.09,0,Math.PI/2),'#5a6066');
      cur=R;if(!person(g,'cycle',vr))put(S([[-.24,.98,.13,.09,2.4],[-.12,1.1,.14,.095,2.5],[.08,1.28,.165,.1,2.5],[.2,1.38,.17,.08,2.5],[.26,1.42,.08,.05,2.3]],{s:1}).mesh(14,14),c,P);if(!g.userData.av)for(const x of[-1,1]){lg([x*.17,1.36,.2],[x*.24,1.12,.3],.05,.042,c);lg([x*.24,1.12,.3],[x*.2,.97,.46],.04,.034,'#d4a37e');ball(x*.2,.965,.47,.042,'#22252a');const u=x>0;lg([x*.09,.96,-.2],[x*.1,u?.82:.66,u?.16:.1],.085,.06,'#1d2024');lg([x*.1,u?.82:.66,u?.16:.1],[x*.1,u?.46:.2,u?.02:-.02],.052,.036,'#d4a37e');bx(x*.1,u?.41:.14,u?.06:.03,.075,.06,.24,'#e9e9e4')}
      cur=H;const hq=g.userData.av?HEAD('cyclist'):[1.59,.345],cz=hq[1]-.345,cy0=hq[0]-1.59;lg([0,1.4+cy0,.24+cz],[0,1.52+cy0,.32+cz],.05,.05,'#d4a37e');ball(0,1.57+cy0,.36+cz,.1,'#d4a37e',.86,1.05,1);ball(0,1.625+cy0,.345+cz,.128,c==='#f0f0ea'?'#c9402c':'#f3f3ee',.82,.72,1.2);bx(0,1.565+cy0,.452+cz,.15,.045,.03,'#16181a')}}}
  const extra=g.children.slice();for(const q of extra)g.remove(q);B.build(g);for(const[t,b]of[['rd',R],['hd',H]]){const n=g.children.length;b.build(g);g.children.slice(n).forEach(q=>q.userData[t]=1)}if(World.photo){const hold=new THREE.Group(),L=g.children.slice(),old=L.map(q=>q.geometry.attributes.color.array);for(const q of L)hold.add(q);Bike.bakeAO(hold,'npc'+k+vr,.9);L.forEach((q,i)=>{const a=q.geometry.attributes.color.array,f=new Float32Array(old[i].length);for(let j=0;j<f.length;j++)f[j]=old[i][j]*a[(j/3|0)*4]/255;q.geometry.setAttribute('color',new THREE.BufferAttribute(f,3));g.add(q)})}for(const q of extra)g.add(q);return g.children.slice()}
/* 真人比例的騎士（有實拍材質包時） */
const TINT=['#ffffff','#e8ecf4','#a9b8c8','#ffffff','#c9b8a0'],PM={};function person(g,pose,v){if(!World.photo)return false;const n=v%2?'rider10':'rider18',a=Bike.avatar(n);if(!a)return false;const m=PM[n]||(PM[n]=World.fog(new THREE.MeshLambertMaterial({map:a.map,vertexColors:true})));const q=new THREE.Mesh(Bike.avGeo(a,pose,'all',TINT[v]),m);q.userData.rd=1;g.add(q);g.userData.av=1;return true}
const WC=new THREE.CylinderGeometry(1,1,1,22),SPH=new THREE.SphereGeometry(1,12,9),TR1=new THREE.TorusGeometry(.335,.016,6,26).rotateY(Math.PI/2),TR2=new THREE.TorusGeometry(.19,.062,7,20).rotateY(Math.PI/2);
/* 夜間：車燈光暈 */
function glow(k,g){const s=k==='moped'||k==='cyclist',hz=KIND[k].L/2+.05;for(const x of s?[0]:[-.62,.62]){const a=new THREE.Sprite(new THREE.SpriteMaterial({map:World.mats.lampG.map,color:'#fff1cf',blending:THREE.AdditiveBlending,depthWrite:false}));a.position.set(x,.75,hz);a.scale.setScalar(s?.9:1.8);g.add(a);const z=new THREE.Sprite(new THREE.SpriteMaterial({map:World.mats.lampG.map,color:'#ff2a1c',blending:THREE.AdditiveBlending,depthWrite:false}));z.position.set(x,.75,-hz);z.scale.setScalar(.7);g.add(z)}}
X.init=sc=>{scene=sc};X.model=model;
X.clear=()=>{for(const c of X.list)kill(c);X.list=[]};
function kill(c){lift(c);scene.remove(c.g)}
/* ---------- 機車、腳踏車被撞：車倒地滑出去，騎士飛出去 ---------- */
const MASS={cyclist:85,moped:190},HEAD=k=>{const u=k==='cyclist';return World.photo&&Bike.npcHead(u?'cycle':'scooter')||(u?[1.6,.33]:[1.645,.035])},FLAT={cyclist:1.36,moped:1.3},LM={},lm=c=>LM[c]||(LM[c]=World.fog(new THREE.MeshLambertMaterial({color:c})));
function thrown(c){const v=c.g.userData.v,cyc=c.k==='cyclist',n=v%2?'rider10':'rider18',a=World.photo&&Bike.avatar(n),[hy,hz]=HEAD(c.k),jac=cyc?['#d93a2b','#2a9a60','#e8a51f','#2c6bd0','#f0f0ea'][v]:['#5b6b7a','#7d5a4c','#38485a','#6a7a4a','#8a8f94'][v];
  const D=Bike.dummy({av:a&&PM[n]?{a,mat:PM[n],jk:TINT[v]}:null,mats:{jac:lm(jac),jac2:lm(jac),pant:lm('#22262d'),glove:lm('#1b1c1f')},hat:()=>{const h=new THREE.Group();for(const q of c.g.children)if(q.userData.hd){const m=new THREE.Mesh(q.geometry,q.material);m.position.set(0,-hy,-hz);m.castShadow=true;m.userData.shared=1;h.add(m)}return h}});return D}
const _a=new THREE.Vector3(),_b=new THREE.Vector3();
/* 依兩車質量與相對速度算撞後速度；玩家的車速也會跟著改 */
X.knock=(c,p)=>{if(c.W>1||c.down)return false;const m1=p.sp?.mass||195,m2=MASS[c.k],vp=p.v*p.dir,vc=c.v*c.dir,dv=1.15*(vp-vc)/(m1+m2),vb=vc+dv*m1,vr=vc+dv*m1*.78,sd=Math.sign(c.d-p.d)||c.dir,h=T.at(c.s,c.o).h,fx=Math.sin(h),fz=Math.cos(h);
  T.pos(c.s,0,0,_a);T.pos(c.s,1,0,_b);const lx=_b.x-_a.x,lz=_b.z-_a.z,rel=Math.abs(vp-vc),yaw=c.g.rotation.y,o=c.g.position,face=vr*c.dir>=0?1:-1;
  const vs=c.dir>0?sd:-sd; // 車往被推的那一側倒
  c.down={x:o.x,y:o.y,z:o.z,h:0,vx:fx*vb+lx*sd*2.6,vz:fz*vb+lz*sd*2.6,vy:Math.min(2.6,rel*.13),yaw,w:-vs*Math.min(5,rel*.3),lean:c.g.rotation.z,side:vs,o:{...c.o,i:p.i}};
  const D=c.rider=thrown(c);Object.assign(D,{x:o.x,y:o.y+.95,z:o.z,vx:fx*vr+lx*sd*.2,vz:fz*vr+lz*sd*.2,vy:Math.min(5,2+rel*.13),yaw,phi:.25*face,w:face*Math.min(6,2.4+rel*.16),bk:face,rho:0,lean:0,t:0,gr:false,side:vs});D.o.i=p.i;Bike.stepDummy(D,0);scene.add(D.root);
  for(const q of c.g.children)if(q.userData.rd||q.userData.hd)q.visible=false;c.g.userData.ct.visible=false;if(c.lamp)for(const s of c.lamp)s.visible=false;
  c.stop=99;c.yield=0;c.react=0;p.v=Math.max(0,(vp-dv*m2)*p.dir);return true};
function slide(c,dt){const q=c.down;q.vy-=9.81*dt;q.h=Math.max(0,q.h+q.vy*dt);if(!q.h&&q.vy<0)q.vy=q.vy<-1.5?-q.vy*.25:0;q.x+=q.vx*dt;q.z+=q.vz*dt;const v=Math.hypot(q.vx,q.vz),k=q.h?1:Math.max(0,1-6.5*dt/Math.max(v,.01));q.vx*=k;q.vz*=k;
  const o=T.project(q.x,q.z,q.o.i,q.o),t=T.side[o.d>0?1:0][clamp(o.i,0,T.n-1)],lim=t===3?4.1:t?4.3:5.6;if(Math.abs(o.d)>lim){o.d=lim*Math.sign(o.d);T.pos(o.s,o.d,0,_a);q.x=_a.x;q.z=_a.z;const h=T.at(o.s,c.o).h,al=(q.vx*Math.sin(h)+q.vz*Math.cos(h))*.8;q.vx=Math.sin(h)*al;q.vz=Math.cos(h)*al}
  q.yaw+=q.w*Math.min(1,v*.3)*dt;q.w*=Math.exp(-dt*1.4);q.lean=lerp(q.lean,q.side*FLAT[c.k],1-Math.exp(-dt*8));c.s=o.s;c.d=o.d;c.v=0;T.at(c.s,c.o);const y=T.pos(c.s,c.d,0,_v).y-Math.max(0,Math.abs(c.d)-4.7)*.3;
  c.g.position.set(q.x,y+q.h+.03,q.z);c.g.rotation.set(-Math.atan(c.o.g*Math.cos(q.yaw-c.o.h)),q.yaw,q.lean);Bike.stepDummy(c.rider,dt,X.top(c.rider))}
/* 扶起來：騎士回到車上，停在路邊 */
function lift(c){if(!c.down)return;const D=c.rider;scene.remove(D.root);D.root.traverse(q=>{if(q.geometry&&!q.userData.shared)q.geometry.dispose()});c.down=c.rider=null;for(const q of c.g.children)if(q.userData.rd||q.userData.hd)q.visible=true;c.g.userData.ct.visible=true}
/* 方向燈／雙黃燈：四個角的小光點 */
const sig={};function lamps(k,g){if(k==='cyclist')return null;sig.m=sig.m||new THREE.SpriteMaterial({map:World.mats.lampG.map,color:'#ff9a1a',blending:THREE.AdditiveBlending,depthWrite:false});const{L,W}=KIND[k],o=[];
  for(const x of[-1,1])for(const z of[-1,1]){const s=new THREE.Sprite(sig.m);s.position.set(x*W*.44,k==='moped'?.75:.8,z*(L/2+.06));s.scale.setScalar(k==='moped'?.45:.75);s.visible=false;s.userData.r=x<0;g.add(s);o.push(s)}return o}
/* 喇叭或閃大燈：前方 60 公尺內的同向車，隔一下才反應過來並靠邊 */
X.signal=p=>{let n=0;for(const c of X.list){const g=(c.s-p.s)*p.dir;if(c.dir===p.dir&&g>0&&g<60&&!c.stop){if(!c.yield)c.react=.35+Math.random()*.6;c.yield=9;n++}}return n};
/* 同向慢車擋在前面（給提示用） */
X.blocked=p=>X.list.some(c=>{const g=(c.s-p.s)*p.dir;return c.dir===p.dir&&!c.yield&&!c.stop&&g>2&&g<22&&c.v<p.v+2});
/* 前方 gap 公尺處有個以 ov 移動的障礙（沿該車行進方向，負值＝迎面而來）時，最多能開多快 */
const safe=(gap,ov,v)=>ov>0?Math.sqrt(ov*ov+9*Math.max(0,gap-2.5)):Math.sqrt(10*Math.max(0,gap*v/(v-ov+.01)-2));
X.spawn=(k,s,cd)=>{const g=model(k,Math.random()),c={k,g,s,dir:cd,d:1.9*cd,v:KIND[k].v,L:KIND[k].L,W:KIND[k].W,o:{},lamp:lamps(k,g),stop:0,yield:0,react:0,hitT:0};g.rotation.order='YXZ';scene.add(g);X.list.push(c);return c};
/* obs：路上的人或倒地的車 [{s,d,v}]，v 為沿里程增加方向的速度 */
X.update=function(p,dt,range,level,obs=[]){const dir=p.dir;clock+=dt;const blink=clock%.8<.42;
  const want=X.on?level:0;
  if(X.list.length<want&&Math.random()<dt*1.6){const on=Math.random()<.68,k=POOL[Math.random()*POOL.length|0];const s=p.s+dir*(230+Math.random()*190);const cd=on?-dir:dir;if(s>range[0]&&s<range[1]&&!X.list.some(c=>Math.abs(c.s-s)<28)){X.spawn(k,s,cd)}}
  for(let i=X.list.length-1;i>=0;i--){const c=X.list[i];T.at(c.s,c.o);if(c.down){if(p.crash){slide(c,dt);continue}lift(c);c.s=clamp(c.s,8,T.len-8);c.d=3.7*c.dir;c.v=0;c.stop=4;T.at(c.s,c.o)}const up=c.o.g*c.dir,small=c.W<1;let v=KIND[c.k].v*(c.k==='cyclist'?clamp(1-up*7,.62,2):1),B=4;v=Math.min(v,T.allowed(c.s,c.dir,c.v,3.2,2.5));
    c.hitT=Math.max(0,c.hitT-dt);if(c.react>0)c.react-=dt;else if(c.yield>0){c.yield-=dt;if((p.s-c.s)*c.dir>8)c.yield=0;v*=.62}
    // 會擋到自己的東西：玩家、摔在地上的人、前車
    const see=(s,d,vs,len,m)=>{const g=(s-c.s)*c.dir-c.L/2-len;if(g<-1.2||g>75||Math.abs(d-c.d)>c.W/2+m)return;const q=safe(g,vs*c.dir,c.v);if(q<v){v=q;B=9}};
    see(p.s,p.d,p.v*dir,.9,1.05);for(const o of obs)see(o.s,o.d,o.v,.9,.95);
    for(const q of X.list)if(q!==c&&(q.dir===c.dir||q.stop))see(q.s,q.d,q.v*q.dir,q.L/2,q.W/2+.1);
    for(const q of X.list)if(q.rider)see(q.rider.s,q.rider.d,0,.9,.95);
    if(c.stop){v=0;B=9;if(c.stop<99&&(c.stop-=dt)<=0){c.stop=0;c.yield=9;c.react=0}}
    c.v=Math.max(0,c.v+clamp(v-c.v,-B*dt,2.2*dt));c.s+=c.v*c.dir*dt;
    const side=c.yield>0&&c.react<=0||c.stop?(small?3.7:3.15):small?2.9:1.95;c.d=lerp(c.d,side*c.dir,Math.min(1,dt*1.3*Math.min(1,c.v/4)));
    if(c.lamp){const y=c.yield>0&&c.react<=0;for(const s of c.lamp)s.visible=blink&&(c.stop>0||y&&s.userData.r)}
    T.pos(c.s,c.d,0,_v);c.g.position.copy(_v);c.g.rotation.set(-Math.atan(up),c.o.h+(c.dir<0?Math.PI:0),small?clamp(-c.o.k*c.dir*c.v*c.v/9.8,-.4,.4):0);
    if((c.s-p.s)*dir<-90||Math.abs(c.s-p.s)>480||c.s<6||c.s>T.len-6){kill(c);X.list.splice(i,1)}}};
let clock=0;
/* 碰撞：回傳 {rel,c,first} 或 null */
X.check=function(p){for(const c of X.list){const far=p.shape?1.6:0;if(!c.down&&Math.abs(c.s-p.s)<c.L/2+(far||.85)&&Math.abs(c.d-p.d)<c.W/2+(far||.3)){const at=far?Hit.touch(p,c.g,c.g.userData.vol):{x:0,z:9};if(!at)continue;const first=c.hitT<=0;c.hitT=.8;return{first,at,rel:Math.abs(p.v-(c.dir===p.dir?1:-1)*c.v),c}}}return null};
/* 碰撞後停車：對向車停在原地；同向車停幾秒再靠邊開走，免得堵住車道 */
X.halt=(c,p,hard)=>{c.stop=Math.max(c.stop,hard?c.dir===p.dir?7:99:3)};
/* 騎士飛過車子上方時，腳下車頂的高度 */
X.top=o=>{for(const c of X.list)if(c.W>1&&Math.abs(c.s-o.s)<c.L/2+.25&&Math.abs(c.d-o.d)<c.W/2+.25)return Math.abs(c.s-o.s)<c.L*.3?1.45:1;return 0};
/* 扶車位置：往後退到車道上前後都沒車的地方 */
/* 玩家站起來的位置：離前車一段距離；停在前面的同向車馬上開走，才不會一加油又撞上 */
X.clearS=(s,dir)=>{const d=1.85*dir;for(const c of X.list)if(c.dir===dir&&c.stop&&!c.down&&Math.abs(c.s-s)<20)c.stop=Math.min(c.stop,.6);for(let n=0;n<12;n++){const c=X.list.find(c=>Math.abs(c.d-d)<c.W/2+.6&&(c.s-s)*dir>-(c.L/2+1.5)&&(c.s-s)*dir<c.L/2+8);if(!c)break;s=c.s-dir*(c.L/2+9)}return clamp(s,8,T.len-8)};
})();
