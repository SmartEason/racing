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
