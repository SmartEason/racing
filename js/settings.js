/* 設定：騎法、按鍵、畫質；含第一次開啟的騎法選擇 */
(function(){
const X=window.Settings={};const $=id=>document.getElementById(id);let S,hooks,tab='ride',cap=null,dirty=false,msg='';
X.PRESETS={
 easy:{name:'輕鬆騎',ride:{assist:.58,ab:true,gear:'auto',split:false,abs:true,tcs:true,fall:'loose',hold:false},d:'車子會幫你轉彎，太快會自動煞車',pts:['會自動轉彎','會自動煞車','自動換檔','不會打滑摔車']},
 std:{name:'自己騎',ride:{assist:0,ab:false,gear:'auto',split:false,abs:true,tcs:true,fall:'std',hold:false},d:'轉彎和煞車全由你控制，ABS 和 TCS 開啟',pts:['不會自動轉彎','不會自動煞車','自動換檔','ABS、TCS 防打滑']},
 real:{name:'擬真',ride:{assist:0,ab:false,gear:'manual',split:false,abs:false,tcs:false,fall:'strict',hold:false},d:'手動換檔，沒有 ABS 和 TCS，煞太重會鎖死摔車',pts:['不會自動轉彎','不會自動煞車','自己進退檔','煞太重會鎖死、補油太猛會滑']}};
const ON=[[true,'開'],[false,'關']];
const RIDE=[['assist','循跡輔助',[[0,'關'],[.3,'弱'],[.58,'強']],'沒按方向鍵時，車子自己跟著彎道轉'],['ab','自動煞車',ON,'進彎太快時自動減速'],['gear','變速',[['auto','自排'],['manual','手排']],'速克達一律自動'],['split','前後煞',[[false,'連動'],[true,'分開']],'分開後，煞車鍵只管前煞'],['abs','ABS',ON,'關掉後煞太重會鎖死'],['tcs','TCS',ON,'關掉後出彎補油太猛會打滑'],['fall','摔車門檻',[['loose','寬鬆'],['std','標準'],['strict','嚴格']],'多容易因打滑或碰撞而摔車'],['hold','放開方向鍵',[[false,'回正'],[true,'維持傾角']],'維持傾角時，要按反方向才會起身']];
const SENS=[['steer','傾車反應'],['gas','油門反應'],['brake','煞車反應']];
const GFX=[['pr','解析度',[[.6,'60%'],[.8,'80%'],[1,'100%'],[1.5,'150%'],[2,'200%']]],['R','可視距離',[[280,'近'],[430,'中'],[580,'遠'],[760,'最遠']]],['dens','樹木密度',[[.4,'少'],[.72,'中'],[1,'多'],[1.35,'茂密']]],['grass','路邊草叢',[[0,'關'],[.35,'少'],[.6,'中'],[1,'多']]],['shadow','陰影',[[0,'關'],[1024,'標準'],[2048,'細緻']]],['aa','抗鋸齒',[[0,'關'],[1,'開']]],['photo','材質',[[0,'簡化'],[1,'實拍']]],['mir','鏡面反射',[[0,'關'],[1,'開']]]];
X.wantAA=s=>s.q==='custom'&&s.gfx?!!s.gfx.aa:s.q==='high';
/* 音量列：主畫面和設定共用 */
const VOL=[['sys','系統音效','倒數、獎金、壓線警示'],['ui','介面音效','選單按鈕'],['eng','引擎音效','引擎和排氣'],['env','環境音效','風聲、輪胎、蟲鳴、喇叭、撞擊']];
const vr=r=>`<label class="rng"><input type="range" min="0" max="100" step="5" value="${S.vol[r[0]]}" data-vol="${r[0]}" aria-label="${r[1]}音量"><output>${S.vol[r[0]]}</output></label>`;
X.volMenu=()=>VOL.map(r=>`<div title="${r[2]}"><span>${r[1]}</span>${vr(r)}</div>`).join('');
X.DEF={vol:{sys:70,ui:70,eng:70,env:70},ride:X.PRESETS.std.ride,sens:{steer:5,gas:5,brake:5},gfx:null,cap:60,autoRes:true};
X.presetOf=r=>{for(const k in X.PRESETS){const p=X.PRESETS[k].ride;if(Object.keys(p).every(q=>p[q]===r[q]))return k}return'custom'};
X.aided=r=>r.assist>0||r.ab;
X.chips=(r,scooter)=>{const o=[];if(r.assist>0)o.push(['as','循跡 '+(r.assist>.5?'強':'弱')]);if(r.ab)o.push(['ab','自動煞車']);if(!o.length)o.push(['no','無輔助']);if(r.abs)o.push(['abs','ABS']);if(r.tcs)o.push(['tcs','TCS']);if(!scooter)o.push(['gr',r.gear==='manual'?'手排':'自排']);if(r.split)o.push(['sp','前後煞分開']);return o};
X.init=(s,h)=>{S=s;hooks=h;for(const k in S.vol)Sound.setVol(k,S.vol[k]);
  const vol=e=>{const k=e.target.dataset&&e.target.dataset.vol;if(!k)return;const v=+e.target.value;S.vol={...S.vol,[k]:v};Sound.init();Sound.setVol(k,v);document.querySelectorAll(`[data-vol=${k}]`).forEach(q=>{q.value=v;q.nextElementSibling.textContent=v});if(e.type==='change'){hooks.save();Sound.preview(k)}};
  document.addEventListener('input',vol);document.addEventListener('change',vol);
  $('settings').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;msg='';
    if(d.tab){tab=d.tab;cap=null}
    else if(d.preset)S.ride={...X.PRESETS[d.preset].ride};
    else if(d.ride){const row=RIDE.find(r=>r[0]===d.ride);S.ride={...S.ride,[d.ride]:row[2][+d.i][0]};if(d.ride==='split'&&S.ride.split&&!Input.map.rear){tab='keys';cap='rear';msg='前後煞已分開，請指定後煞的按鍵'}}
    else if(d.key)cap=cap===d.key?null:d.key;
    else if(d.act==='resetkeys'){Input.map=Input.defaults();cap=null;msg='已恢復預設按鍵';if(S.ride.split)msg+='，後煞需要重新指定'}
    else if(d.q){S.q=d.q;if(d.q==='custom'&&!S.gfx)S.gfx=hooks.currentGfx();dirty=true}
    else if(d.gfx){S.gfx={...S.gfx,[d.gfx]:GFX.find(r=>r[0]===d.gfx)[2][+d.i][0]};dirty=true}
    else if(d.cap)S.cap=+d.cap;else if(d.act==='autores')S.autoRes=!S.autoRes;
    else if(d.act==='close'){X.close();return}
    hooks.save();draw()});
  $('settings').addEventListener('input',e=>{if(e.target.dataset.sens){S.sens={...S.sens,[e.target.dataset.sens]:+e.target.value};e.target.nextElementSibling.textContent=e.target.value;hooks.save()}});
  $('intro').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;S.ride={...X.PRESETS[b.dataset.preset].ride};S.rideSet=1;hooks.save();$('intro').classList.remove('on');hooks.changed()})};
