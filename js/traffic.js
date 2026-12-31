/* 對向/同向車流 */
(function(){
const X=window.Traffic={list:[],on:true};const T=Track,{clamp,lerp}=T;let scene,_v=new THREE.Vector3();
const KIND={truck:{L:4.7,W:1.75,v:11.5},car:{L:4.62,W:1.78,v:13},suv:{L:4.6,W:1.86,v:12.5},van:{L:4.26,W:1.70,v:12.5},moped:{L:1.8,W:.7,v:10.5},cyclist:{L:1.7,W:.5,v:5}};
const POOL=['truck','truck','car','car','car','car','suv','suv','suv','van','moped','moped','moped','moped','cyclist','cyclist','cyclist'];
/* 車輛模型：同車種同顏色只建一次，之後共用 */
const memo=new Map(),VAR=Npc.VAR,COUNT=Object.fromEntries(Object.keys(VAR).map(k=>[k,VAR[k].length])),DIM={};for(const k in VAR)DIM[k]=VAR[k].map(q=>Npc.dim(k,q.t,KIND[k]));let hold=null;
/* 出發前先把所有車建好（藏在場景裡讓著色器一起編譯），騎到一半才不會頓 */
X.warm=async tick=>{const m=World.photo?'p':'l';if(hold&&hold.m===m)return;if(hold)scene.remove(hold.g);hold={m,g:new THREE.Group()};hold.g.visible=false;let t=performance.now();for(const k in COUNT)for(let i=0;i<COUNT[k];i++){hold.g.add(model(k,(i+.5)/COUNT[k]));if(performance.now()-t>60){tick&&tick();await new Promise(r=>setTimeout(r,0));t=performance.now()}}scene.add(hold.g)};
function model(k,r){const n=COUNT[k],v=Math.min(n-1,r*n|0),key=k+v+(World.photo?'p':'');let m=memo.get(key);if(!m){memo.set(key,m=make(k,v));m.vol=Hit.vol({children:m},DIM[k][v].W>1?DIM[k][v].W/2+.03:9)}const g=new THREE.Group();for(const q of m){const w=new THREE.Mesh(q.geometry,q.material);w.castShadow=true;w.receiveShadow=true;w.userData.rd=q.userData.rd;w.userData.hd=q.userData.hd;g.add(w)}const q=DIM[k][v];g.userData.v=v;g.userData.q=q;g.userData.vol=m.vol;g.add(g.userData.ct=World.contact(q.L*(q.W<1?1.05:1.1),q.W<1?.62:q.W*1.22,q.W<1?1:0));if(World.time.night)glow(k,g,q);return g}
function make(k,vr){const g=new THREE.Group(),B=new World.Batch(),R=new World.Batch(),H=new World.Batch();let cur=B;const M=World.M4,P=World.mats.plain,C=World.mats.car,S=Bike.surf,I=M(0,0,0),cy=World.CYL,b=World.BOX;
  const bx=(x,y,z,sx,sy,sz,c,rx=0,m=P)=>cur.add(b,m,M(x,y,z,0,sx,sy,sz,rx),c),put=(geo,c,m=C,m4=I)=>cur.add(geo,m,m4,c),both=(s,c,u0,u1,a0,a1,off=.012,m=C)=>{put(s.patch(u0,u1,a0,a1,off,4,4),c,m);const f=q=>Array.isArray(q)?q.map(x=>180-x):180-q;put(s.patch(u0,u1,f(a1),f(a0),off,4,4),c,m)};
  const wh=(x,z,q,w)=>{B.add(WC,P,M(x,q,z,0,q,w,q,0,Math.PI/2),'#1a1b1d');const s=Math.sign(x);B.add(cy,C,M(x+s*w*.32,q,z,0,q*.66,w*.42,q*.66,0,Math.PI/2),'#b4b9be');B.add(cy,C,M(x+s*w*.5,q,z,0,q*.18,w*.14,q*.18,0,Math.PI/2),'#6c7176');for(let i=0;i<5;i++){const a=i*1.257;B.add(b,P,M(x+s*w*.535,q+Math.cos(a)*q*.4,z+Math.sin(a)*q*.4,0,.012,q*.2,q*.2,a),'#2a2c2e')}};
  const lg=(A,Z,r0,r1,c)=>{const h=new THREE.Group(),m=Bike.limb(new THREE.Vector3(...A),new THREE.Vector3(...Z),r0,r1,P,h,7);m.updateMatrix();cur.add(m.geometry,P,m.matrix,c)},ball=(x,y,z,q,c,a=1,e=1,f=1)=>cur.add(SPH,P,M(x,y,z,0,q*a,q*e,q*f),c);
  const dark='#141b20',plate=(y,z,s)=>{bx(0,y,z,.38,.17,.02,'#f1f1ec');bx(0,y,z+s*.012,.28,.07,.01,'#22262a')};
  const q0=VAR[k][vr],vt=q0.t;let c=q0.c;
  if(k==='truck'){
    Cars.body('truck',c,B,P,C,{alloy:2,glass:World.mats.cglass});
    if(vt==='box'){ // 廂式貨車：白色貨廂、後門、側面色帶
      bx(0,.62,-1.05,.72,.14,3.2,'#24272a');bx(0,1.68,-1.02,1.84,1.86,3.22,c,0,C);for(const x of[-.925,.925]){bx(x,1.18,-1.02,.012,.20,3.18,q0.s);bx(x,1.36,-1.02,.012,.05,3.18,q0.s);for(const z of[-2.62,.58])bx(x,1.68,z,.03,1.88,.05,'#aeb4b8')}for(const y of[.77,2.6])bx(0,y,-1.02,1.87,.06,3.26,'#aeb4b8');
      bx(0,1.68,-2.645,.016,1.74,.012,'#4a4f53');for(const x of[-.42,.42]){bx(x,1.68,-2.65,.02,1.5,.02,'#8e9498');bx(x,1.45,-2.66,.14,.05,.03,'#5a6064')}for(const x of[-.8,.8]){bx(x,2.52,-2.65,.12,.05,.02,'#a81a16');bx(x,2.52,.60,.10,.05,.02,'#e8901c')}bx(0,.98-.28,-2.62,1.7,.10,.05,'#d7a016')}
    else{
    bx(0,.62,-.95,.72,.14,3.0,'#24272a');bx(0,.8,-.92,1.72,.1,3.06,'#4a5055');for(const x of[-.85,.85]){bx(x,1.04,-.92,.05,.4,3.06,c,0,C);for(let i=0;i<7;i++)bx(x*1.03,1.04,-2.3+i*.46,.03,.36,.05,c,0,C);bx(x,1.27,-.92,.07,.05,3.1,'#c9ccce')}bx(0,1.04,-2.44,1.74,.4,.05,c,0,C);bx(0,1.04,.6,1.74,.4,.05,c,0,C);for(const x of[-.6,.6])bx(x,1.62,.58,.06,.9,.06,'#c9ccce');bx(0,2.05,.58,1.3,.06,.06,'#c9ccce');
    if(q0.load!==1){const cc=['#c98f3b','#4f8a3a','#d9d2bd','#b5562f'];for(let i=0;i<12;i++){const x=-.55+(i%3)*.55,y=1.02+(i/6|0)*.36,z=-2.05+(i%6>>1)*.62+(i>5?.2:0);bx(x,y,z,.5,.32,.56,cc[(i*7+vr)%4]);for(let q=0;q<3;q++)bx(x,y-.1+q*.1,z-.285,.44,.03,.01,'#5d4a2c')}}else{for(let i=0;i<9;i++)lg([-.6+i*.15,.98+(i%3)*.1,-2.35],[-.6+i*.15,.98+(i%3)*.1,.3],.06,.05,'#8a9a4a')}}
    for(const x of[-.72,.72]){for(const q of[0,.17])Cars.wheel(B,P,C,x-Math.sign(x)*(q-.05),-1.5,.31,.16,Math.sign(x),2);bx(x*1.02,.66,-1.5,.30,.03,.72,'#202326');bx(x*1.02,.36,-1.96,.28,.36,.02,'#101112');bx(x*1.02,.98-.28,-2.47,.26,.12,.04,'#a81a16');bx(x*.72,.7,-2.47,.1,.12,.04,'#e8901c')}plate(.6,vt==='box'?-2.66:-2.48,-1)}
  else if(k==='car'||k==='suv'||k==='van'){const taxi=vt==='taxi',ev=vt==='ev';Cars.body(taxi?'sedan':vt,c,B,P,C,{glass:World.mats.cglass,chrome:q0.chrome||taxi,alloy:q0.alloy||0,roof:ev?'#0d1216':q0.roof||0,cargo:q0.cargo});
    if(taxi){bx(0,1.465,-.15,.34,.10,.13,'#f4f1e2');bx(0,1.465,-.082,.24,.05,.004,'#b3201a');bx(0,1.465,-.218,.24,.05,.004,'#b3201a');for(const x of[-.893,.893])bx(x,.66,-.30,.004,.10,.62,'#1c1e20')}}
  else{const cyc=k==='cyclist',ps=Npc.pose(k,vt),jc=cyc?['#d93a2b','#2a9a60','#e8a51f','#2c6bd0','#f0f0ea'][vr%5]:['#5b6b7a','#7d5a4c','#38485a','#6a7a4a','#8a8f94'][vr%5],T_=(...p)=>put(Bike.pipe(p,.017,6,p.length*4),'#1d2023'),kit={B,P,C,put:(g,col,m=C)=>put(g,col,m),bx,lg,M,T:T_};c=jc;
    if(!cyc){const cl=q0.c,hc=['#f0f0ea','#1c1e22','#c9402c','#e9e9e4','#2c4f7a'][(vr*3+1)%5],full=vt==='scoot'||vt==='street'||vt==='sport';Npc.trunk(q0,kit);if(!full)Npc.moto(q0,kit);else{const b=Bike.build(vt==='scoot'?'scooter':vt,false,{lo:1,paint:{color:cl,rough:.3,metal:.2},plate:['NBC-2718','MKE-5057','AFR-8863','LAH-3690','NQX-1105'][vr%5]});b.rider.visible=false;b.root.updateMatrixWorld(true);b.root.traverse(q=>{if(!q.isMesh||q.isSkinnedMesh||q.userData.shared)return;for(let p=q;p;p=p.parent)if(p===b.rider)return;const t=q.material;if(t.isShaderMaterial){B.add(q.geometry,C,q.matrixWorld,'#7d8d99');return}if(t.transparent)return;if(t.map){const u=q.geometry.attributes.uv;if(q.geometry.type==='PlaneGeometry'&&q.geometry.parameters.width>.2){const w=new THREE.Mesh(q.geometry.clone().applyMatrix4(q.matrixWorld),t);w.userData.ex=1;g.add(w)}else B.add(q.geometry,P,q.matrixWorld,t.isMeshBasicMaterial?'#7a120e':t.metalness>.3?'#d3d8db':'#17181a');return}B.add(q.geometry,t.isMeshBasicMaterial||t.roughness>.5?P:C,q.matrixWorld,'#'+t.color.getHexString())});b.root.traverse(q=>{if(q.isMesh&&!q.userData.shared)q.geometry.dispose()})}
      cur=R;const rode=person(g,ps,vr);if(!rode&&ps!=='scooter'){const sp=ps==='sport',sy=sp?1.25:1.36,sz=sp?.13:.02,hy=sp?.955:1.095,hx=sp?.27:.33,hz=sp?.36:.31; // 簡化騎士：趴著或微微前傾
      put(S([[-.36,.90,.15,.11,2.4],[lerp(-.34,sz,.4),lerp(.95,sy,.4),.165,.12,2.5],[lerp(-.32,sz,.8),lerp(.98,sy,.85),.19,.12,2.6],[sz+.01,sy+.05,.165,.08,2.5],[sz+.04,sy+.11,.07,.05,2.3]],{s:1}).mesh(14,16),c,P);for(const x of[-1,1]){lg([x*.19,sy+.02,sz-.02],[x*.29,(sy+hy)/2-.03,(sz+hz)/2-.04],.06,.05,c);lg([x*.29,(sy+hy)/2-.03,(sz+hz)/2-.04],[x*hx,hy+.02,hz-.02],.047,.036,c);ball(x*hx,hy+.01,hz,.045,'#17181a');lg([x*.1,.92,-.34],[x*.2,.80,.04],.092,.066,'#2a2f38');lg([x*.2,.80,.04],[x*.18,.52,-.33],.062,.045,'#2a2f38');bx(x*.18,.47,-.28,.09,.08,.25,'#17181a')}}
      else if(!rode){put(S([[-.14,.78,.15,.11,2.4],[-.12,.95,.16,.12,2.5],[-.06,1.2,.185,.12,2.6],[-.03,1.36,.17,.085,2.5],[-.02,1.42,.07,.05,2.3]],{s:1}).mesh(14,16),c,P);for(const x of[-1,1]){lg([x*.19,1.34,-.05],[x*.25,1.12,.02],.06,.05,c);lg([x*.25,1.12,.02],[x*.235,1.01,.16],.047,.036,c);lg([x*.1,.86,-.14],[x*.16,.74,.16],.092,.066,'#2a2f38');lg([x*.16,.74,.16],[x*.12,.38,.06],.062,.045,'#2a2f38');bx(x*.12,.35,.10,.09,.08,.25,'#e2e2dc')}}
      const hm=c=>new THREE.MeshStandardMaterial({color:c,roughness:.3}),hg=new THREE.Group(),bk=hm('#15171a');Bike.helmet(hg,{helm:hm(hc),blk:bk,visor:hm('#1a2026'),liner:bk},...HEAD(ps),true,vt==='sport'?'aero':'round',1);hg.updateMatrixWorld(true);hg.traverse(q=>{if(q.isMesh)H.add(q.geometry,C,q.matrixWorld,'#'+q.material.color.getHexString())});}
    else{Npc.cycle(q0,kit);
      cur=R;if(!person(g,'cycle',vr))put(S([[-.24,.98,.13,.09,2.4],[-.12,1.1,.14,.095,2.5],[.08,1.28,.165,.1,2.5],[.2,1.38,.17,.08,2.5],[.26,1.42,.08,.05,2.3]],{s:1}).mesh(14,14),c,P);if(!g.userData.av)for(const x of[-1,1]){lg([x*.17,1.36,.2],[x*.24,1.12,.3],.05,.042,c);lg([x*.24,1.12,.3],[x*.2,.97,.46],.04,.034,'#d4a37e');ball(x*.2,.965,.47,.042,'#22252a');const u=x>0;lg([x*.09,.96,-.2],[x*.1,u?.82:.66,u?.16:.1],.085,.06,'#1d2024');lg([x*.1,u?.82:.66,u?.16:.1],[x*.1,u?.46:.2,u?.02:-.02],.052,.036,'#d4a37e');bx(x*.1,u?.41:.14,u?.06:.03,.075,.06,.24,'#e9e9e4')}
      cur=H;const hq=g.userData.av?HEAD('cycle'):[1.59,.345],cz=hq[1]-.345,cy0=hq[0]-1.59;lg([0,1.4+cy0,.24+cz],[0,1.52+cy0,.32+cz],.05,.05,'#d4a37e');ball(0,1.57+cy0,.36+cz,.1,'#d4a37e',.86,1.05,1);ball(0,1.625+cy0,.345+cz,.128,c==='#f0f0ea'?'#c9402c':'#f3f3ee',.82,.72,1.2);for(const x of[-.05,0,.05])ball(x,1.69+cy0-Math.abs(x)*.25,.335+cz,.05,'#1a1c1f',.16,.5,1.5);bx(0,1.565+cy0,.452+cz,.15,.045,.03,'#16181a')}}
  const extra=g.children.slice();for(const q of extra)g.remove(q);B.build(g);for(const[t,b]of[['rd',R],['hd',H]]){const n=g.children.length;b.build(g);g.children.slice(n).forEach(q=>q.userData[t]=1)}if(World.photo){const hold=new THREE.Group(),L=g.children.slice(),old=L.map(q=>q.geometry.attributes.color.array);for(const q of L)hold.add(q);Bike.bakeAO(hold,'npc'+k+vr,.9);L.forEach((q,i)=>{const a=q.geometry.attributes.color.array,f=new Float32Array(old[i].length);for(let j=0;j<f.length;j++)f[j]=old[i][j]*a[(j/3|0)*4]/255;q.geometry.setAttribute('color',new THREE.BufferAttribute(f,3));g.add(q)})}for(const q of extra)g.add(q);return g.children.slice()}
/* 真人比例的騎士（有實拍材質包時） */
const TINT=['#ffffff','#e8ecf4','#a9b8c8','#ffffff','#c9b8a0','#8fa0b4','#d8d2c4'],PM={};function person(g,pose,v){if(!World.photo)return false;const n=v%2?'rider10':'rider18',a=Bike.avatar(n);if(!a)return false;const m=PM[n]||(PM[n]=World.fog(new THREE.MeshLambertMaterial({map:a.map,vertexColors:true})));const q=new THREE.Mesh(Bike.avGeo(a,pose,'all',TINT[v%7]),m);q.userData.rd=1;g.add(q);g.userData.av=1;return true}
const WC=new THREE.CylinderGeometry(1,1,1,22),SPH=new THREE.SphereGeometry(1,12,9);
/* 夜間：車燈光暈 */
function glow(k,g,q){const s=k==='moped'||k==='cyclist',hz=q.L/2+.05;for(const x of s?[0]:[-.62,.62]){const a=new THREE.Sprite(new THREE.SpriteMaterial({map:World.mats.lampG.map,color:'#fff1cf',blending:THREE.AdditiveBlending,depthWrite:false}));a.position.set(x,.75,hz);a.scale.setScalar(s?.9:1.8);g.add(a);const z=new THREE.Sprite(new THREE.SpriteMaterial({map:World.mats.lampG.map,color:'#ff2a1c',blending:THREE.AdditiveBlending,depthWrite:false}));z.position.set(x,.75,-hz);z.scale.setScalar(.7);g.add(z)}}
X.init=sc=>{scene=sc};X.model=model;
/* 先做一個會飛出去的假人給顯示卡編譯，第一次撞車才不會頓 */
X.dummyFor=k=>thrown({k,t:VAR[k][0].t,g:model(k,0)}).root;
X.clear=()=>{for(const c of X.list)kill(c);X.list=[]};
function kill(c){lift(c);scene.remove(c.g)}
/* ---------- 機車、腳踏車被撞：車倒地滑出去，騎士飛出去 ---------- */
const MASS={cyclist:85,moped:190},HEAD=ps=>World.photo&&Bike.npcHead(ps)||{cycle:[1.6,.33],street:[1.60,.10],sport:[1.52,.26]}[ps]||[1.645,.035],FLAT={cyclist:1.36,moped:1.3},LM={},lm=c=>LM[c]||(LM[c]=World.fog(new THREE.MeshLambertMaterial({color:c})));
function thrown(c){const v=c.g.userData.v,cyc=c.k==='cyclist',n=v%2?'rider10':'rider18',a=World.photo&&Bike.avatar(n),[hy,hz]=HEAD(Npc.pose(c.k,c.t)),jac=cyc?['#d93a2b','#2a9a60','#e8a51f','#2c6bd0','#f0f0ea'][v%5]:['#5b6b7a','#7d5a4c','#38485a','#6a7a4a','#8a8f94'][v%5];
  const D=Bike.dummy({av:a&&PM[n]?{a,mat:PM[n],jk:TINT[v%7]}:null,mats:{jac:lm(jac),jac2:lm(jac),pant:lm('#22262d'),glove:lm('#1b1c1f')},hat:()=>{const h=new THREE.Group();for(const q of c.g.children)if(q.userData.hd){const m=new THREE.Mesh(q.geometry,q.material);m.position.set(0,-hy,-hz);m.castShadow=true;m.userData.shared=1;h.add(m)}return h}});return D}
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
  const o=T.project(q.x,q.z,q.o.i,q.o),t=T.side[o.d>0?1:0][T.sideI(o.s)],lim=t===3?4.1:t?4.3:5.6;if(Math.abs(o.d)>lim){o.x=q.x;o.z=q.z;T.shift(o,lim*Math.sign(o.d));q.x=o.x;q.z=o.z;const h=T.at(o.s,c.o).h,al=(q.vx*Math.sin(h)+q.vz*Math.cos(h))*.8;q.vx=Math.sin(h)*al;q.vz=Math.cos(h)*al}
  q.yaw+=q.w*Math.min(1,v*.3)*dt;q.w*=Math.exp(-dt*1.4);q.lean=lerp(q.lean,q.side*FLAT[c.k],1-Math.exp(-dt*8));c.s=o.s;c.d=o.d;c.v=0;T.at(c.s,c.o);const y=T.pos(c.s,c.d,0,_v).y-Math.max(0,Math.abs(c.d)-4.7)*.3;
  c.g.position.set(q.x,y+q.h+.03,q.z);c.g.rotation.set(-Math.atan(c.o.g*Math.cos(q.yaw-c.o.h)),q.yaw,q.lean);Bike.stepDummy(c.rider,dt,X.top(c.rider))}
/* 扶起來：騎士回到車上，停在路邊 */
function lift(c){if(!c.down)return;const D=c.rider;scene.remove(D.root);D.root.traverse(q=>{if(q.geometry&&!q.userData.shared)q.geometry.dispose()});c.down=c.rider=null;for(const q of c.g.children)if(q.userData.rd||q.userData.hd)q.visible=true;c.g.userData.ct.visible=true}
/* 方向燈／雙黃燈：四個角的小光點 */
const sig={};function lamps(k,g){if(k==='cyclist')return null;const q=g.userData.q;sig.m=sig.m||new THREE.SpriteMaterial({map:World.mats.lampG.map,color:'#ff9a1a',blending:THREE.AdditiveBlending,depthWrite:false});const{L,W}=q,o=[];
  for(const x of[-1,1])for(const z of[-1,1]){const s=new THREE.Sprite(sig.m);s.position.set(x*W*.44,k==='moped'?.75:.8,z*(L/2+.06));s.scale.setScalar(k==='moped'?.45:.75);s.visible=false;s.userData.r=x<0;g.add(s);o.push(s)}return o}
/* 喇叭或閃大燈：前方 60 公尺內的同向車，隔一下才反應過來並靠邊 */
X.signal=p=>{let n=0;for(const c of X.list){const g=(c.s-p.s)*p.dir;if(c.dir===p.dir&&g>0&&g<60&&!c.stop){if(!c.yield)c.react=.35+Math.random()*.6;c.yield=9;n++}}return n};
/* 同向慢車擋在前面（給提示用） */
X.blocked=p=>X.list.some(c=>{const g=(c.s-p.s)*p.dir;return c.dir===p.dir&&!c.yield&&!c.stop&&g>2&&g<22&&c.v<p.v+2});
/* 前方 gap 公尺處有個以 ov 移動的障礙（沿該車行進方向，負值＝迎面而來）時，最多能開多快 */
const safe=(gap,ov,v)=>ov>0?Math.sqrt(ov*ov+9*Math.max(0,gap-2.5)):Math.sqrt(10*Math.max(0,gap*v/(v-ov+.01)-2));
X.spawn=(k,s,cd)=>{const g=model(k,Math.random()),c={k,g,s,dir:cd,d:1.9*cd,t:VAR[k][g.userData.v].t,v:g.userData.q.v,L:g.userData.q.L,W:g.userData.q.W,o:{},lamp:lamps(k,g),stop:0,yield:0,react:0,hitT:0,pass:null,wait:0,lane:LANE[k]||1.95,vd:g.userData.q.v*(.92+Math.random()*.2),hd:0};c.d=c.lane*cd;g.rotation.order='YXZ';scene.add(g);X.list.push(c);return c};
/* ---------- 超車 ----------
   前車明顯比較慢時，先看要往左偏多少才有安全側距。車道內就過得去（腳踏車、機車）→ 直接過；
   要跨到對向車道 → 前方要夠直、而且到超完為止都沒有對向來車和玩家，才會超 */
const LANE={cyclist:3.6,moped:2.9},side1=(c,q)=>q.d*c.dir-q.W/2-c.W/2-(q===ME?.95:q.W<.6?.75:.6);
function clearFor(c,p,t,S,tm){ // t：打算開的橫向位置（自己方向為正）；S：超車要走多遠；tm：要多久
  if(t-c.W/2<-.15)for(let e=0;e<S+25;e+=9){const o=T.at(c.s+c.dir*e,_o);if(Math.abs(o.k)>1/95||T.br[o.i]>=0)return false}
  else if(Math.abs(T.at(c.s+c.dir*6,_o).k)>1/24)return false;
  const hit=(s,d,v,w)=>{const g=(s-c.s)*c.dir,vv=v*c.dir;return g>-3&&Math.abs(d*c.dir-t)<c.W/2+w+.45&&g<S+Math.max(0,-vv)*tm+12&&vv<c.v*.5};
  if(!p.crash&&hit(p.s,p.d,p.v*p.dir,.5))return false;for(const q of X.list)if(q!==c&&q!==(c.pass&&c.pass.q)&&(q.dir!==c.dir||q.pass)&&hit(q.s,q.d,q.v*q.dir,q.W/2))return false;return true}
const _o={},ME={L:2,W:.75,pass:null,stop:0};
function overtake(c,p,me,dt){const own=c.vd*(c.yield>0?.62:1);
  if(c.pass){const q=c.pass.q,g=(q.s-c.s)*c.dir,gone=q!==me&&!X.list.includes(q)||q.down;c.pass.t+=dt;
    if(gone||g<-(c.L+q.L)/2-3.5||g>40||c.pass.t>22){c.pass=null;c.wait=1.2;return}
    const t=c.pass.d=Math.min(c.pass.d+dt*1.5,side1(c,q)),rel=Math.max(1,c.v-q.v),need=Math.max(0,g+(c.L+q.L)/2+4),tm=need/rel;if(q.v>c.vd*.95&&g>0||g>(c.L+q.L)/2+1&&!clearFor(c,p,t,c.v*tm,tm)){c.pass=null;c.wait=2.5}return}
  if(c.k==='cyclist'||c.stop||c.yield>0||(c.wait-=dt)>0)return;c.wait=.25;
  let b=null,bg=c.v*1.5+13;for(const q of[me,...X.list]){if(!q||q===c||q.dir!==c.dir||q.down||q.pass)continue;const g=(q.s-c.s)*c.dir-(c.L+q.L)/2;if(g>-.5&&g<bg&&Math.abs(q.d-c.d)<(c.W+q.W)/2+(q.W<1?.8:.35)){bg=g;b=q}}
  if(!b||b.v>own*.76||b.stop>=99&&b.v>1)return;
  if(b!==me&&p.dir===c.dir&&(p.s-c.s)*c.dir<4&&(p.s-c.s)*c.dir>-22&&p.v>c.v+1)return; // 玩家正要從左邊超過來，先讓
  const t=side1(c,b),rel=Math.max(1.5,own-b.v),tm=(bg+c.L+b.L+6)/rel,S=own*tm;if(t<-2.3||S>170&&t<.3)return;
  if(clearFor(c,p,t,S,tm))c.pass={q:b,t:0,d:Math.min(t,c.d*c.dir)}}
/* obs：路上的人或倒地的車 [{s,d,v}]，v 為沿里程增加方向的速度 */
X.update=function(p,dt,range,level,obs=[]){const dir=p.dir,me=Object.assign(ME,{s:p.s,d:p.d,v:p.v,dir,down:!!p.crash});clock+=dt;const blink=clock%.8<.42;
  const want=X.on?level:0;
  if(X.list.length<want&&Math.random()<dt*1.6){const on=Math.random()<.68,k=POOL[Math.random()*POOL.length|0];const s=p.s+dir*(230+Math.random()*190);const cd=on?-dir:dir;if(s>range[0]&&s<range[1]&&!X.list.some(c=>Math.abs(c.s-s)<28)){X.spawn(k,s,cd)}}
  for(let i=X.list.length-1;i>=0;i--){const c=X.list[i];T.at(c.s,c.o);if(c.down){if(p.crash){slide(c,dt);continue}lift(c);c.s=clamp(c.s,8,T.len-8);c.d=3.7*c.dir;c.v=0;c.stop=4;c.pass=null;T.at(c.s,c.o)}const up=c.o.g*c.dir,small=c.W<1;let v=c.vd*(c.k==='cyclist'?clamp(1-up*7,.62,2):1),B=4;overtake(c,p,me,dt);if(c.pass)v*=1.1;v=Math.min(v,T.allowed(c.s,c.dir,c.v,3.2,2.5));
    c.hitT=Math.max(0,c.hitT-dt);if(c.react>0)c.react-=dt;else if(c.yield>0){c.yield-=dt;if((p.s-c.s)*c.dir>8)c.yield=0;v*=.62}
    // 會擋到自己的東西：玩家、摔在地上的人、前車
    const see=(s,d,vs,len,m,me_)=>{const g=(s-c.s)*c.dir-c.L/2-len;if(g<-1.2||g>75||Math.abs(d-c.d)>c.W/2+m)return;let q=safe(g,vs*c.dir,c.v);if(me_&&g>1.1)q=Math.max(q,1.7); // 要超的就是它：可以慢慢往左切出去
      if(q<v){v=q;B=9}};
    see(p.s,p.d,p.v*dir,.9,1.05,c.pass&&c.pass.q===me);for(const o of obs)see(o.s,o.d,o.v,.9,.95);
    for(const q of X.list)if(q!==c&&(q.dir===c.dir||q.stop||q.pass))see(q.s,q.d,q.v*q.dir,q.L/2,q.W/2+.1,c.pass&&c.pass.q===q);
    for(const q of X.list)if(q.rider)see(q.rider.s,q.rider.d,0,.9,.95);
    if(c.stop){v=0;B=9;if(c.stop<99&&(c.stop-=dt)<=0){c.stop=0;c.yield=9;c.react=0}}
    c.v=Math.max(0,c.v+clamp(v-c.v,-B*dt,2.2*dt));c.s+=c.v*c.dir*dt;
    const side=c.yield>0&&c.react<=0||c.stop?(small?3.75:3.15):c.pass?c.pass.d:c.lane;let dw=side*c.dir-c.d;if(Math.abs(dw)>.03)for(const q of X.list)if(q!==c&&!q.down&&Math.abs(q.s-c.s)<(q.L+c.L)/2+1.2&&(q.d-c.d)*dw>0&&Math.abs(q.d-c.d)<(q.W+c.W)/2+.35){dw=0;break} // 旁邊有車就先不橫移
    const dm=Math.min(1,c.v/4)*(c.pass?2.1:1.5)*dt;c.d+=clamp(dw*Math.min(1,dt*1.6*Math.min(1,c.v/3)),-dm,dm);c.hd=lerp(c.hd,clamp(dw*.5,-1,1)*(Math.abs(dw)>.05?1:0),Math.min(1,dt*3));
    if(c.lamp){const y=c.yield>0&&c.react<=0;for(const s of c.lamp)s.visible=blink&&(c.stop>0||y&&s.userData.r||!!c.pass&&!s.userData.r)}
    T.pos(c.s,c.d,0,_v);c.g.position.copy(_v);c.g.rotation.set(-Math.atan(up),c.o.h+(c.dir<0?Math.PI:0)-c.hd*c.dir*.07*Math.min(1,c.v/6)*(c.dir>0?1:1),small?clamp(-c.o.k*c.dir*c.v*c.v/9.8,-.4,.4):0);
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
