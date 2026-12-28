/* 機車規格 + 模型 + 騎士姿態（物理在 physics.js） */
(function(){
const K=window.Bike={};const T=Track,{clamp,lerp,sstep}=T;const G=9.81;
K.SPECS={
 scooter:{name:'白牌速克達',cc:'125 c.c.',plate:['MKR-1360','#f4f4f0','#111'],mass:195,power:9.2e3,top:112,mu:1.02,wf:.42,hl:.41,agile:1.25,brake:8.2,lean:46,gears:0,idle:1700,red:9000,cyl:1,desc:'好上手、轉向輕快，上坡要靠慣性',bars:[.32,.95,.7],body:'#e9ecef',acc:'#d8342b'},
 street:{name:'黃牌街車',cc:'400 c.c.',plate:['LGA-136','#f0c21c','#111'],mass:245,power:31e3,top:172,mu:1.12,wf:.48,hl:.43,agile:1.0,brake:9.6,lean:51,gears:[2.9,2.05,1.6,1.32,1.12,.98],idle:1400,red:10800,cyl:2,desc:'出力均衡，136 的萬用解',bars:[.66,.78,.82],body:'#1f5fa8',acc:'#f2f2ee'},
 sport:{name:'紅牌仿賽',cc:'600 c.c.',plate:['ZR-0136','#c8231d','#fff'],mass:262,power:80e3,top:240,mu:1.2,wf:.5,hl:.43,agile:.86,brake:10.4,lean:55,gears:[2.6,2.0,1.65,1.42,1.26,1.13],idle:1500,red:14500,cyl:4,desc:'直線猛、極限高，出彎要溫柔',bars:[1,.62,1],body:'#c81f25',acc:'#16181c'}};
/* ---------- 模型 ---------- */
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
function extr(pts,w,bev=.03,seg=3){const c=new THREE.CatmullRomCurve3(pts.map(p=>V(p[0],p[1],0)),true,'catmullrom',.35).getPoints(pts.length*6),s=new THREE.Shape(c.map(p=>new THREE.Vector2(p.x,p.y)));const g=new THREE.ExtrudeGeometry(s,{depth:Math.max(.001,w-2*bev),bevelEnabled:true,bevelSize:bev,bevelThickness:bev,bevelSegments:seg,curveSegments:8});g.translate(0,0,-(w-2*bev)/2);g.rotateY(-Math.PI/2);return g}
function limb(a,b,r0,r1,mat,p){const d=b.clone().sub(a),L=d.length(),g=new THREE.CapsuleGeometry(1,1,5,10);const P=g.attributes.position;for(let i=0;i<P.count;i++){let y=P.getY(i),t=y>0?1:0;const r=lerp(r0,r1,t);P.setXYZ(i,P.getX(i)*r,t?L+(y-.5)*r:(y+.5)*r,P.getZ(i)*r)}g.computeVertexNormals();const m=new THREE.Mesh(g,mat);m.position.copy(a);m.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());m.castShadow=true;p.add(m);return m}
/* 同一個可動部位裡、同材質的零件合成一塊，減少繪圖指令 */
function merge(g){const by=new Map();for(const q of g.children)if(q.isMesh&&!q.material.map){let a=by.get(q.material);if(!a)by.set(q.material,a=[]);a.push(q)}
  for(const[mat,a]of by){if(a.length<2)continue;const P=[],N=[],I=[],v=V(0,0,0),n3=new THREE.Matrix3();for(const q of a){q.updateMatrix();n3.getNormalMatrix(q.matrix);const p=q.geometry.attributes.position,n=q.geometry.attributes.normal,b=P.length/3;for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(q.matrix);P.push(v.x,v.y,v.z);v.fromBufferAttribute(n,i).applyMatrix3(n3).normalize();N.push(v.x,v.y,v.z)}const x=q.geometry.index;if(x)for(let i=0;i<x.count;i++)I.push(b+x.getX(i));else for(let i=0;i<p.count;i++)I.push(b+i);g.remove(q);q.geometry.dispose()}
    const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(P,3));G.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));G.setIndex(I);const m=new THREE.Mesh(G,mat);m.castShadow=a[0].castShadow;g.add(m)}}
