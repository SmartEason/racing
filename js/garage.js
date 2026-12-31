/* 車庫：解鎖車輛、改裝、外觀。價格與效果都在這裡調 */
(function(){
const X=window.Garage={},$=id=>document.getElementById(id);let g,H,bike,tab='car',pre={},open=false,msg='';
X.BIKES={scooter:0,street:12000,sport:40000};
const MULT={scooter:1,street:1.6,sport:2.5},LV=[2000,4500,8000]; // 改裝各級價格 × 車款倍率
X.UP={
 engine:{name:'引擎',d:'馬力和極速',f:(s,l)=>{if(s.eng!==undefined){s.eng=l;s.top=Bike.ENG[l].top;return}s.power*=1+.05*l;s.top*=1+.02*l}},
 brake:{name:'煞車',d:'煞停距離更短',f:(s,l)=>{s.absk=Math.min(.98,(s.absk||.88)+.03*l);s.brake*=1+.04*l}},
 tire:{name:'輪胎',d:'煞車更短，邊煞邊彎更穩',f:(s,l)=>{s.mu*=1+.02*l}},
 light:{name:'輕量化',d:'車重更輕，左右換邊更快',f:(s,l)=>{s.mass*=1-.025*l;s.agile*=1+.05*l}}};
X.PAINT=[['stock','原廠色',null,.24,.15,0],['red','亮紅','#c4161c',.24,.15,1500],['white','純白','#eef0f0',.24,.1,1500],['black','亮黑','#15171a',.18,.2,1500],['yellow','芥黃','#efb008',.24,.12,1500],['green','山林綠','#1c7d45',.26,.15,1500],['purple','葡萄紫','#64389c',.24,.2,1500],['matte','消光黑','#24262a',.85,.05,3000],['blue','金屬藍','#1b62c4',.22,.65,3000],['lime','螢光綠','#a5e800',.35,.05,3000],['bronze','古銅金','#b27a3a',.28,.75,3000]];
X.HELM=[['stock','原廠配色',null,.16,.1,0],['white','白','#f2f2ef',.16,.1,800],['black','黑','#17181b',.16,.1,800],['red','紅','#c8231d',.16,.1,800],['blue','藍','#1f5fa8',.16,.1,800],['yellow','黃','#f0b429',.16,.1,800],['chrome','電鍍銀','#dfe4e8',.06,1,2500]];
X.JACKET=[['wind','黑色防風','#17181b','#dfe3e6',0,0],['olive','軍綠防風','#4a5238','#e6e2cf',0,1500],['neon','螢光黃防風','#c6d916','#15171a',0,1500],['stock','原本外套',null,null,0,0]];
X.SHELL=[['round','圓弧款'],['aero','碳纖維款']];
const JTEXT='跑山 136',esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const PLATE=2000,LISTS={paint:X.PAINT,helm:X.HELM,jacket:X.JACKET};
const cash=n=>'$'+Math.round(n).toLocaleString();
const fresh=()=>({own:{scooter:1},up:{},mod:{},items:{},paint:{},helm:'stock',jacket:'wind',jtext:JTEXT,shell:'',plate:{}});
X.load=(hooks,cur)=>{H=hooks;const s=H.get('garage',null);X.isNew=!s;g={...fresh(),...s};bike=cur;if(X.isNew)H.set('garage',g)};
const save=()=>H.set('garage',g);
X.owned=b=>!!g.own[b];
const lv=(b,k)=>g.up[b]?.[k]||0;
X.levels=b=>Object.keys(X.UP).map(k=>lv(b,k)).join('');
X.modded=b=>g.mod[b]!==false&&/[1-9]/.test(X.levels(b));
const specOf=(b,L)=>{const s={...Bike.SPECS[b]};for(const k in X.UP)if(L[k])X.UP[k].f(s,L[k]);return s};
X.spec=b=>X.modded(b)?specOf(b,g.up[b]):Bike.SPECS[b];
X.price=(b,k)=>{const l=lv(b,k);return l>=3?null:Math.round(LV[l]*MULT[b]/100)*100};
X.plate=b=>g.plate[b]||Bike.SPECS[b].plate[0];
X.skin=b=>{const p=open&&b===bike?pre:{},f=(L,id)=>{const r=L.find(x=>x[0]===id);return r&&r[2]?{color:r[2],rough:r[3],metal:r[4]}:null};return{paint:f(X.PAINT,p.paint||g.paint[b]),helm:f(X.HELM,p.helm||g.helm),jacket:(r=>r&&r[2]?{color:r[2],ink:r[3],text:g.jtext}:null)(X.JACKET.find(x=>x[0]===(p.jacket||g.jacket))),shell:g.shell||undefined,plate:p.plate||X.plate(b)}};
function pay(n){const w=H.get('wallet',0);if(w<n){msg=`還差 ${cash(n-w)}`;return false}H.set('wallet',w-n);return true}
/* 購買；回傳是否成功 */
X.buy={bike:b=>{if(g.own[b]||!pay(X.BIKES[b]))return false;g.own[b]=1;save();return true},
 up:(b,k)=>{const p=X.price(b,k);if(!g.own[b]||p===null||!pay(p))return false;g.up[b]={...g.up[b],[k]:lv(b,k)+1};if(g.mod[b]===false)g.mod[b]=true;save();return true},
 item:(t,id)=>{const r=LISTS[t].find(x=>x[0]===id);if(!r||g.items[t+'.'+id]||!pay(r[5]))return false;g.items[t+'.'+id]=1;X.equip(t,id);return true},
 plate:(b,t)=>{if(!/^[A-Z0-9-]{2,8}$/.test(t)){msg='車牌請用 2–8 個英文大寫、數字或「-」';return false}if(!pay(PLATE))return false;g.plate[b]=t;save();return true}};
const has=(t,id)=>id==='stock'||!!g.items[t+'.'+id]||!!(LISTS[t].find(x=>x[0]===id)||[])[0]&&LISTS[t].find(x=>x[0]===id)[5]===0;
X.equip=(t,id)=>{if(!has(t,id))return;if(t==='paint')g.paint[bike]=id;else g[t]=id;save()};
X.isOpen=()=>open;
X.open=(b,t)=>{open=true;bike=b;tab=t||'car';pre={};msg='';draw();H.opened()};
X.close=()=>{open=false;pre={};H.closed(bike)};
X.key=e=>{if(!open)return false;if(e.code==='Escape')X.close();return true};
X.init=()=>{$('garage').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;msg='';let re=true;
  if(d.close!==undefined){X.close();return}
  if(d.gt){tab=d.gt;pre={}}
  else if(d.gb){bike=d.gb;pre={};H.select(bike)}
  else if(d.buybike){if(X.buy.bike(d.buybike)){msg='牽車完成，路上小心';H.sound(1)}}
  else if(d.up){if(X.buy.up(bike,d.up)){msg=`${X.UP[d.up].name}升到第 ${lv(bike,d.up)} 級`;H.sound(1)}}
  else if(d.mod!==undefined){g.mod[bike]=d.mod==='1';save()}
  else if(d.item){const[t,id]=d.item.split('.');if(has(t,id)){delete pre[t];X.equip(t,id)}else pre={...pre,[t]:id}}
  else if(d.buyitem){const[t,id]=d.buyitem.split('.');if(X.buy.item(t,id)){delete pre[t];msg='買好了，已經換上';H.sound(1)}}
  else if(d.cancel){delete pre[d.cancel]}
  else if(d.shell){g.shell=d.shell;save()}
  else if(d.jtext!==undefined){g.jtext=$('gText').value.trim().slice(0,12);save();msg=g.jtext?'字樣印好了':'已拿掉字樣'}
  else if(d.plate!==undefined){const v=$('gPlate').value.trim().toUpperCase();if(X.buy.plate(bike,v)){delete pre.plate;msg='新車牌掛好了';H.sound(1)}else re=false}
  if(re)H.refresh(bike);draw()});
 $('garage').addEventListener('input',e=>{if(e.target.id==='gPlate'){const v=e.target.value=e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g,'').slice(0,8);pre.plate=v.length>1?v:undefined;H.refresh(bike)}})};