X.open=t=>{tab=t||'ride';cap=null;msg='';dirty=false;draw();$('settings').classList.add('on');$('settings').querySelector('[data-act=close]').focus()};
X.close=()=>{$('settings').classList.remove('on');cap=null;hooks.save();hooks.changed(dirty);dirty=false};
X.isOpen=()=>$('settings').classList.contains('on')||$('intro').classList.contains('on');
X.intro=()=>{$('introCards').innerHTML=Object.entries(X.PRESETS).map(([k,p])=>`<button data-preset="${k}" class="${k==='std'?'rec':''}"><b>${p.name}</b><ul>${p.pts.map(t=>`<li>${t}</li>`).join('')}</ul></button>`).join('');$('intro').classList.add('on')};
/* 回傳 true 表示此按鍵已被設定視窗處理 */
X.key=e=>{if(!X.isOpen())return false;if($('intro').classList.contains('on'))return true;
  if(cap){e.preventDefault();if(e.code==='Escape'){cap=null;msg=''}else if(!Input.allowed(e.code))msg='這個鍵不能用：瀏覽器或系統會攔截它';else{const n=k=>Input.ACTIONS.find(a=>a[0]===k)[1],was=Input.bind(cap,e.code);msg=`${n(cap)} 改為 ${Input.label(e.code)}`+(was?`；${n(was)} 改為 ${Input.label(Input.map[was])}`:'');cap=null;hooks.save()}draw();return true}
  if(e.code==='Escape')X.close();return true};
