/* 車流測試：在主控台載入後呼叫 npcTest()。放一台車在玩家附近，看它會不會煞停、讓道、碰撞後停下 */
window.npcTest=()=>{const out={},dt=1/60,L=Traffic.list,put=(k,s,dir,d)=>{Traffic.clear();const rnd=Math.random;let c;for(let i=0;i<4000&&!L_().length;i++)Traffic.update({s:s-250,d:1.85,v:0,dir:1},dt,[0,Track.len],1);c=L_()[0];for(let i=0;i<3000&&c.k!==k;i++){Traffic.clear();for(let j=0;j<4000&&!L_().length;j++)Traffic.update({s:s-250,d:1.85,v:0,dir:1},dt,[0,Track.len],1);c=L_()[0]}c.s=s;c.dir=dir;c.d=d??1.95*dir;c.v=12;return c},L_=()=>Traffic.list;
 const P=(s,d,v)=>({s,d,v,dir:1,crash:null}),run=(p,sec,obs,f)=>{let hit=0;for(let t=0;t<sec;t+=dt){p.s+=p.v*dt;f&&f(t);Traffic.update(p,dt,[0,Track.len],0,obs);if(Traffic.check(p))hit++}return hit};
 const S=12700;
 for(const k of['truck','car','moped','cyclist']){let c=put(k,S+60,-1),p=P(S,-1.95,0);let h=run(p,10);out[k+' 對向遇到停在它車道的玩家']=`碰${h} 末速${c.v.toFixed(1)} 差${(c.s-p.s).toFixed(1)}m`;
  c=put(k,S-50,1);p=P(S,1.85,0);h=run(p,10);out[k+' 後方來車遇到停車玩家']=`碰${h} 末速${c.v.toFixed(1)} 差${(p.s-c.s).toFixed(1)}m`;
  c=put(k,S+45,-1);p=P(S,1.85,0);h=run(p,8,[{s:S+3,d:-1.6,v:0}]);out[k+' 遇到躺在路上的騎士']=`末速${c.v.toFixed(1)} 差${(c.s-S-3).toFixed(1)}m`}
 let c=put('car',S+15,1),p=P(S,1.85,11);run(p,4,[],()=>{p.v=Math.min(11,c.v)});out['沒按喇叭 4 秒後']=`d=${c.d.toFixed(2)}`;const n=Traffic.signal(p);run(p,4,[],()=>{p.v=Math.min(11,c.v)});out['按喇叭 4 秒後']=`通知${n}台 d=${c.d.toFixed(2)} v=${c.v.toFixed(1)}`;
 c=put('car',S+8,-1);p=P(S,1.85,0);run(p,3);out['對向車道會車（玩家在自己車道）']=`v=${c.v.toFixed(1)} 差${(c.s-p.s).toFixed(0)}`;
 c=put('car',S+4,1,1.95);out['扶車位置']=`${S} → ${Traffic.clearS(S,1).toFixed(1)}（車尾在 ${(c.s-2.15).toFixed(1)}）`;Traffic.clear();return out};

/* 模擬鍵盤騎一趟並記下每次摔車的原因；不畫畫面，跑得比較快 */
window.rideTest=async(course,bike,ride,skill=.6,ms=15000)=>{const rr=G.R.render;G.R.render=()=>{};G.S.course=course;G.S.bike=bike;G.S.ride={...Settings.PRESETS[ride].ride};await G.start();const p=G.phys,L=[],f=p.fall;p.fall=function(x){if(!this.crash){const c=Traffic.list.map(c=>[c.k,c.dir===this.dir?'同':'對',+(c.s-this.s).toFixed(1),+c.d.toFixed(1),+c.v.toFixed(1)]).filter(c=>Math.abs(c[2])<8);L.push({s:this.s|0,d:+this.d.toFixed(1),v:+(this.v*3.6).toFixed(0),why:this.why,c})}return f.call(this,x)};const r=human(ms,skill);G.R.render=rr;return{r,L}};
