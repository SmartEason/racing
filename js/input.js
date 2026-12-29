/* 輸入：按鍵綁定、漸進力道、半力鍵、手把、觸控 → 類比值 */
(function(){
const I=window.Input={};
I.ACTIONS=[['gas','油門','KeyW'],['brake','煞車','KeyS'],['rear','後煞（分開時）',''],['left','向左傾','KeyA'],['right','向右傾','KeyD'],['half','半力（按住）','Space'],['up','進檔','ArrowUp'],['down','退檔','ArrowDown'],['cam','切換視角','KeyC'],['reset','扶車','KeyR'],['horn','喇叭','KeyH'],['flash','閃大燈','KeyF'],['light','大燈切換','KeyL'],['mute','音效開關','KeyM']];
I.defaults=()=>Object.fromEntries(I.ACTIONS.map(a=>[a[0],a[2]]));
I.map=I.defaults();
/* 讀取存檔的按鍵；新增的動作若和玩家自訂的鍵衝突，就先留空 */
I.load=k=>{const d=I.defaults();for(const a in d)if(!(a in k)&&Object.values(k).includes(d[a]))d[a]='';I.map={...d,...k}};
const down={};I.touch={};
const NAMES={Space:'空白鍵',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',ShiftLeft:'左 Shift',ShiftRight:'右 Shift',AltLeft:'左 Alt',AltRight:'右 Alt',Enter:'Enter',NumpadEnter:'數字 Enter',Backspace:'Backspace',Tab:'Tab',CapsLock:'CapsLock',Comma:'，',Period:'。',Slash:'/',Semicolon:'；',Quote:"'",BracketLeft:'[',BracketRight:']',Backslash:'\\',Minus:'-',Equal:'=',Backquote:'`'};
I.label=c=>!c?'未設定':NAMES[c]||c.replace(/^Key|^Digit/,'').replace(/^Numpad/,'數字鍵 ');
// Ctrl/Win 組合鍵會關分頁或叫出系統功能；Esc、F 鍵保留
I.allowed=c=>!/^(Control|Meta|Alt|ContextMenu|Escape|F\d|Tab$|CapsLock)/.test(c);
I.bind=(act,code)=>{let was='';for(const k in I.map)if(k!==act&&I.map[k]===code){I.map[k]=I.map[act]||'';was=k}I.map[act]=code;return was};
I.actionOf=code=>{for(const k in I.map)if(I.map[k]&&I.map[k]===code)return k;return null};
I.press=c=>{down[c]=1};I.release=c=>{down[c]=0};I.clear=()=>{for(const k in down)down[k]=0;for(const k in I.touch)I.touch[k]=0};
const on=a=>!!(I.map[a]&&down[I.map[a]])||!!I.touch[a];
/* 類比狀態 */
const A=I.a={thr:0,b:0,r:0,steer:0};let wait=0,dirHeld=0;
I.zero=()=>{A.thr=A.b=A.r=A.steer=0;wait=0};
const HALF_BRAKE=.28; // 按住半力鍵時的煞車力道（油門和傾車是一半）
const rate=(n,k)=>k*Math.pow(6,(n-5)/5); // 敏感度 1–10，5 為標準
const clampS=v=>Math.max(-.75,Math.min(.75,v)); // 維持傾角時從實際傾角附近開始起身
const to=(v,t,up,dn,dt)=>{const r=Math.abs(t)>Math.abs(v)?up:dn;return v<t?Math.min(t,v+r*dt):Math.max(t,v-r*dt)};
/* ride：騎法設定；sens：敏感度 */
I.update=(dt,ride,sens)=>{const hf=on('half'),h=hf?.5:1,hb=hf?HALF_BRAKE:1;
  A.thr=to(A.thr,on('gas')?h:0,rate(sens.gas,2.8),7,dt);A.b=to(A.b,on('brake')?hb:0,rate(sens.brake,3),9,dt);A.r=to(A.r,ride.split&&on('rear')?hb:0,rate(sens.brake,3),9,dt);
  const d=(on('right')?1:0)-(on('left')?1:0),ks=rate(sens.steer,4);
  const un=(sens.up??5)-5,up=Math.pow(un<0?1.7:2.5,un/5); // 起身速度倍率
  if(ride.hold){ // 維持傾角：放開不回正；反方向壓回直立時停一下，再按才往另一側倒
    if(d!==dirHeld){dirHeld=d;wait=0}
    if(d){const t=d*h;if(A.steer*d<0){A.steer=clampS(A.steer)+d*1.5*up*dt;if(A.steer*d>=0){A.steer=0;wait=.16}}else if(wait>0)wait-=dt;else if(Math.abs(A.steer)<Math.abs(t)||on('half'))A.steer=to(A.steer,t,ks,ks,dt)}}
  else A.steer=A.steer*d<0?A.steer+d*ks*2.2*dt:to(A.steer,d*h,ks,ks*1.6,dt);
  let thr=A.thr,b=A.b,r=A.r,st=A.steer;
  const gp=navigator.getGamepads&&[...navigator.getGamepads()].find(Boolean);
  if(gp){const x=gp.axes[0]||0;if(Math.abs(x)>.1)st=Math.sign(x)*Math.pow((Math.abs(x)-.1)/.9,1.4);thr=Math.max(thr,gp.buttons[7]?.value||0);b=Math.max(b,gp.buttons[6]?.value||0)}
  const linked=!ride.split||I.touch.brake;return{thr,bf:b,br:linked?Math.max(r,b*.3):r,steer:st,up,push:d*A.steer>0||st!==A.steer}};
})();
