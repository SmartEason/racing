/* 沿路側騎：一直往外靠，找瞬間橫移（>0.12 m／步）、卡住、和看不到東西卻被擋的地方。edgeTest('scooter',8) */
window.edgeTest=(b='scooter',v=9,sg=1,dir=1)=>{const T=Track,bk=Bike.build(b,false,{}),sh=Hit.body(bk,b+(bk.av?'p':'l')),p=new Bike.Phys(b,dir>0?300:T.len-300,dir,{fall:'std'});p.shape=sh;let jump=[],hits={},cr={},t=0,stuck=0,d0=p.d,S0=p.s,ts=0;const dt=1/120;
 while((dir>0?p.s<T.len-120:p.s>120)&&t<5200){const want=sg*7,L=6+p.v*.4,q=T.pos(T.clamp(p.s+dir*L,0,T.len),T.clamp(p.d+sg*1.2,-7,7),0,new THREE.Vector3());let al=p.h-Math.atan2(q.x-p.x,q.z-p.z);al=Math.atan2(Math.sin(al),Math.cos(al));const a=p.v*p.v*2*Math.sin(al)/L,vm=Math.min(v,T.allowed(p.s,dir,p.v,4,4));d0=p.d;
  p.step({steer:T.clamp(a/Math.max(.5,p.acmd(p.v)),-1,1),thr:p.v<vm?.8:0,brk:p.v>vm+1?.4:0},dt);t+=dt;if(!p.crash&&Math.abs(p.d-d0)>.12)jump.push([p.s|0,+d0.toFixed(2),+p.d.toFixed(2)]);
  if(p.event==='hit'){const i=T.sideI(p.s),g=p.d>0?1:0,k='t'+T.side[g][i]+(T.side[g][i]?'':'e'+T.ek[g][T.edgeI(p.s)]);hits[k]=(hits[k]||0)+1}
  if(p.event==='crash'){const k=p.why;(cr[k]=cr[k]||[]).push(p.s|0);p.reset(T.clamp(p.s+dir*12,20,T.len-20));p.v=4}
  if(t-ts>4){if(Math.abs(p.s-S0)<3){stuck++;jump.push(['卡',p.s|0,+p.d.toFixed(2),'v'+p.v.toFixed(1),'e'+(p.err*57|0),'L'+(p.lean*57|0),p.why,p.crash?'C':'',S0|0]);p.reset(p.s+dir*12);p.v=4}ts=t;S0=p.s}}
 for(const k in cr)cr[k]=cr[k].length+'次 '+cr[k].slice(0,8);return{b,v,sg,dir,t:t|0,jump:jump.length,j:jump.slice(0,20).join(' | '),hits,cr,stuck}};
