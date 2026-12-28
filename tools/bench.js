/* 測試用：在固定地點量顯示卡每格耗時。先載入遊戲再執行 await bench() */
window.bench=async(spots=[11700,12700,13900],prs=[1])=>{const wait=()=>new Promise(r=>{const c=setInterval(()=>{if(!G.busy&&document.querySelector('#load').classList.contains('off')){clearInterval(c);r()}},100)});
document.querySelector('#intro').classList.remove('on');await wait();await G.start();G.setAuto(true);for(let i=0;i<240;i++)G.frame(1/60);
const R=G.R,g=R.getContext(),px=new Uint8Array(4),o={};
for(const s of spots){G.phys.reset(s);G.phys.v=0;while(World.stream(G.phys.x,G.phys.z,20)>0);for(let i=0;i<60;i++)G.frame(1/60);
 G.busy=1;for(const p of prs){R.setPixelRatio(p);const a=[];for(let i=0;i<18;i++){const t=performance.now();R.render(G.scene,G.cam);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);if(i>3)a.push(performance.now()-t)}a.sort((x,y)=>x-y);const t=performance.now();for(let i=0;i<30;i++)R.render(G.scene,G.cam);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);o[s+'@'+p]=[+a[a.length>>1].toFixed(1),+((performance.now()-t)/30).toFixed(1)]}G.busy=0}
o.calls=R.info.render.calls;o.tris=R.info.render.triangles;return o};
