/* 對向/同向車流 */
(function(){
const X=window.Traffic={list:[],on:true};const T=Track,{clamp,lerp}=T;let scene,_v=new THREE.Vector3();
const KIND={truck:{L:4.7,W:1.75,v:11.5},car:{L:4.3,W:1.78,v:13},suv:{L:4.6,W:1.86,v:12.5},moped:{L:1.8,W:.7,v:10.5},cyclist:{L:1.7,W:.5,v:5}};
const POOL=['truck','truck','car','car','car','suv','moped','moped','cyclist','cyclist','cyclist'];
function model(k,r){const g=new THREE.Group(),B=new World.Batch(),M=World.M4,P=World.mats.plain,b=World.BOX,cy=World.CYL;const bx=(x,y,z,sx,sy,sz,c,rx=0)=>B.add(b,P,M(x,y,z,0,sx,sy,sz,rx),c),wh=(x,z,q,w=.2)=>B.add(cy,P,M(x,q,z,0,q,w,q,0,Math.PI/2),'#17181a');
  const dark='#1c262c';
  if(k==='truck'){const c='#2b62b0';bx(0,.95,1.45,1.6,.75,1.5,c);bx(0,1.6,1.3,1.5,.65,1.15,dark);bx(0,1.95,1.25,1.52,.1,1.2,c);bx(0,.72,-.9,1.7,.12,3,'#3b4146');for(const x of[-.83,.83])bx(x,.98,-.9,.06,.45,3,c);bx(0,.98,-2.38,1.7,.45,.06,c);bx(0,.55,0,1.2,.25,4.2,'#26292c');bx(0,.5,2.22,1.62,.25,.12,'#d5d7d8');if(r>.4){for(let i=0;i<7;i++)bx(-.55+(i%3)*.55,1.1+(i/3|0)*.34,-1.8+(i%4)*.6,.5,.34,.55,['#c98f3b','#5f8a3a','#d9d2bd'][i%3])}for(const x of[-.72,.72]){wh(x,1.45,.3);wh(x,-1.5,.3)}}
  else if(k==='car'||k==='suv'){const c=['#e8e9ea','#8e9499','#2a2d31','#a9242a','#2f4a6b'][r*5|0],h=k==='suv'?.18:0;bx(0,.68+h,0,1.74,.52+h*.6,4.25,c);bx(0,1.16+h*1.4,-.2,1.5,.5+h*.4,2.2,dark);bx(0,1.42+h*1.7,-.25,1.42,.07,1.85,c);bx(0,.98+h,1.35,1.6,.12,1.2,c,.1);bx(0,.45,2.12,1.7,.22,.1,'#33373a');bx(0,.45,-2.12,1.7,.22,.1,'#33373a');for(const x of[-.76,.76]){wh(x,1.32,.32+h*.2);wh(x,-1.32,.32+h*.2)}for(const x of[-.65,.65]){bx(x,.8+h,2.13,.32,.13,.04,'#f7f4e4');bx(x,.8+h,-2.13,.32,.13,.04,'#a81a16')}}
  else{const cyc=k==='cyclist',c=cyc?['#e0402f','#2e9e63','#e8a51f','#2f6fd0'][r*4|0]:['#5b6b7a','#7d5a4c','#38485a'][r*3|0],w=cyc?.34:.25;for(const z of[.52,-.52])B.add(new THREE.TorusGeometry(w,cyc?.018:.06,6,20),P,M(0,w,z,Math.PI/2),'#16171a');
    if(cyc){bx(0,.62,.1,.04,.04,.75,'#d8d8d8',-.35);bx(0,.55,-.2,.04,.55,.04,'#d8d8d8',-.25);bx(0,.95,.48,.42,.03,.04,'#222');bx(0,1.18,.02,.34,.24,.62,c,-.62);B.add(new THREE.SphereGeometry(.13,10,8),P,M(0,1.5,.36,0,1,.95,1.25),'#f4f4f0')}
    else{bx(0,.55,0,.32,.3,1.05,r>.5?'#b8322a':'#dfe3e4');bx(0,.8,.52,.34,.55,.16,r>.5?'#b8322a':'#dfe3e4',-.3);bx(0,.76,-.3,.28,.12,.62,'#1b1b1d');bx(0,1.15,-.22,.42,.62,.28,c);bx(0,1.0,.42,.6,.04,.05,'#222');B.add(new THREE.SphereGeometry(.17,12,10),P,M(0,1.62,-.18),r>.5?'#f0f0ea':'#29405e')}
    for(const x of[-1,1]){bx(x*.2,1.08,.25,.08,.08,.5,cyc?'#d9a884':c,.15);bx(x*.12,.72,-.02,.13,.13,.5,'#22252b',cyc?1:.1);bx(x*.12,.42,.16,.1,.42,.1,cyc?'#d9a884':'#22252b')}}
  B.build(g);
  if(World.time.night){const s=k==='moped'||k==='cyclist',hz=KIND[k].L/2+.05;for(const x of s?[0]:[-.62,.62]){const a=new THREE.Sprite(new THREE.SpriteMaterial({map:World.mats.lampG.map,color:'#fff1cf',blending:THREE.AdditiveBlending,depthWrite:false}));a.position.set(x,.85,hz);a.scale.setScalar(s?.9:1.8);g.add(a);const z=new THREE.Sprite(new THREE.SpriteMaterial({map:World.mats.lampG.map,color:'#ff2a1c',blending:THREE.AdditiveBlending,depthWrite:false}));z.position.set(x,.85,-hz);z.scale.setScalar(.7);g.add(z)}}
  return g}
X.init=sc=>{scene=sc};
X.clear=()=>{for(const c of X.list)kill(c);X.list=[]};
function kill(c){scene.remove(c.g);c.g.traverse(q=>{if(q.isMesh)q.geometry.dispose()})}
X.update=function(p,dt,range,level){const dir=p.dir;
  const want=X.on?level:0;
  if(X.list.length<want&&Math.random()<dt*1.6){const on=Math.random()<.68,k=POOL[Math.random()*POOL.length|0];const s=p.s+dir*(230+Math.random()*190);const cd=on?-dir:dir;if(s>range[0]&&s<range[1]&&!X.list.some(c=>Math.abs(c.s-s)<28)){const g=model(k,Math.random());g.rotation.order='YXZ';scene.add(g);X.list.push({k,g,s,dir:cd,d:1.9*cd,v:KIND[k].v,...{L:KIND[k].L,W:KIND[k].W},o:{}})}}
  for(let i=X.list.length-1;i>=0;i--){const c=X.list[i];T.at(c.s,c.o);const up=c.o.g*c.dir;let v=KIND[c.k].v*(c.k==='cyclist'?clamp(1-up*7,.62,2):1);v=Math.min(v,T.allowed(c.s,c.dir,c.v,3.2,2.5));
    const rel=(p.s-c.s)*c.dir;if(c.dir===dir&&rel<0&&rel>-42)c.pull=1;else if(rel>8)c.pull=0;
    for(const q of X.list)if(q!==c&&q.dir===c.dir){const g=(q.s-c.s)*c.dir;if(g>0&&g<12)v=Math.min(v,q.v*.9)}
    c.v=lerp(c.v,v,Math.min(1,dt*2));c.s+=c.v*c.dir*dt;const small=c.W<1;c.d=lerp(c.d,(small?2.9:c.pull?2.75:1.95)*c.dir,Math.min(1,dt*1.1));
    T.pos(c.s,c.d,0,_v);c.g.position.copy(_v);c.g.rotation.set(-Math.atan(up),c.o.h+(c.dir<0?Math.PI:0),small?clamp(-c.o.k*c.dir*c.v*c.v/9.8,-.4,.4)*-1*-1:0);
    if((c.s-p.s)*dir<-90||Math.abs(c.s-p.s)>480||c.s<6||c.s>T.len-6){kill(c);X.list.splice(i,1)}}};
/* 碰撞：回傳 {hit,rel,c} 或 null */
X.check=function(p){for(const c of X.list){if(Math.abs(c.s-p.s)<c.L/2+.85&&Math.abs(c.d-p.d)<c.W/2+.3)return{hit:1,rel:Math.abs(p.v-(c.dir===p.dir?1:-1)*c.v),c}}return null};
})();