const ps=s=>s.power/735.5;
function draw(){const w=H.get('wallet',0),S=Bike.SPECS[bike],own=X.owned(bike),dis=p=>w<p?'disabled':'';
  let h=`<header><h2>車庫</h2><b class="gw">${cash(w)}</b><button data-close class="gx">回選單</button></header>
  <div class="bikes">${Object.entries(Bike.SPECS).map(([k,b])=>`<button data-gb="${k}" aria-pressed="${k===bike}"><i class="plate" style="background:${b.plate[1]};color:${b.plate[2]};border-color:${b.plate[2]}">${X.plate(k)}</i><b>${b.name}</b><span>${X.owned(k)?(X.modded(k)?'改裝':'原廠'):cash(X.BIKES[k])}</span></button>`).join('')}</div>
  <div class="tabs">${[['car','車輛'],['up','改裝'],['look','外觀']].map(t=>`<button data-gt="${t[0]}" aria-pressed="${t[0]===tab}">${t[1]}</button>`).join('')}</div><div class="gbody">`;
  const now=X.spec(bike);
  if(tab==='car'){h+=`<p>${S.name}，${S.cc}。${S.desc}。</p><dl class="gs">${now.eng===undefined?`<div><dt>馬力</dt><dd>${ps(now).toFixed(0)} 匹</dd></div>`:`<div><dt>0–80</dt><dd>${Bike.ENG[now.eng].t80.toFixed(1)} 秒</dd></div><div><dt>0–100</dt><dd>${Bike.ENG[now.eng].t100.toFixed(1)} 秒</dd></div>`}<div><dt>極速</dt><dd>${Math.round(now.top)} km/h</dd></div><div><dt>抓地力</dt><dd>${now.mu.toFixed(2)} g</dd></div><div><dt>人車總重</dt><dd>${Math.round(now.mass)} kg</dd></div></dl>`;
    h+=own?`<p class="note">已擁有。過彎、守線、完賽和獎牌都會賺錢。</p>`:`<button class="pri" data-buybike="${bike}" ${dis(X.BIKES[bike])}>買這台 ${cash(X.BIKES[bike])}</button><p class="note">${w<X.BIKES[bike]?`還差 ${cash(X.BIKES[bike]-w)}。`:''}買之前可以試騎，獎金減半、不留紀錄。</p>`}
  else if(tab==='up'){if(!own)h+=`<p>先買下${S.name}才能改裝。</p>`;else{const L=g.up[bike]||{},cur=specOf(bike,L);
    if(/[1-9]/.test(X.levels(bike)))h+=`<div class="srow"><div><b>使用改裝</b><small>關掉就以原廠車出賽，紀錄各自分開</small></div><div class="seg"><button data-mod="1" aria-pressed="${g.mod[bike]!==false}">改裝</button><button data-mod="0" aria-pressed="${g.mod[bike]===false}">原廠</button></div></div>`;
    h+=Object.entries(X.UP).map(([k,u])=>{const l=lv(bike,k),p=X.price(bike,k),nx=l<3?specOf(bike,{...L,[k]:l+1}):null,a=(x,y,un,dg=0)=>nx?`${x.toFixed(dg)} → ${y.toFixed(dg)} ${un}`:`${x.toFixed(dg)} ${un}`,n=nx||cur;
      const E=Bike.ENG,t=k==='engine'&&cur.eng!==undefined?'0–80 '+a(E[cur.eng].t80,E[n.eng].t80,'秒',1)+'，0–100 '+a(E[cur.eng].t100,E[n.eng].t100,'秒',1)+'，極速 '+a(cur.top,n.top,'km/h')+(n.eng>1?'。爬坡更有力，大油門會孤輪':''):k==='engine'?a(ps(cur),ps(n),'匹',ps(cur)<30?1:0)+'，'+a(cur.top,n.top,'km/h'):k==='tire'?a(cur.mu,n.mu,'g',2):k==='light'?a(cur.mass,n.mass,'kg'):`ABS 效率 `+a((cur.absk||.88)*100,(n.absk||.88)*100,'%');
      return`<div class="urow"><div><b>${u.name}</b><span class="lv" aria-label="第 ${l} 級，共 3 級">${[1,2,3].map(i=>`<i class="${i<=l?'f':''}"></i>`).join('')}</span><small>${k==='engine'&&cur.eng!==undefined?'加速和極速':u.d}：${t}</small></div>${p===null?'<em>已滿級</em>':`<button data-up="${k}" ${dis(p)}>${cash(p)}</button>`}</div>`}).join('')}}
  else{const sw=(t,cur)=>LISTS[t].map(r=>{const o=has(t,r[0]),sel=(pre[t]||cur)===r[0],c=r[2]||(t==='paint'?S.body:t==='jacket'?'#8d8f98':{scooter:'#f2f2ef',street:'#e0762a',sport:'#f2f2ef'}[bike]);return`<button class="sw" data-item="${t}.${r[0]}" aria-pressed="${sel}"><i style="background:${c}"></i><span>${r[1]}</span><small>${o?(cur===r[0]?'使用中':'已擁有'):cash(r[5])}</small></button>`}).join('');
    const bar=t=>{if(!pre[t])return'';const r=LISTS[t].find(x=>x[0]===pre[t]);return`<div class="gbar"><span>試看「${r[1]}」</span><button data-cancel="${t}">取消</button><button class="pri" data-buyitem="${t}.${r[0]}" ${dis(r[5])}>${w<r[5]?'還差 '+cash(r[5]-w):'買 '+cash(r[5])}</button></div>`};
    h+=(own?`<h3>車身塗裝</h3><div class="sws">${sw('paint',g.paint[bike]||'stock')}</div>${bar('paint')}`:`<p>先買下${S.name}才能換塗裝和車牌。</p>`)+`<h3>外套</h3><div class="sws">${sw('jacket',g.jacket)}</div>${bar('jacket')}${(pre.jacket||g.jacket)==='stock'?'':`<div class="gbar"><input id="gText" maxlength="12" value="${esc(g.jtext)}" placeholder="不印字" aria-label="外套字樣，最多 12 個字" autocomplete="off" spellcheck="false"><button class="pri" data-jtext>印上字樣</button></div><p class="note">印在背後和胸前，最多 12 個字，中英文都可以，隨時能改。${World.photo?'':'「順暢」畫質看不到外套和字樣。'}</p>`}<h3>安全帽</h3><div class="seg gs2">${X.SHELL.map(q=>`<button data-shell="${q[0]}" aria-pressed="${(g.shell||(bike==='sport'?'aero':'round'))===q[0]}">${q[1]}</button>`).join('')}</div><div class="sws">${sw('helm',g.helm)}</div>${bar('helm')}`+(own?`<h3>自選車牌</h3><div class="gbar"><input id="gPlate" maxlength="8" value="${pre.plate||X.plate(bike)}" aria-label="車牌號碼" autocomplete="off" spellcheck="false"><button class="pri" data-plate ${dis(PLATE)}>換牌 ${cash(PLATE)}</button></div>`:'')}
  h+=`</div><p class="smsg" role="status">${msg}</p>`;const el=$('gbox'),y=el.querySelector('.gbody')?.scrollTop||0;el.innerHTML=h;el.querySelector('.gbody').scrollTop=y;
  if(w<PLATE&&tab==='look'&&own&&$('gPlate'))$('gPlate').title='錢不夠時只能預覽'}
})();
