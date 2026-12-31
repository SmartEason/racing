/* 搖桿：手把、飛行搖桿、方向盤、踏板。油門、煞車、傾角都是線性類比值，每個動作可以自己指定
   綁定格式：{k:'a',i 軸,r 放開時的值,e 推到底的值,d 裝置} 或 {k:'b',i 按鍵,d 裝置} */
(function(){
const P=window.Pad={on:false,v:{lean:0,gas:0,brake:0,rear:0},cap:null},clamp=(v,a,b)=>v<a?a:v>b?b:v;
P.AX=[['lean','傾車','把搖桿往「右」推到底，再放開'],['gas','油門','把油門推到底，再放開'],['brake','煞車','把煞車推到底，再放開'],['rear','後煞（分開時）','把後煞推到底，再放開']];
P.BT=[['up','進檔'],['down','退檔'],['horn','喇叭'],['flash','閃大燈'],['light','大燈切換'],['cam','切換視角'],['reset','扶車'],['pause','暫停／發動']];
P.DEF={dz:5,range:100,curve:'lin',rumble:true,maps:{}};
const a=(i,r,e)=>({k:'a',i,r,e}),b=i=>({k:'b',i});
const defaults=g=>g.mapping==='standard'?{lean:a(0,0,1),gas:b(7),brake:b(6),rear:b(1),up:b(5),down:b(4),horn:b(0),flash:b(2),light:b(12),cam:b(3),reset:b(8),pause:b(9)}
  :{lean:a(0,0,1),gas:a(1,0,-1),brake:a(1,0,1),rear:null,up:b(3),down:b(2),horn:b(0),flash:b(1),light:b(6),cam:b(4),reset:b(5),pause:b(7)}; // 飛行搖桿：前推加油、後拉煞車
let C=P.DEF,H={},L=[],cur=null,last={},live={},btn={},seen=0;
P.init=(cfg,hooks)=>{C=cfg;H=hooks};P.config=c=>{C=c};
const list=()=>{try{return[...(navigator.getGamepads?.()||[])].filter(g=>g&&g.connected!==false)}catch{return[]}};
const dev=q=>q&&q.d?L.find(g=>g.id===q.d):cur&&L.find(g=>g.id===cur);
P.map=()=>{const g=cur&&L.find(q=>q.id===cur);return g?{...defaults(g),...(C.maps[cur]||{})}:{}};
/* 0～1；傾車是 −1～1。有些踏板在第一次動之前會回報 0，那時先當作沒踩 */
function raw(q){const g=dev(q);if(!g||!q)return 0;if(q.k==='b')return g.buttons[q.i]?.value||0;const v=g.axes[q.i];if(v===undefined)return 0;if(q.r&&!live[g.id+'|'+q.i]&&Math.abs(v-q.r)>.2)return 0;return(v-q.r)/((q.e-q.r)||1)}
const pedal=q=>clamp((raw(q)-.03)/.94,0,1);
function lean(q){const v=raw(q),z=C.dz/100,m=clamp((Math.abs(v)-z)/Math.max(.05,C.range/100-z),0,1);return Math.sign(v)*(C.curve==='soft'?Math.pow(m,1.6):m)}
/* 每個畫面讀一次；playing：正在騎 */
P.poll=(dt,playing)=>{L=list();const was=P.on;P.on=!!L.length;if(!P.on){if(was){P.v={lean:0,gas:0,brake:0,rear:0};btn={};cur=null;P.cap=null;H.lost&&H.lost()}return}
  for(const g of L){const o=last[g.id],n={a:[...g.axes],b:g.buttons.map(x=>x.value)};if(o){let m=0;n.a.forEach((v,i)=>{const d=Math.abs(v-(o.a0[i]??v));if(d>.02)live[g.id+'|'+i]=1;m=Math.max(m,d)});n.b.forEach(v=>m=Math.max(m,v));n.a0=o.a0;if(m>.5&&cur!==g.id&&!Object.values(P.map()).some(q=>q&&q.d===g.id)&&!P.cap){cur=g.id;btn={}}if(m>.3)seen=performance.now()}else n.a0=n.a.slice();last[g.id]=n}
  if(!cur||!L.some(g=>g.id===cur)){cur=(L.find(g=>g.mapping==='standard')||L[0]).id;btn={};H.found&&H.found(P.name())}
  if(P.cap){capture(dt);P.v={lean:0,gas:0,brake:0,rear:0};return}
  const M=P.map();P.v={lean:lean(M.lean),gas:pedal(M.gas),brake:pedal(M.brake),rear:pedal(M.rear)};
  const hit={};for(const[k]of P.BT){const d=raw(M[k])>.5;hit[k]=d&&btn[k]===false;btn[k]=d}
  if(playing){for(const[k]of P.BT)if(hit[k])H.act(k)}else nav(dt,hit)};
P.used=()=>P.on&&performance.now()-seen<4000;
P.name=()=>{const g=L.find(q=>q.id===cur);return g?g.id.replace(/\s*\((?:STANDARD GAMEPAD )?(?:Vendor|Extended).*$/i,'').replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i,'').slice(0,42)||'搖桿':''};
/* ---------- 選單操作：十字鍵或搖桿移動、第一顆鍵確定、第二顆鍵返回 ---------- */
let hold='',ht=0,ok0=true,no0=true;
const roots=['info','intro','settings','pause','result','garage','menu'];
function nav(dt,hit){const g=L.find(q=>q.id===cur),B=i=>(g.buttons[i]?.value||0)>.5,std=g.mapping==='standard',x=g.axes[0]||0,y=g.axes[1]||0,d=std&&B(12)||y<-.6?'u':std&&B(13)||y>.6?'d':std&&B(14)||x<-.6?'l':std&&B(15)||x>.6?'r':'',ok=B(0),no=B(1),root=roots.map(k=>document.getElementById(k)).find(e=>e&&e.classList.contains('on'));
  const go=ok&&!ok0,bk=no&&!no0;ok0=ok;no0=no;if(!root)return;let mv='';if(d!==hold){hold=d;ht=.38;mv=d}else if(d&&(ht-=dt)<=0){ht=.11;mv=d}
  if(hit.pause){H.act('pause');return}if(bk){H.act('back');return}if(!mv&&!go)return;document.body.classList.add('pad');
  const E=[...root.querySelectorAll('button,input')].filter(e=>e.offsetParent&&!e.disabled),f=document.activeElement;
  if(!E.includes(f)){(root.querySelector('.pri,#go')||E[0])?.focus();return}
  if(go){f.click();return}
  if(f.type==='range'&&(mv==='l'||mv==='r')){f.value=+f.value+(mv==='r'?1:-1)*(+f.step||1)*(+f.max>20?5:1);f.dispatchEvent(new Event('input',{bubbles:true}));f.dispatchEvent(new Event('change',{bubbles:true}));return}
  const r=f.getBoundingClientRect(),cx=(r.left+r.right)/2,cy=(r.top+r.bottom)/2;let best=null,bs=1e9;for(const e of E){if(e===f)continue;const q=e.getBoundingClientRect(),ex=(q.left+q.right)/2-cx,ey=(q.top+q.bottom)/2-cy,al=mv==='u'?-ey:mv==='d'?ey:mv==='l'?-ex:ex,cr=Math.abs(mv==='u'||mv==='d'?ex:ey);if(al<5)continue;const s=al+cr*2.2;if(s<bs){bs=s;best=e}}
  if(best){best.focus();best.scrollIntoView({block:'nearest'})}}
/* ---------- 指定按鍵 ---------- */
P.bind=act=>{if(!L.length)return;P.cap={act,ax:P.AX.some(q=>q[0]===act),t:0,base:Object.fromEntries(L.map(g=>[g.id,{a:[...g.axes],b:g.buttons.map(q=>q.value)}])),c:null}};
P.cancel=()=>{P.cap=null};
function capture(dt){const c=P.cap;c.t+=dt;if(c.t>14){P.cap=null;H.bound(null);return}
  if(!c.c){for(const g of L){const o=c.base[g.id];if(!o)continue;g.buttons.forEach((q,i)=>{if((o.b[i]||0)>.4&&q.value<.2)o.b[i]=0;if(!c.c&&c.act!=='lean'&&q.value>.55&&(o.b[i]||0)<.3)c.c={g:g.id,k:'b',i,e:1}});if(c.ax&&!c.c)g.axes.forEach((v,i)=>{if(!c.c&&Math.abs(v-o.a[i])>.5)c.c={g:g.id,k:'a',i,e:v,o:o.a[i],st:0,lv:v}})}return}
  const q=c.c,g=L.find(x=>x.id===q.g);if(!g){P.cap=null;return}
  const save=v=>{if(q.g!==cur)v.d=q.g;const M={...(C.maps[cur]||{})},F=P.map();if(v.k==='b')for(const[k]of P.BT)if(k!==c.act&&F[k]&&F[k].k==='b'&&F[k].i===v.i&&(F[k].d||'')===(v.d||''))M[k]=null;M[c.act]=v;C.maps={...C.maps,[cur]:M};P.cap=null;btn={};ok0=no0=true;H.bound(c.act)};
  if(q.k==='b'){if((g.buttons[q.i]?.value||0)<.2)save({k:'b',i:q.i});return}
  const v=g.axes[q.i],D=Math.sign(q.e-q.o);if((v-q.e)*D>0)q.e=v;q.st=Math.abs(v-q.lv)<.02?q.st+dt:0;q.lv=v;
  if(q.st>.35&&Math.abs(v-q.e)>Math.abs(q.e-q.o)*.4){const sn=x=>Math.abs(x)<.15?0:Math.abs(x)>.82?Math.sign(x):+x.toFixed(3);live[q.g+'|'+q.i]=1;save({k:'a',i:q.i,r:sn(v),e:sn(q.e)})}}
P.reset=()=>{const m={...C.maps};delete m[cur];C.maps=m};
/* ---------- 名稱與設定畫面 ---------- */
const XB=['A','B','X','Y','LB','RB','LT','RT','View','Menu','左搖桿按下','右搖桿按下','十字鍵 ↑','十字鍵 ↓','十字鍵 ←','十字鍵 →'],PS=['✕','○','□','△','L1','R1','L2','R2','Share','Options','L3','R3',...XB.slice(12)],SA=['左搖桿左右','左搖桿上下','右搖桿左右','右搖桿上下'];
P.label=k=>{const q=P.map()[k],g=dev(q);if(!q||!g)return'未設定';const s=g.mapping==='standard',o=q.d&&q.d!==cur?'（另一裝置）':'';if(q.k==='b')return(s?(/054c|dualsense|dualshock|sony/i.test(g.id)?PS:XB)[q.i]||'按鍵 '+(q.i+1):'按鍵 '+(q.i+1))+o;const h=k!=='lean'&&q.r===0?(q.i%2?(q.e<0?' 往前':' 往後'):q.e<0?' 往左':' 往右'):'';return(s&&SA[q.i]?SA[q.i]:'軸 '+(q.i+1))+h+o};
const cell=(k,n)=>`<button data-pad="${k}" class="kb${P.cap&&P.cap.act===k?' cap':''}"><span>${n}</span><b>${P.cap&&P.cap.act===k?'請操作…':P.label(k)}</b></button>`,row=(t,s,c)=>`<div class="srow"><div><b>${t}</b><small>${s}</small></div>${c}</div>`;
P.html=()=>{if(!P.on)return`<p class="stip">還沒偵測到搖桿。接上手把、飛行搖桿或方向盤，按一下上面任何一顆鍵，這裡就會出現設定。</p><p class="stip">連接後油門、煞車、傾角都照推的幅度線性反應；鍵盤可以同時使用。</p>`;
  const rg=(k,min,max,st,u)=>`<label class="rng"><input type="range" min="${min}" max="${max}" step="${st}" value="${C[k]}" data-pads="${k}" data-u="${u}" aria-label="${k}"><output>${C[k]}${u}</output></label>`;
  return`<div class="srow"><div><b>${P.name().replace(/[<>&]/g,'')}</b><small>推動搖桿和油門、煞車，看看下面有沒有照著動</small></div></div>
  <div class="padlive" aria-hidden="true"><span>煞車</span><i><u id="plB"></u></i><b id="plBv"></b><span>油門</span><i><u id="plG"></u></i><b id="plGv"></b><span>傾角</span><i class="c"><u id="plL"></u></i><b id="plLv"></b></div>
  <p class="stip">${P.cap?(P.AX.find(q=>q[0]===P.cap.act)||[0,0,'按下要用的按鍵'])[2]+'。按 Esc 取消。':'點下面的項目，再操作搖桿，就能改成你要的配置。'}</p><div class="keysgrid">${P.AX.map(q=>cell(q[0],q[1])).join('')}${P.BT.map(q=>cell(q[0],q[1])).join('')}</div>`
  +row('傾角曲線','線性：推一半就是一半傾角。柔和：中間比較不敏感',`<div class="seg">${[['lin','線性'],['soft','柔和']].map(o=>`<button data-padcurve="${o[0]}" aria-pressed="${C.curve===o[0]}">${o[1]}</button>`).join('')}</div>`)
  +row('中心死區','放開後車子還會自己偏，就調大一點',rg('dz',0,25,1,'%'))+row('搖桿行程','推到這個幅度就是最大傾角',rg('range',50,100,5,'%'))
  +row('震動','壓過坑洞、輪胎打滑、ABS 作動時震動',`<div class="seg">${[['1','開'],['0','關']].map(o=>`<button data-rumble="${o[0]}" aria-pressed="${C.rumble===(o[0]==='1')}">${o[1]}</button>`).join('')}</div>`)+`<button data-act="padreset" class="mini">恢復預設配置</button>`};
P.show=()=>{const g=id=>document.getElementById(id);if(!g('plL'))return;const v=P.v,w=(e,t,n)=>{g(e).style.transform=t;g(e+'v').textContent=n};w('plB',`scaleX(${v.brake})`,Math.round(v.brake*100)+'%');w('plG',`scaleX(${v.gas})`,Math.round(v.gas*100)+'%');w('plL',`translateX(${v.lean*50}%)`,(v.lean<0?'左 ':v.lean>0?'右 ':'')+Math.round(Math.abs(v.lean)*45)+'°')};
/* ---------- 震動 ---------- */
let rT=0;P.shake=(s,w,ms)=>{if(!P.on||!C.rumble||!P.used())return;const g=L.find(q=>q.id===cur),n=performance.now();if(!g?.vibrationActuator?.playEffect||n<rT&&s<.6)return;rT=n+ms*.8;g.vibrationActuator.playEffect('dual-rumble',{duration:ms,strongMagnitude:clamp(s,0,1),weakMagnitude:clamp(w,0,1)}).catch(()=>{})};
P.feel=p=>{if(!P.on||p.crash||p.v<2)return;if(p.absOn>0)P.shake(.15,.45,90);else if(p.slide>.15||p.tcsOn>0)P.shake(.1,Math.min(.6,p.slide+.2),90);else if(p.off)P.shake(.18,.2,90)};
})();
