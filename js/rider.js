/* 騎士骨架：真人比例網格（Microsoft Rocketbox，MIT）＋即時姿勢。
   手固定在握把、腳固定在踏板，手肘和膝蓋自動算；依傾角和彎道做側掛。
   座標：+x 是騎士左邊、+y 上、+z 前。側掛量 h：正＝往右彎 */
(function(){
const K=window.Bike,T3=THREE,V=(x,y,z)=>new T3.Vector3(x,y,z),PI=Math.PI,{clamp,lerp}=Track,AV={},E=new T3.Euler();
/* ---------- 解開素材 ---------- */
K.avatar=n=>{if(AV[n])return AV[n];const A=window.ASSETS,b=A&&A.bin[n],m=A&&A.meta[n],t=World.tx&&World.tx[n];if(!b||!m||!t||!m.bones)return null;
  const s=atob(b),u=new Uint8Array(s.length);for(let i=0;i<u.length;i++)u[i]=s.charCodeAt(i);const D=new DataView(u.buffer),N=m.n,uv=new Float32Array(N*2),p=new Float32Array(N*3),nr=new Float32Array(N*3),gl=new Uint8Array(N),si=new Uint16Array(N*4),sw=new Float32Array(N*4),w=new Float32Array(N),ix=new Uint16Array(m.i),fl=new Float32Array(N);
  const bones=m.bones.map(q=>({n:q[0],p:q[1],r:V(q[2],q[3],q[4])})),id=Object.fromEntries(bones.map((q,i)=>[q.n,i])),low=i=>/Pelvis|Thigh|Calf|Foot|Toe/.test(bones[i].n);
  for(let i=0,a=0;i<N;i++,a+=22){uv[i*2]=D.getUint16(a,true)/65535;uv[i*2+1]=D.getUint16(a+2,true)/65535;for(let e=0;e<3;e++){p[i*3+e]=D.getInt16(a+4+e*2,true)/16000;nr[i*3+e]=D.getInt8(a+10+e)/127}gl[i]=D.getUint8(a+13);let up=0,leg=0,arm=0,ft=0;
    for(let e=0;e<4;e++){const q=D.getUint8(a+14+e),k=D.getUint8(a+18+e)/255;si[i*4+e]=q;sw[i*4+e]=k;if(!k)continue;if(!low(q))up+=k;if(/Thigh|Calf|Foot|Toe/.test(bones[q].n))leg+=k;if(/Arm|Fore/.test(bones[q].n))arm+=k;if(/Foot|Toe/.test(bones[q].n))ft+=k}w[i]=up;if(ft>.5)gl[i]=2;
    /* 布料鬆緊：背後和下擺最鬆，手臂次之，前胸被風壓住 */
    const y=p[i*3+1],z=nr[i*3+2],back=clamp(.62-z*.55,.2,1);fl[i]=gl[i]||leg>.5?0:arm>.45?.5*clamp((y-1.06)/.08,0,1):clamp((1.47-y)/.2,.12,1)*back*(1+.5*clamp((1.05-y)/.13,0,1))}
  for(let i=0,a=N*22;i<m.i;i++,a+=2)ix[i]=D.getUint16(a,true);
  return AV[n]={N,uv,p,nr,gl,si,sw,w,fl,ix,body:m.body,bones,id,tip:m.tip,map:t,nm:World.tx[n+'_n']}};
/* ---------- 骨架 ---------- */
const bas=(d,n)=>{const x=d.clone().normalize(),z=n.clone().addScaledVector(x,-n.dot(x)).normalize(),y=z.clone().cross(x);return new T3.Matrix4().makeBasis(x,y,z)},M1=new T3.Matrix4(),Q1=new T3.Quaternion();
const eq=(p,r=0,y=0)=>new T3.Quaternion().setFromEuler(E.set(p,y,r,'YXZ')); // 前傾、側傾、轉向
class Rig{
  constructor(a){this.a=a;this.Q=a.bones.map(()=>new T3.Quaternion());this.P=a.bones.map(b=>b.r.clone());
    /* 綁定姿勢的方向基底：四肢用「骨頭方向＋關節軸」，手用「指節方向＋拇指方向」 */
    if(!a.rest){const r=n=>a.bones[a.id[n]].r,R=a.rest={};for(const s of['L','R']){const ab=(n,x,y,ax)=>{const d=r(y).clone().sub(r(x));R[s+n]=bas(d,ax).transpose()},an=r(s+'_Forearm').clone().sub(r(s+'_UpperArm')).cross(r(s+'_Hand').clone().sub(r(s+'_Forearm')));
      ab('ua',s+'_UpperArm',s+'_Forearm',an);ab('fa',s+'_Forearm',s+'_Hand',an);ab('th',s+'_Thigh',s+'_Calf',V(1,0,0));ab('ca',s+'_Calf',s+'_Foot',V(1,0,0));const h=r(s+'_Hand'),t=a.tip[s];R[s+'ha']=bas(V(...t.f).sub(h),V(...t.t).sub(h)).transpose()}}}
  q(n){return this.Q[this.a.id[n]]}p(n){return this.P[this.a.id[n]]}
  /* 依父骨算出位置 */
  at(n){const i=this.a.id[n],b=this.a.bones[i],f=this.a.bones[b.p];return this.P[i].copy(b.r).sub(f.r).applyQuaternion(this.Q[b.p]).add(this.P[b.p])}
  set(n,q){this.q(n).copy(q)}
  basis(n,R,d,x){M1.multiplyMatrices(bas(d,x),R);this.q(n).setFromRotationMatrix(M1)}
  /* 兩節肢體：起點已定，末端要到 tgt，關節往 pole 方向彎；回傳夾角（度） */
  limb(s,a,b,c,ka,kb,tgt,pole,flip){const A=this.at(s+a),r=n=>this.a.bones[this.a.id[s+n]].r,l1=r(a).distanceTo(r(b)),l2=r(b).distanceTo(r(c)),d=tgt.clone().sub(A),full=d.length(),L=clamp(full,Math.abs(l1-l2)+.02,(l1+l2)*.995),n=d.normalize(),x=(l1*l1-l2*l2+L*L)/(2*L),h=Math.sqrt(Math.max(0,l1*l1-x*x)),p=pole.clone().addScaledVector(n,-pole.dot(n)).normalize();
    const el=n.clone().multiplyScalar(x).addScaledVector(p,h),e2=n.clone().multiplyScalar(L).sub(el),ax=el.clone().cross(e2);if(flip)ax.negate();this.basis(s+a,this.a.rest[s+ka],el,ax);this.at(s+b);this.basis(s+b,this.a.rest[s+kb],e2,ax);this.at(s+c);this.miss=Math.max(this.miss||0,full-L);return Math.acos(clamp((l1*l1+l2*l2-L*L)/(2*l1*l2),-1,1))*180/PI}
  /* J：姿勢參數（見 POSE） */
  solve(J){const o=this.ang={};this.miss=0;this.P[0].set(...J.hip);const S=[['Pelvis',0],['Spine',.3],['Spine1',.68],['Spine2',1]],a=J.pel,b=J.chest;for(const[n,t]of S){if(t)this.at(n);this.set(n,eq(lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)))}
    this.at('Neck');this.set('Neck',eq(...[0,1,2].map(i=>lerp(b[i],J.head[i],.5))));this.at('Head');this.set('Head',eq(...J.head));
    for(const s of['L','R']){const x=s==='L'?1:-1,k=s==='L'?0:1;
      this.at(s+'_Clavicle');this.q(s+'_Clavicle').copy(this.q('Spine2')).multiply(eq(0,x*(J.shrug||0),-x*J.pro));
      const ha=J.hand[k];o['肘'+s]=Math.round(this.limb(s,'_UpperArm','_Forearm','_Hand','ua','fa',ha,V(x*J.elbow[0],J.elbow[1],J.elbow[2])));
      const f=V(x*(J.hin??-.04),J.hdn??-.24,1).applyAxisAngle(V(0,1,0),J.st||0),t=V(-x,-.35,0).applyAxisAngle(V(0,1,0),J.st||0);this.basis(s+'_Hand',this.a.rest[s+'ha'],f,t);
      /* 前臂分擔一半的手腕扭轉，袖口才不會擰成麻花 */
      const fa=this.q(s+'_Forearm'),rd=this.a.bones[this.a.id[s+'_Hand']].r.clone().sub(this.a.bones[this.a.id[s+'_Forearm']].r).normalize(),rel=Q1.copy(fa).invert().multiply(this.q(s+'_Hand')),tw=2*Math.atan2(rel.x*rd.x+rel.y*rd.y+rel.z*rd.z,rel.w),tn=Math.atan2(Math.sin(tw),Math.cos(tw));fa.multiply(new T3.Quaternion().setFromAxisAngle(rd,tn*.5));
      o['腕'+s]=Math.round(V(0,0,0).copy(rd).applyQuaternion(fa).angleTo(f)*180/PI);
      const F=J.foot[k];o['膝'+s]=Math.round(this.limb(s,'_Thigh','_Calf','_Foot','th','ca',V(...F),V(x*J.knee[k][0],J.knee[k][1],J.knee[k][2])));const fq=eq(J.toe[k][0],0,x*J.toe[k][1]);this.set(s+'_Foot',fq);this.at(s+'_Toe0');this.set(s+'_Toe0',fq);this.q(s+'_Toe0').multiply(eq(-(J.toe[k][2]||0)))}
    return this}
  /* 摔車姿勢：直接指定四肢方向 */
  free(D,sp){this.P[0].set(0,0,0);this.set('Pelvis',eq(0));for(const[n,t]of[['Spine',.5],['Spine1',1],['Spine2',1],['Neck',1],['Head',1]]){this.at(n);this.set(n,eq(sp*2*t))}
    for(const s of['L','R']){this.at(s+'_Clavicle');this.set(s+'_Clavicle',this.q('Spine2'));const A=(a,b,d)=>{const r=n=>this.a.bones[this.a.id[s+n]].r;this.at(s+a);this.q(s+a).setFromUnitVectors(r(b).clone().sub(r(a)).normalize(),V(...d).normalize())},d=D[s];A('_UpperArm','_Forearm',d[0]);A('_Forearm','_Hand',d[1]);this.at(s+'_Hand');this.set(s+'_Hand',this.q(s+'_Forearm'));A('_Thigh','_Calf',d[2]);A('_Calf','_Foot',d[3]);A('_Foot','_Toe0',[d[3][0],-.5,.85]);this.at(s+'_Toe0');this.set(s+'_Toe0',this.q(s+'_Foot'))}return this}
  /* 三個姿勢依比例混合 */
  mix(R,w){for(let i=0;i<this.Q.length;i++){let x=0,y=0,z=0,c=0;const o=R[0].Q[i];R.forEach((r,k)=>{const q=r.Q[i],g=w[k]*(q.dot(o)<0?-1:1);x+=q.x*g;y+=q.y*g;z+=q.z*g;c+=q.w*g});this.Q[i].set(x,y,z,c).normalize()}this.P[0].copy(R[0].P[0]);for(let i=1;i<this.P.length;i++)this.at(this.a.bones[i].n);return this}
  /* 三維引擎用的骨頭（攤平，不分層） */
  attach(g){this.nodes=this.a.bones.map(()=>{const b=new T3.Bone();g.add(b);return b});this.sk=new T3.Skeleton(this.nodes,this.a.bones.map(b=>new T3.Matrix4().makeTranslation(-b.r.x,-b.r.y,-b.r.z)));return this.push()}
  push(){this.nodes.forEach((b,i)=>{b.position.copy(this.P[i]);b.quaternion.copy(this.Q[i])});return this}
  /* 用處理器算出擺好姿勢的頂點（NPC、碰撞外形） */
  skin(nrm){const a=this.a,o=new Float32Array(a.N*3),v=V(),t=V(),src=nrm?a.nr:a.p;for(let i=0;i<a.N;i++){let x=0,y=0,z=0;for(let e=0;e<4;e++){const w=a.sw[i*4+e];if(!w)continue;const k=a.si[i*4+e];v.set(src[i*3],src[i*3+1],src[i*3+2]);if(!nrm)v.sub(a.bones[k].r);v.applyQuaternion(this.Q[k]);if(!nrm)v.add(this.P[k]);x+=v.x*w;y+=v.y*w;z+=v.z*w}if(nrm){t.set(x,y,z).normalize();x=t.x;y=t.y;z=t.z}o[i*3]=x;o[i*3+1]=y;o[i*3+2]=z}return o}
}
K.Rig=Rig;
/* ---------- 坐姿 ----------
   hip 髖關節；pel／chest／head＝[前傾, 側傾, 轉向]（弧度）；grip 握把；foot 腳踝；knee 膝蓋朝向；toe＝[腳尖下壓, 外八, 腳趾彎]
   hang：側掛到底的量。hip 臀部側移、drop 下沉、lean 上身側傾、turn 轉向彎內、open 內側膝蓋打開、chest 肩膀前壓
   tuck：高速時前傾多少 */
const POSE=K.POSE={
  scooter:{hip:[0,.888,-.315],pel:.02,chest:.2,head:.07,pro:.16,shrug:-.04,grip:[.255,1.038,.165],elbow:[.75,-1,-.45],foot:[.135,.443,.03],knee:[.2,1,.8],toe:[0,.12,0],tuck:.16,hang:{hip:.105,drop:.02,lean:.24,turn:.2,open:1,chest:.12,slide:0}},
  street:{hip:[0,.93,-.31],pel:.2,chest:.42,head:.1,pro:.2,shrug:-.04,grip:[.34,1.08,.34],elbow:[1,-.75,-.25],foot:[.185,.535,-.335],knee:[.18,.6,1],toe:[.3,.1,.3],tuck:.22,hang:{hip:.115,drop:.035,lean:.2,turn:.3,open:1.15,chest:.26,slide:.01}},
  sport:{hip:[0,.925,-.30],pel:.5,chest:.8,head:.2,pro:.28,shrug:.05,grip:[.27,.92,.38],elbow:[.8,-.8,-.35],foot:[.185,.545,-.375],knee:[.16,.35,1],toe:[.42,.1,.42],tuck:.2,hang:{hip:.16,drop:.05,lean:.22,turn:.2,open:1.35,chest:.1,slide:.01}},
  cycle:{hip:[0,.965,-.2],pel:.42,chest:.72,head:.16,pro:.2,shrug:0,grip:[.2,.955,.45],elbow:[.7,-1,-.2],foot:[.1,.5,-.02],footR:[.1,.27,-.08],knee:[.08,.6,1],toe:[.25,.03,.2],tuck:0,hang:{hip:0,drop:0,lean:0,turn:0,open:0,chest:0,slide:0}}};
/* hu 上身、hl 下身的側掛量（-1～1）；lean 車身傾角；tk 前傾 0～1；bk 煞車；st 龍頭角度；c 龍頭軸心 */
const sm=x=>x*x*(3-2*x);
K.riderPose=(k,o={})=>{const B=POSE[k],H=B.hang,hu=o.hu||0,hl=o.hl||0,au=Math.abs(hu),al=Math.abs(hl),ins=hl>0?1:0,lean=o.lean||0,tk=B.tuck*(o.tk||0)-.1*(o.bk||0),sc=k==='scooter',st=o.st||0,c=o.c;
  const kn=[0,1].map(i=>{const t=i===ins?sm(Math.min(1,al*1.05))*H.open:0,u=i!==ins?al:0;return[lerp(B.knee[0],1.5,t*.72)-u*.16,lerp(B.knee[1],.12,Math.min(1,t*.8)),B.knee[2]*(1-.28*t)]});
  const ft=[0,1].map(i=>{const x=i?-1:1,f=i&&B.footR||B.foot,t=i===ins?al:0;return[x*(f[0]+t*H.slide),f[1],f[2]]});
  const hd=[1,-1].map(x=>{const g=V(x*B.grip[0],B.grip[1],B.grip[2]);if(c)g.sub(c).applyAxisAngle(V(0,1,0),st).add(c);return g.add(V(-x*.008,.04,-.085).applyAxisAngle(V(0,1,0),st))});
  return{hip:[-hl*H.hip,B.hip[1]-al*H.drop,B.hip[2]-Math.max(0,tk)*.12],pel:[B.pel+tk*.45,hl*H.lean*.45,-hl*.1],chest:[B.chest+tk+au*H.chest+(o.wh||0)*.35,hu*H.lean,-hu*H.turn],head:[B.head+tk*.25+(o.wh||0)*.75,hu*H.lean*.35-lean*.42,-hu*(H.turn+.24)],
    pro:B.pro,shrug:B.shrug,hand:hd,st,elbow:B.elbow,foot:ft,knee:kn,toe:[0,1].map(i=>[B.toe[0],B.toe[1]+(i===ins?al*.42:0),B.toe[2]])}};
/* ---------- 網格 ---------- */
/* jk 外套染色；part：'body'／'arms'／'all'；沒給姿勢就是綁定姿勢（交給骨架） */
const attr=(a,part,jk)=>{const g=new T3.BufferGeometry(),c=new Float32Array(a.N*3),C=new T3.Color(jk);for(let i=0;i<a.N;i++){if(a.gl[i]){c.fill(a.gl[i]===2?.13:.055,i*3,i*3+3);continue}const u=a.w[i];c[i*3]=1+(C.r-1)*u;c[i*3+1]=1+(C.g-1)*u;c[i*3+2]=1+(C.b-1)*u} // 手套、車靴染深色
  g.setAttribute('uv',new T3.BufferAttribute(a.uv,2));g.setAttribute('color',new T3.BufferAttribute(c,3));g.setIndex(new T3.BufferAttribute(part==='body'?a.ix.subarray(0,a.body):part==='arms'?a.ix.subarray(a.body):a.ix,1));return g};
const NP={};
K.avGeo=(a,pose,part,jk)=>{const g=attr(a,part,jk),r=NP[pose]=NP[pose]||{},m=r[a.N]||(r[a.N]=(()=>{const q=new Rig(a).solve(K.riderPose(pose));return{p:q.skin(),n:q.skin(1)}})());g.setAttribute('position',new T3.BufferAttribute(m.p,3));g.setAttribute('normal',new T3.BufferAttribute(m.n,3));return g};
K.avSkin=(a,part,jk,mat,rig)=>{const g=attr(a,part,jk);g.setAttribute('position',new T3.BufferAttribute(a.p,3));g.setAttribute('normal',new T3.BufferAttribute(a.nr,3));g.setAttribute('skinIndex',new T3.BufferAttribute(a.si,4));g.setAttribute('skinWeight',new T3.BufferAttribute(a.sw,4));g.setAttribute('flap',new T3.BufferAttribute(a.fl,1));const q=new T3.SkinnedMesh(g,mat);q.bind(rig.sk,new T3.Matrix4());q.frustumCulled=false;return q};
/* 安全帽中心：跟著頭轉 */
const HO=V(0,.088,.028);K.headAt=(rig,o)=>{o.quaternion.copy(rig.q('Head'));o.position.copy(HO).applyQuaternion(o.quaternion).add(rig.p('Head'));return o};
const HP={};K.npcHead=k=>{if(HP[k])return HP[k];const a=K.avatar('rider10');if(!a)return null;const o=K.headAt(new Rig(a).solve(K.riderPose(k)),new T3.Object3D());return HP[k]=[o.position.y,o.position.z]};
/* ---------- 每格更新 ---------- */
const near=(a,b,r,dt)=>lerp(a,b,1-Math.exp(-r*dt));
/* 側掛目標：車身傾角為主，前方彎道的彎度先帶一點；慢速不掛 */
K.hangOf=(lean,pre,v)=>{const g=clamp((v-4)/5,0,1);return clamp((Math.sign(lean)*Math.pow(Math.min(1,Math.abs(lean)/.76),1.15)*.84+clamp((pre||0)/.7,-1,1)*.24)*g,-1,1)};
K.poseRider=(b,st,dt)=>{const R=b.ride||(b.ride={hu:0,hl:0,tk:0,bk:0,wind:0,ph:0}),t=st.hang??K.hangOf(st.lean,st.pre,st.v);R.hu=near(R.hu,t,6.5,dt);R.hl=near(R.hl,t,4.2,dt); // 頭和肩膀先進彎，臀部隨後
  R.tk=near(R.tk,clamp((st.v-9)/22,0,1),2,dt);R.bk=near(R.bk,st.brk||0,5,dt);
  if(!b.rig){const h=b.type==='sport'?.42:.32;b.up.rotation.z=R.hu*h;b.up.position.x=b.J.hip.x-R.hl*(b.type==='sport'?.13:.08);b.head.rotation.z=-st.lean*.5;b.head.rotation.y=-R.hu*.4;b.up.rotation.x=(b.type==='scooter'?0:R.tk*.16)-R.bk*.1;return}
  b.rig.solve(K.riderPose(b.type,{hu:R.hu,hl:R.hl,lean:st.lean,tk:R.tk,bk:R.bk,wh:st.wh,st:b.steer.rotation.y,c:b.steer.position})).push();K.headAt(b.rig,b.head);
  const w=clamp((st.v-3)/24,0,1);R.wind=near(R.wind,w,3,dt);R.ph=(R.ph+dt*(7+34*R.wind))%(PI*200);if(b.cloth)b.cloth.value.set(R.wind,R.ph,b.loose,0)};
/* ---------- 摔車時的騎士 ---------- */
const FREE={air1:{L:[[.8,.45,.35],[.55,.75,.35],[.28,-.7,.6],[.12,-.9,-.45]],R:[[-.75,-.1,-.6],[-.75,.15,.35],[-.25,-.95,-.2],[-.1,-.8,-.65]]},air2:{L:[[.75,-.15,-.55],[.7,.25,.3],[.25,-.95,-.25],[.1,-.75,-.7]],R:[[-.8,.5,.3],[-.5,.8,.4],[-.3,-.72,.55],[-.12,-.95,-.35]]},lie:{L:[[.86,-.3,.05],[.82,-.05,.25],[.2,-1,.03],[.16,-1,-.06]],R:[[-.7,.45,.05],[-.35,.8,.2],[-.24,-1,.08],[-.12,-.95,-.3]]}};
K.freeRigs=a=>a.free||(a.free=['air1','air2','lie'].map(k=>new Rig(a).free(FREE[k],k==='lie'?0:.12)));
})();