/* 顯示目前用的顯示卡；內顯時提醒可以改用獨立顯卡 */
let gpu;function gpuNote(){if(gpu===undefined){gpu='';try{const g=G.R.getContext(),e=g.getExtension('WEBGL_debug_renderer_info'),s=String(e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):'');gpu=(/ANGLE \([^,]*, ([^,(]*(?:\([RTM]+\)[^,(]*)*)/.exec(s)||[0,s])[1].replace(/\((R|TM)\)/g,'').replace(/ (Direct3D|OpenGL|Vulkan).*/,'').trim()}catch{}}
  const esc=gpu.replace(/[<>&]/g,''),low=/Intel|UHD|Iris|Radeon Graphics|Vega/i.test(gpu),win=/Windows/.test(navigator.userAgent);
  return`<p class="stip">${esc?'目前使用的顯示卡：'+esc+'。':''}${low&&win?'這是內建顯示卡。電腦若另有獨立顯卡，到 Windows「設定 → 系統 → 顯示器 → 圖形」把瀏覽器設成「高效能」，重開瀏覽器後會順很多。':''}${X.wantAA(S)!==!!G.aa?'抗鋸齒的變更，重新整理網頁後生效。':''}</p>`}
const seg=(attr,row,val,cur)=>`<div class="seg">${row[2].map((o,i)=>`<button data-${attr}="${row[0]}" data-i="${i}" aria-pressed="${o[0]===cur}">${o[1]}</button>`).join('')}</div>`;
function draw(){const P=X.presetOf(S.ride);let h=`<div class="tabs">${[['ride','騎法'],['keys','按鍵'],['snd','音量'],['gfx','畫質']].map(t=>`<button data-tab="${t[0]}" aria-pressed="${t[0]===tab}">${t[1]}</button>`).join('')}</div><div class="sbody">`;
  if(tab==='ride'){h+=`<div class="srow"><div><b>快速選擇</b><small>${P==='custom'?'目前是自訂組合':X.PRESETS[P].d}</small></div><div class="seg">${Object.entries(X.PRESETS).map(([k,p])=>`<button data-preset="${k}" aria-pressed="${k===P}">${p.name}</button>`).join('')}</div></div>`+RIDE.map(r=>`<div class="srow"><div><b>${r[1]}</b><small>${r[3]}</small></div>${seg('ride',r,0,S.ride[r[0]])}</div>`).join('')+`<p class="stip">${hooks.inRun()?'騎法的變更會從下一趟開始生效。':''}${X.aided(S.ride)?'開了循跡輔助或自動煞車，成績會記在「有輔助」組。':'成績會記在「無輔助」組。'}</p>`}
  else if(tab==='keys'){h+=`<div class="keysgrid">${Input.ACTIONS.map(a=>`<button data-key="${a[0]}" class="kb${cap===a[0]?' cap':''}${!Input.map[a[0]]&&(a[0]!=='rear'||S.ride.split)?' miss':''}"><span>${a[1]}</span><b>${cap===a[0]?'按任一鍵…':Input.label(Input.map[a[0]])}</b></button>`).join('')}</div>`+SENS.map(r=>`<div class="srow"><div><b>${r[1]}</b><small>數字越大，按下後力道上得越快</small></div><label class="rng"><input type="range" min="1" max="10" step="1" value="${S.sens[r[0]]}" data-sens="${r[0]}" aria-label="${r[1]}"><output>${S.sens[r[0]]}</output></label></div>`).join('')+`<button data-act="resetkeys" class="mini">恢復預設按鍵</button>`}
  else if(tab==='snd')h+=VOL.map(r=>`<div class="srow"><div><b>${r[1]}</b><small>${r[2]}</small></div>${vr(r)}</div>`).join('')+`<p class="stip">70 是標準音量，0 是靜音。按 ${Input.label(Input.map.mute)} 可以隨時全部靜音。</p>`;
  else{h+=`<div class="srow"><div><b>畫質</b><small>關閉設定後才會重新鋪設場景</small></div><div class="seg">${[['low','順暢'],['mid','均衡'],['high','精細'],['custom','自訂']].map(q=>`<button data-q="${q[0]}" aria-pressed="${q[0]===S.q}">${q[1]}</button>`).join('')}</div></div>`;
    if(S.q==='custom')h+=GFX.map(r=>`<div class="srow"><div><b>${r[1]}</b></div>${seg('gfx',r,0,S.gfx[r[0]])}</div>`).join('');
    h+=`<div class="srow"><div><b>FPS 上限</b><small>固定 60 最穩；顯示卡夠力再選跟隨螢幕</small></div><div class="seg">${[[30,'30'],[60,'60'],[0,'跟隨螢幕']].map(c=>`<button data-cap="${c[0]||'0'}" aria-pressed="${S.cap===c[0]}">${c[1]}</button>`).join('')}</div></div><div class="srow"><div><b>自動調整解析度</b><small>掉幀時自動降低解析度，順了再調回來</small></div><div class="seg"><button data-act="autores" aria-pressed="${S.autoRes}">${S.autoRes?'開':'關'}</button></div></div>`}
  if(tab==='gfx')h+=gpuNote();
  h+=`</div><p class="smsg" role="status">${msg}</p><button data-act="close" class="pri">完成</button>`;const el=$('sbox'),y=el.querySelector('.sbody')?.scrollTop||0,f=el.contains(document.activeElement)?document.activeElement.dataset:null,sel=f&&Object.keys(f).map(k=>`[data-${k}="${f[k]}"]`).join('');el.innerHTML=h;if(sel)el.querySelector(sel)?.focus({preventScroll:true});if(y)el.querySelector('.sbody').scrollTop=y}
})();
