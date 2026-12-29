/* 物理測試：在遊戲頁主控台載入，呼叫 simAll() */
(()=>{const CS=[['sprint',11150,14822],['climb',6790,14822],['full',262,14822],['down',14800,11150],['guoxing',14860,26060]];
const S=1/120;
window.simCourse=(b,[n,a,e],opt,skill=.8,mod)=>{const dir=e>a?1:-1,p=new Bike.Phys(b,a,dir,opt);p.shape=opt?.shape;let t=0,hit=0,cr={},mv=0,ml=0,nan=false;while((e-p.s)*dir>0&&t<1500){let i=Bike.ai(p,skill);if(mod)i=mod(i,p,t);p.step(i,S);t+=S;if(p.event==='hit')hit++;if(p.event==='crash'){cr[p.why]=(cr[p.why]||0)+1;p.reset(p.s);t+=2.3}mv=Math.max(mv,p.v*3.6);ml=Math.max(ml,Math.abs(p.lean)*57.3);if(!isFinite(p.x+p.v)){nan=true;break}}return`${b} ${n} ${t.toFixed(0)}s 均速${Math.round(Math.abs(e-a)/t*3.6)} 極速${Math.round(mv)} 傾角${Math.round(ml)} 擦${hit} 摔${JSON.stringify(cr)}${nan?' NaN!':''}`};
window.simAll=(opt,skill)=>{const o=[];for(const b in Bike.SPECS)for(const c of CS)o.push(simCourse(b,c,opt,skill));return o};
/* 直線煞停：在最直最平的一段 */
let S0=0;{let best=1e9;for(let s=300;s<Track.len-500;s+=30){let k=0;for(let d=0;d<240;d+=6){const q=Track.at(s+d,{});k+=Math.abs(q.k)*300+Math.abs(q.g)*20}if(k<best){best=k;S0=s}}}
window.brakeTest=(b,opt,inp,v0=80/3.6,lean=0)=>{const p=new Bike.Phys(b,S0,1,opt);p.v=v0;p.gear=b==='scooter'?0:3;p.d=0;const s0=p.s;let t=0,mg=0,lock=0;while(p.v>.3&&t<9&&!p.crash){const k=Bike.ai(p,.8,0).steer;const u=inp(t);p.step({thr:0,...u,steer:lean===0?0:k},S);t+=S;mg=Math.max(mg,-p.ax/9.81);if(p.lockF||p.lockR)lock+=S}return`${b} ${(p.s-s0).toFixed(1)}m ${t.toFixed(2)}s 最大${mg.toFixed(2)}g 鎖死${lock.toFixed(2)}s ${p.crash?'摔:'+p.why:''}`};
window.accelTest=(b,opt)=>{const p=new Bike.Phys(b,S0,1,opt);let t=0,o=[],k=0;while(t<20){const i=Bike.ai(p,3,0);p.step({thr:1,brk:0,steer:i.steer},S);t+=S;for(const m of[60,100])if(p.v*3.6>=m&&!(k&m)&&!o.some(x=>x[0]===m))o.push([m,t.toFixed(1)]);if(o.length===2)break}return`${b} `+o.map(x=>`0-${x[0]} ${x[1]}s`).join(' ')+(p.crash?' 摔:'+p.why:'')};window.S0=S0})();
/* 傾著車（steer）時全煞/半煞/補油會怎樣：回傳傾角、實際側向 g、結果 */
window.leanTest=(b,opt,steer,inp,v0,sec=2)=>{const S=1/120;const p=new Bike.Phys(b,S0,1,opt);p.v=v0/3.6;p.d=0;const vt=p.v;p.gear=b==='scooter'?0:2;const side=Track.side,road0=Track.side;let t=0;
 /* 在空曠平面測：暫時關掉路側碰撞與投影 */const loc=p.locate;p.locate=function(){this.s=S0;this.d=0;this.i=Math.round(S0/3)};
 for(let i=0;i<120;i++){p.step({thr:0,brk:0,steer},S);p.v=vt}const l0=Math.abs(p.lean)*57.3,g0=Math.abs(p.alat)/9.81;let mn=9,mx=0,ph=0;while(t<sec&&!p.crash&&p.v>2){p.step({steer,...inp(t)},S);t+=S;mn=Math.min(mn,Math.abs(p.alat)/9.81);mx=Math.max(mx,p.slide)}
 return`${b} 傾${l0.toFixed(0)}° ${g0.toFixed(2)}g → 最低${mn.toFixed(2)}g 滑${mx.toFixed(2)} ${p.crash?'摔('+t.toFixed(2)+'s):'+p.why:'沒摔 末速'+Math.round(p.v*3.6)}`};

/* 推頭測試：固定時速全傾，再加煞車；回傳煞車 0.4 秒後的過彎 g 佔滑行時的比例，以及減速 g */
window.pushTest=(b,opt,brk,v0=50)=>{const S=1/120,p=new Bike.Phys(b,S0,1,opt);p.v=v0/3.6;p.locate=function(){this.s=S0;this.d=0;this.i=Math.round(S0/3)};const vt=p.v;for(let i=0;i<120;i++){p.step({thr:0,brk:0,steer:1},S);p.v=vt}const g0=Math.abs(p.alat),r0=vt*vt/g0;for(let i=0;i<48;i++)p.step({thr:0,brk,steer:1},S);return`${b} 煞${brk} 保留${Math.round(Math.abs(p.alat)/g0*100)}% 減速${(-p.ax/9.81).toFixed(2)}g 半徑${r0.toFixed(1)}m ${p.crash?p.why:''}`};