K.build=function(type,ghost,skin={}){const sp=K.SPECS[type],root=new THREE.Group(),lean=new THREE.Group(),body=new THREE.Group();root.add(lean);lean.add(body);root.rotation.order='YXZ';
  const mk=(c,r=.4,m=.1,o={})=>{const q=W_fog(new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m,envMap:World.env,envMapIntensity:.8,...o}));if(ghost){q.transparent=true;q.opacity=.32;q.depthWrite=false}return q};
  const W_fog=World.fog;const pt=skin.paint,hm=skin.helm,paint=mk(pt?pt.color:sp.body,pt?pt.rough:.24,pt?pt.metal:.15),acc=mk(sp.acc,.3,.1),blk=mk('#15171a',.62,.1),met=mk('#8f959b',.32,.85),tire=mk('#111214',.92,0),disc=mk('#c4c8cc',.3,.9),glass=mk('#1a2630',.08,.3,{transparent:true,opacity:.55}),seat=mk('#1a1a1c',.85,0);
  const add=(g,m,x=0,y=0,z=0,p=body)=>{const q=new THREE.Mesh(g,m);q.position.set(x,y,z);q.castShadow=!ghost;p.add(q);return q};
  const cyl=(a,b,r,m,p=body)=>limb(a,b,r,r,m,p);
  const sc=type==='scooter',sport=type==='sport',wr=sc?.255:.305,tw=sc?.055:sport?.07:.062,fz=sc?.66:.72,rz=sc?-.62:-.68;
  const wheel=(z,p,w)=>{const g=new THREE.Group();g.position.set(0,wr,z);const t=add(new THREE.TorusGeometry(wr-w*.8,w,12,30),tire,0,0,0,g);t.rotation.y=Math.PI/2;t.scale.set(1,1,1.1);const r=add(new THREE.TorusGeometry(wr-w*1.75,.018,8,28),sport?acc:met,0,0,0,g);r.rotation.y=Math.PI/2;for(let i=0;i<5;i++){const a=i/5*6.283;for(const s of[-.02,.02])limb(V(0,0,0),V(s,Math.cos(a)*(wr-w*1.8),Math.sin(a)*(wr-w*1.8)),.016,.011,blk,g)}const d=add(new THREE.CylinderGeometry(wr*.52,wr*.52,.008,24),disc,.055,0,0,g);d.rotation.z=Math.PI/2;const h=add(new THREE.CylinderGeometry(.045,.045,.15,12),met,0,0,0,g);h.rotation.z=Math.PI/2;p.add(g);return g};
  const steer=new THREE.Group(),headP=sc?V(0,.95,.42):V(0,.88,.42);steer.position.copy(headP);const rake=.42;body.add(steer);
  const fw=wheel(fz-headP.z,steer,tw);fw.position.y=wr-headP.y;const rw=wheel(rz,body,sc?.06:sport?.09:.075);
  for(const x of[-.095,.095]){cyl(V(x,.04,-.02),V(x,-.38,(fz-headP.z)*.66),.026,sport||!sc?mk('#c9a64a',.3,.8):met,steer);cyl(V(x,-.34,(fz-headP.z)*.58),V(x,wr-headP.y,fz-headP.z),.034,blk,steer)}
  add(extr([[-.22,.0],[-.15,.14],[.05,.2],[.22,.1],[.2,.06],[.04,.14],[-.12,.08]],.15,.02),sc?paint:sport?paint:blk,0,wr-headP.y+wr*.72-.05,fz-headP.z,steer);
  const lampM=new THREE.MeshBasicMaterial({color:'#fff6df'}),tailM=new THREE.MeshBasicMaterial({color:'#7a0f0c'});if(ghost){lampM.transparent=tailM.transparent=true;lampM.opacity=tailM.opacity=.3}
  let J; // 騎士關節
  if(sc){
    add(extr([[.5,.98],[.42,1.02],[.3,.9],[.2,.42],[.1,.3],[-.2,.3],[-.2,.24],[.16,.22],[.34,.34],[.52,.7]],.36,.05),paint);
    add(extr([[-.12,.32],[-.16,.62],[-.3,.7],[-.78,.8],[-.92,.76],[-.8,.56],[-.5,.42],[-.34,.3]],.3,.06),paint);
    add(extr([[-.12,.7],[-.2,.78],[-.45,.78],[-.6,.86],[-.86,.86],[-.86,.8],[-.5,.71]],.28,.03),seat);
    add(extr([[-.5,.5],[-.76,.7],[-.86,.7],[-.7,.52]],.32,.02),acc);
    add(extr([[-.18,.18],[-.1,.32],[-.5,.36],[-.8,.3],[-.8,.2],[-.5,.16]],.17,.03),blk,.03);
    add(new THREE.SphereGeometry(.13,18,12),paint,0,1.06,.38).scale.set(1.35,.75,.8);
    add(new THREE.SphereGeometry(.09,16,10),lampM,0,.86,.5).scale.set(1.25,.7,.5);
    limb(V(-.17,.34,-.45),V(-.2,.42,-.86),.055,.07,met,body);limb(V(-.21,.43,-.6),V(-.22,.45,-.8),.055,.055,blk,body);
    J={hip:V(0,.86,-.36),chest:V(0,1.34,-.2),hand:V(.31,1.05,.3),foot:V(.13,.31,.12),knee:V(.17,.74,.06),head:V(0,1.62,-.12)};
    add(new THREE.BoxGeometry(.16,.05,.03),tailM,0,.7,-.92)}
  else{
    // 車架/引擎/搖臂
    for(const x of[-.12,.12]){cyl(V(x*.6,.84,.36),V(x,.5,-.26),.026,sport?blk:mk(sp.acc==='#f2f2ee'?'#c9302b':sp.acc,.4,.3));cyl(V(x,.46,-.24),V(x*.95,wr,rz),.034,met);cyl(V(x,.64,-.2),V(x*.7,.86,-.66),.016,blk)}
    add(extr([[-.26,.36],[-.28,.52],[-.05,.6],[.14,.72],[.27,.66],[.24,.42],[.12,.28],[-.14,.26]],.3,.04),met);
    for(let i=0;i<4;i++)add(new THREE.BoxGeometry(.27,.012,.2),blk,0,.5+i*.045,.14+i*.012);
    add(new THREE.BoxGeometry(.3,.3,.03),blk,0,.58,.34).rotation.x=-.25;
    // 油箱
    const tank=add(extr([[-.14,.72],[-.12,.86],[.02,.98],[.2,1.0],[.34,.92],[.36,.78],[.1,.7]],.3,.08,5),paint);
    // 坐墊與尾殼
    add(extr([[-.12,.74],[-.14,.8],[-.36,.79],[-.5,.84],[-.5,.77],[-.3,.72]],.24,.03),seat);
    add(extr([[-.42,.74],[-.5,.86],[-.7,.93],[-.9,.95],[-.88,.9],[-.66,.8]],.19,.035),paint);
    add(new THREE.BoxGeometry(.13,.03,.03),tailM,0,.9,-.905);cyl(V(0,.84,-.8),V(0,.62,-.98),.012,blk);
    if(sport){
      add(extr([[.3,.94],[.5,1.04],[.72,.9],[.8,.76],[.66,.6],[.52,.44],[.34,.3],[-.12,.23],[-.2,.29],[.02,.42],[.18,.56],[.22,.76]],.4,.09,5),paint);
      add(extr([[.38,.78],[.5,.84],[.6,.7],[.4,.5],[.2,.46],[.26,.6]],.415,.02),acc);
      add(extr([[.34,1.0],[.4,1.17],[.5,1.15],[.7,.97],[.66,.93],[.48,1.03]],.26,.05),glass);
      for(const x of[-.09,.09])add(new THREE.SphereGeometry(.05,14,10),lampM,x,.8,.755).scale.set(1.35,.42,.6);
      limb(V(-.13,.42,-.3),V(-.2,.52,-.78),.05,.065,met,body);
      J={hip:V(0,.9,-.36),chest:V(0,1.2,.04),hand:V(.27,.92,.38),foot:V(.17,.43,-.4),knee:V(.24,.72,.02),head:V(0,1.38,.24)};
    }else{
      const h=add(new THREE.SphereGeometry(.105,20,14),blk,0,.93,.52);h.scale.z=.8;add(new THREE.CircleGeometry(.09,24),lampM,0,.93,.607);
      add(extr([[.34,1.0],[.42,1.08],[.56,1.03],[.6,.98],[.48,.98]],.2,.03),acc);
      add(extr([[.02,.72],[.12,.8],[.34,.78],[.44,.62],[.3,.56],[.14,.62]],.36,.03),acc);
      limb(V(-.13,.36,-.1),V(-.19,.42,-.55),.045,.07,met,body);
      J={hip:V(0,.9,-.34),chest:V(0,1.32,-.08),hand:V(.34,1.08,.34),foot:V(.17,.4,-.24),knee:V(.23,.76,.08),head:V(0,1.56,.06)}}
    }
  // 把手、後照鏡、車牌
  for(const x of[-1,1]){const h=J.hand,a=V(x*h.x*.2,h.y-headP.y-.01,h.z-headP.z+.06);limb(a,V(x*h.x*1.12,h.y-headP.y,h.z-headP.z),.013,.018,blk,steer);if(!ghost){const m=V(x*(h.x*.95+.03),h.y-headP.y+(sport?.2:.24),h.z-headP.z+(sport?.24:.05));limb(V(x*h.x*.75,h.y-headP.y,h.z-headP.z+.02),m,.007,.007,blk,steer);const q=add(new THREE.SphereGeometry(.06,12,8),blk,m.x,m.y,m.z,steer);q.scale.set(1.3,.8,.35)}}
  if(!ghost){const p=new THREE.Mesh(new THREE.PlaneGeometry(.23,.115),World.fog(new THREE.MeshLambertMaterial({map:Tex.plate(skin.plate||sp.plate[0],sp.plate[1],sp.plate[2]),emissive:'#222'})));p.position.set(0,sc?.56:.63,sc?-.93:-.995);p.rotation.set(.25,Math.PI,0,'YXZ');body.add(p)}
  // 騎士
  const rider=new THREE.Group();body.add(rider);const jac=mk(type==='scooter'?'#2f3b4a':type==='street'?'#23262b':'#b71f24',.6,.05),jac2=mk(type==='sport'?'#efefec':'#d9a528',.55,.05),pant=mk('#1d2026',.75,0),glove=mk('#0f1012',.7,0),helm=mk(hm?hm.color:type==='street'?'#e0762a':'#f2f2ef',hm?hm.rough:.16,hm?hm.metal:.1),visor=mk('#0a0d12',.05,.6);
  const up=new THREE.Group();up.position.copy(J.hip);rider.add(up);const L=p=>p.clone().sub(J.hip);
  const chest=L(J.chest);limb(V(0,.02,0),chest,.155,.185,jac,up).scale.set(1.12,1,.86);
  const strip=limb(V(0,.1,-.03).lerp(chest,.35),chest.clone().add(V(0,-.02,-.05)),.1,.135,jac2,up);strip.scale.set(.85,1,1.16);
  if(sport){const hump=add(new THREE.SphereGeometry(.09,12,10),jac,chest.x,chest.y+.06,chest.z-.13,up);hump.scale.set(.9,.8,1.5)}
  const arms=new THREE.Group();up.add(arms);
  for(const x of[-1,1]){const sh=chest.clone().add(V(x*.185,.02,.02)),ha=L(V(x*J.hand.x,J.hand.y+.03,J.hand.z)),el=sh.clone().lerp(ha,.5).add(V(x*.09,-.07,-.05));limb(sh,el,.068,.052,jac,arms);limb(el,ha,.05,.038,jac,arms);add(new THREE.SphereGeometry(.05,10,8),glove,ha.x,ha.y,ha.z,arms).scale.set(1.2,.85,1.1);
    const hp=V(x*.1,J.hip.y,J.hip.z+.02),kn=V(x*J.knee.x,J.knee.y,J.knee.z),ft=V(x*J.foot.x,J.foot.y,J.foot.z);limb(hp,kn,.098,.068,pant,rider);limb(kn,ft,.064,.045,pant,rider);add(new THREE.SphereGeometry(.06,10,8),glove,ft.x,ft.y-.03,ft.z+.05,rider).scale.set(.8,.7,1.9)}
  const head=new THREE.Group();const hp=L(J.head);head.position.copy(hp);up.add(head);add(new THREE.SphereGeometry(.145,24,18),helm,0,0,0,head).scale.set(.94,1.02,1.1);const vz=add(new THREE.SphereGeometry(.137,24,12,Math.PI*.18,Math.PI*.64,Math.PI*.36,Math.PI*.25),visor,0,.005,.026,head);vz.scale.set(.98,1.05,1.1);
  add(new THREE.BoxGeometry(.03,.03,.2),jac2,0,.143,-.02,head);
  for(const g of[steer,fw,rw,body,rider,up,arms,head])merge(g);
  return{root,lean,body,steer,fw,rw,wr,rider,up,arms,head,lampM,tailM,J,spec:sp,type,eye:J.head.clone().add(V(0,.03,.1))}};
