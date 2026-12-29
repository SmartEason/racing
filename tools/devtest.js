/* 開發測試輔助：在主控台載入後可用 drive()/gpu()/jump() */
window.drive=(sec)=>{const t0=performance.now();let n=0;const st=[];while(n<sec*60&&performance.now()-t0<25000){const a=performance.now();G.frame(1/60);st.push(performance.now()-a);n++}st.sort((a,b)=>a-b);return{n,ms:((performance.now()-t0)/n).toFixed(1),p95:st[st.length*.95|0].toFixed(1),max:st[st.length-1].toFixed(0),s:Math.round(G.phys.s),v:Math.round(G.phys.v*3.6),st:G.state,calls:G.R.info.render.calls,tris:G.R.info.render.triangles}};
window.gpu=(n=30)=>{const g=G.R.getContext(),px=new Uint8Array(4);const t0=performance.now();for(let i=0;i<n;i++){G.frame(1/60);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px)}return((performance.now()-t0)/n).toFixed(1)+'ms/frame'};
window.jump=(s,sec=1.5,v=14)=>{G.phys.reset(s);G.phys.v=v;while(World.stream(G.phys.x,G.phys.z,20)>0);const r=drive(sec);return r};
/* 用鍵盤事件模擬玩家（非直接注入物理） */
(()=>{const kd=c=>dispatchEvent(new KeyboardEvent('keydown',{code:c})),ku=c=>dispatchEvent(new KeyboardEvent('keyup',{code:c})),st={},set=(c,v)=>{if(!!st[c]!==!!v){v?kd(c):ku(c);st[c]=v}};
window.human=(ms=22000,skill=.62,opt={})=>{const t0=performance.now();let hold=0,s=0,hf=0,shift=0;const M=Input.map;while(playable()&&performance.now()-t0<ms){if(opt.until&&opt.until())break;hold-=1/60;shift-=1/60;const p=G.phys,i=Bike.ai(p,skill);if(hold<=0){const q=Math.abs(i.steer);s=q>.22?Math.sign(i.steer):0;hf=(opt.full?q>.12:true)&&q<.62||i.brk>.05&&q>.1;hold=.1}
 set(M.gas,i.thr>.3);set(M.brake,i.brk>.12);set(M.right,s>0);set(M.left,s<0);if(M.half)set(M.half,hf||i.brk>.12&&i.brk<.5||(!p.opt.tcs&&Math.abs(p.lean)>.35));
 if(p.opt.gear==='manual'&&p.sp.gears&&shift<=0){const r=p.v/p.vred(p.gear);if(r>.9&&i.thr>.3){kd(M.up);ku(M.up);shift=.3}else if(r<.45&&p.gear>0){kd(M.down);ku(M.down);shift=.3}}
 G.frame(1/60)}for(const k in st)set(k,0);const r=G.run;return{t:r.t.toFixed(1),s:Math.round(G.phys.s),state:G.state,g:{...r.grades},cross:r.cross,crossT:+r.crossT.toFixed(1),money:r.money,crash:r.crash,gear:G.phys.gear+1,maxL:Math.round(r.maxL),grp:r.group}};
const playable=()=>G.state==='ride'||G.state==='count';window.tapKey=c=>{kd(c);ku(c)};window.keyDown=kd;window.keyUp=ku})();