/* 套用姿態 */
K.pose=function(b,st,dt){b.root.position.set(st.x,st.y,st.z);b.root.rotation.set(-st.slope,st.h+(st.yaw||0),0);
  b.lean.rotation.z=st.lean;b.body.rotation.x=st.pitch||0;b.body.position.y=-(Math.abs(st.pitch||0))*.12+(st.bump||0);
  b.steer.rotation.y=clamp(-(st.lean)*.16-(st.steerVis||0)*.18,-.4,.4);const w=st.v/b.wr*dt;b.fw.rotation.x+=w;b.rw.rotation.x+=w;
  const hang=b.type==='sport'?.32:b.type==='street'?.2:.1;b.up.rotation.z=lerp(b.up.rotation.z,st.lean*hang,Math.min(1,dt*7));b.up.position.x=lerp(b.up.position.x,b.J.hip.x-st.lean*(b.type==='sport'?.13:.05),Math.min(1,dt*7));b.head.rotation.z=-st.lean*.55;b.head.rotation.y=-st.lean*.35;
  b.up.rotation.x=lerp(b.up.rotation.x,b.type==='scooter'?0:clamp(st.v/60,0,.35)*.5-(st.brk||0)*.12,Math.min(1,dt*4));
  b.tailM.color.set(st.brk>.05?'#ff2a1c':'#8a120e')};
})();
