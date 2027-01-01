/* 遊戲主流程 */
(function(){
const $=id=>document.getElementById(id),T=Track,{clamp,lerp,sstep}=T;const G=window.G={state:'load'};
const store={get(k,d){try{const v=JSON.parse(localStorage.getItem('r136.'+k));return v??d}catch{return d}},set(k,v){try{localStorage.setItem('r136.'+k,JSON.stringify(v))}catch{}}};
const COURSES=[
 {id:'sprint',name:'赤崁頂衝刺',from:'樹頭寮',to:'赤崁頂',a:11197,b:14822,desc:'最陡最彎的精華段，連續爬升三百公尺',lv:'推薦'},
 {id:'climb',name:'登山王',from:'蝙蝠洞',to:'赤崁頂',a:6885,b:14822,desc:'從蝙蝠洞出發，緩坡暖胎後一路拉高',lv:'進階'},
 {id:'full',name:'136 全程',from:'一江橋',to:'赤崁頂',a:290,b:14822,desc:'車友口中的「你 136 幾分？」就是這段',lv:'耐力'},
 {id:'down',name:'下山王',from:'赤崁頂',to:'樹頭寮',a:14750,b:11160,desc:'反向下坡，煞車點就是一切',lv:'困難'},
 {id:'guoxing',name:'國姓後山',from:'赤崁頂',to:'國姓',a:14910,b:26060,desc:'翻過山頭往南投，路窄彎密車更少',lv:'長程'}];
const S=G.S=Object.assign({course:'sprint',bike:'scooter',time:'noon',q:matchMedia('(pointer:coarse)').matches?'low':'mid',traffic:true},Settings.DEF,store.get('set',{}));
S.ride={...Settings.DEF.ride,...S.ride};S.sens={...Settings.DEF.sens,...S.sens};S.vol={...Settings.DEF.vol,...S.vol};if(S.gfx&&S.gfx.mir===undefined)S.gfx={...S.gfx,mir:1};delete S.as;if(S.gfx&&S.gfx.aa===undefined)S.gfx={...S.gfx,aa:0};if(!S.pf){S.pf=1;S.cap=S.cap||60} // 改為預設固定 60，只轉換一次
  S.pad={...Pad.DEF,...S.pad};if(S.keys)Input.load(S.keys);
try{for(const k of Object.keys(localStorage))if(/^r136\.(best|ghost)\./.test(k)&&k.split('.')[2]!==Bike.ver(k.split('.')[4]))localStorage.removeItem(k)}catch{} // 舊物理的紀錄作廢
const recKey=(c,b)=>[Bike.ver(b),c,b,S.traffic?'t':'n',Settings.aided(S.ride)?'a':'m'].concat(Garage.modded(b)?['x']:[]).join('.'); // 改裝車另成一組
const groupText=()=>(S.traffic?'有車流':'無車流')+'・'+(Settings.aided(S.ride)?'有輔助':'無輔助')+'・'+(Garage.modded(S.bike)?'改裝':'原廠');
let beam,R,scene,cam,phys,bike,head,ghost,ghostBike,run,gates=[],last=0,menuT=0,camMode=0,camH=0,camP=new THREE.Vector3(),fov=62,shake=0,prT=0,fps=60,prScale=1;
Garage.load({get:store.get,set:store.set,
  opened:()=>{phys.reset(phys.s);show('garage')},closed:b=>{phys.v=9;setBike(S.bike);show('menu');refreshUI()},
  select:b=>selectBike(b),refresh:()=>setBike(S.bike),sound:()=>Sound.good(4)},S.bike);
if(Garage.isNew&&!Garage.owned(S.bike)){S.bike='scooter'} // 第一次有車庫：從已擁有的白牌開始
const course=()=>COURSES.find(c=>c.id===S.course)||COURSES[0];
let view=null; // 物理狀態在兩個固定步之間的內插，畫面與鏡頭都用它
const IK=['x','y','z','h','lean','slope','zf','zr','yaw','wh'];let prev=null,prevT=0;
function snap(){prev=prev||{};for(const k of IK)prev[k]=phys[k];prevT=phys.nT}
function interp(a){if(!view||Object.getPrototypeOf(view)!==phys)view=Object.create(phys);if(!prev||prevT!==phys.nT)snap();for(const k of IK)view[k]=lerp(prev[k],phys[k],a);G.view=view}
/* ---------- 輸入 ---------- */
let auto=false;const playing=()=>G.state==='ride'||G.state==='count';
const muteBtn=()=>{$('snd').textContent=Sound.toggle()?'音效 開':'音效 關'},nextCam=()=>{camMode=(camMode+1)%3};
const horn=()=>{if(playing()){Sound.horn();Traffic.signal(phys)}};
let beamT=0,odo=store.get('odo',0);const flash=()=>{if(playing()){beamT=.62;Sound.tick();Traffic.signal(phys)}}; // 閃兩下大燈
/* 大燈：自動（夜間才亮）、常開、常關 */
const lightOn=()=>S.light==='on'||S.light!=='off'&&!!World.time.night,lightName=()=>Settings.LIGHT.find(l=>l[0]===S.light)[1];
const nextLight=()=>{const L=Settings.LIGHT.map(l=>l[0]);S.light=L[(L.indexOf(S.light)+1)%L.length];save();if(playing())pop('大燈 '+lightName(),'',S.light==='auto'?'夜間才會亮':'')};
let tipped=false;function tips(){if(tipped||G.state!=='ride'||(S.tipH||0)>=3||!Traffic.blocked(phys))return;tipped=true;S.tipH=(S.tipH||0)+1;save();pop('前車擋路','',`按 ${Input.label(Input.map.horn)} 喇叭或 ${Input.label(Input.map.flash)} 閃大燈，對方會靠邊`)}
const cfg=()=>run&&G.state!=='menu'?run.ride:S.ride; // 騎乘中固定用出發時的騎法
const gearKey=n=>{if(cfg().gear==='manual'&&playing())phys.shift(n)};
addEventListener('keydown',e=>{Sound.init();if(Settings.key(e)||Garage.key(e))return;const act=Input.actionOf(e.code),mod=e.ctrlKey||e.metaKey||e.altKey;
  if(playing()&&act&&!mod)e.preventDefault();if(e.repeat)return;Input.press(e.code);
  if(e.code==='Escape'){if(playing())pause();else if(G.state==='pause')resume();return}
  if(G.state==='menu'&&e.code==='Enter'&&!/BUTTON|INPUT/.test(document.activeElement.tagName)){start();return}
  if(act==='mute'&&!mod)muteBtn();if(!playing())return;
  if(act==='cam')nextCam();else if(act==='reset')respawn();else if(act==='horn')horn();else if(act==='flash')flash();else if(act==='light')nextLight();else if(act==='up')gearKey(1);else if(act==='down')gearKey(-1)});
/* 搖桿按鍵 */
Pad.init(S.pad,{act:k=>{Sound.init();if(k==='pause'){if(playing())pause();else if(G.state==='pause'&&!Settings.isOpen())resume();else if(G.state==='menu'&&!Settings.isOpen()&&!Garage.isOpen())start();return}
    if(k==='back'){dispatchEvent(new KeyboardEvent('keydown',{code:'Escape'}));Input.release('Escape');return}
    if(k==='cam')nextCam();else if(k==='reset')respawn();else if(k==='horn')horn();else if(k==='flash')flash();else if(k==='light')nextLight();else if(k==='up')gearKey(1);else if(k==='down')gearKey(-1)},
  found:n=>{if(playing())pop('搖桿已連接','',n);Settings.padDone();if(G.state==='menu')refreshUI()},lost:()=>{if(playing()){pause();pop('搖桿已中斷','bad','接回後可以繼續騎')}Settings.padDone('搖桿已中斷');if(G.state==='menu')refreshUI()},
  bound:k=>{save();Settings.padDone(k?'已更新：'+[...Pad.AX,...Pad.BT].find(q=>q[0]===k)[1]+' → '+Pad.label(k):'時間到，沒有收到操作')}});
addEventListener('keyup',e=>Input.release(e.code));addEventListener('blur',()=>{Input.clear();if(playing())pause()});
/* ---------- 啟動 ---------- */
async function boot(){try{
  await T.load();G.aa=Settings.wantAA(S);R=new THREE.WebGLRenderer({antialias:G.aa,powerPreference:'high-performance'});R.domElement.addEventListener('webglcontextlost',()=>{if(playing())pause();const slow=fps<35&&S.q!=='low';if(slow){S.q='low';save()}$('load').classList.remove('off');$('ltx').textContent='顯示卡暫時中斷，正在重新載入'+(slow?'並改用順暢畫質…':'…');setTimeout(()=>location.reload(),2500)});R.shadowMap.enabled=true;R.shadowMap.type=THREE.BasicShadowMap;R.toneMapping=THREE.ACESFilmicToneMapping;$('view').appendChild(R.domElement);World.renderer=R;G.R=R;
  scene=G.scene=new THREE.Scene();cam=G.cam=new THREE.PerspectiveCamera(62,1,.12,16000);
  World.init(scene,S.q,S.gfx);$('ltx').textContent=World.Q.simple?'正在鋪設 136 縣道…':'載入實拍材質…';await World.prepare();World.setTime(S.time);Traffic.init(scene);
  head=new THREE.SpotLight('#ffe9c4',0,170,.7,1,1.15);head.visible=false;scene.add(head,head.target);beam=new THREE.Sprite(new THREE.SpriteMaterial({map:World.mats.lampG.map,color:'#eaf2ff',blending:THREE.AdditiveBlending,depthWrite:false}));beam.visible=false;beam.scale.setScalar(1.5);scene.add(beam);
  size();addEventListener('resize',size);buildUI();toMenu();await prebuild(phys.x,phys.z);$('load').classList.add('off');if(!S.rideSet)Settings.intro();requestAnimationFrame(loop)}
  catch(e){console.error(e);$('ltx').textContent='無法啟動 3D 畫面：'+e.message+'。請改用新版 Chrome / Edge，並確認已開啟硬體加速。'}}
function size(){const w=innerWidth,h=innerHeight;R.setPixelRatio((World.Q.abs?World.Q.pr:Math.min(devicePixelRatio,World.Q.pr))*prScale);R.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix()}
async function prebuild(x,z,txt){$('load').classList.remove('off');$('ltx').textContent=txt||'正在鋪設 136 縣道…';let n=World.stream(x,z,1),tot=n+1;while(n>0){n=World.stream(x,z,3);$('lbar').style.width=(100*(1-n/tot))+'%';await new Promise(r=>setTimeout(r,0))}R.compile(scene,cam)}
/* 人車分離：摔車時藏起車上的騎士，換成會飛出去的假人 */
let dummy=null;const obs=[];
function eject(hard){dropDummy();dummy=G.dummy=Bike.dummy(bike);Bike.throwDummy(dummy,phys,hard);scene.add(dummy.root);bike.rider.visible=false}
function dropDummy(){if(dummy){scene.remove(dummy.root);dummy.root.traverse(q=>q.geometry&&q.geometry.dispose());dummy=G.dummy=null}if(bike)bike.rider.visible=true}
function setBike(t){dropDummy();if(bike){scene.remove(bike.root);bike.root.traverse(q=>{q.geometry&&q.geometry.dispose();q.skeleton&&q.skeleton.dispose()})}bike=G.bike=Bike.build(t,false,Garage.skin(t));scene.add(bike.root);bike.shape=Hit.body(bike,t+(bike.av?'p':'l'))}
function nightLight(){head.visible=!!World.time.night;head.intensity=World.time.night?520:0}
function dropGates(){for(const g of gates){(g.userData.posts||[]).forEach(T.dropPost);scene.remove(g);g.traverse(q=>{if(q.isMesh){q.geometry.dispose();if(q.material.emissiveMap&&q.material.emissiveMap===q.material.map&&!Object.values(World.mats).includes(q.material)){q.material.map.dispose();q.material.dispose()}}})}gates=[]}
function toMenu(){G.state='menu';dropGates();Traffic.clear();if(ghostBike){scene.remove(ghostBike.root);ghostBike=null}setBike(S.bike);phys=G.phys=new Bike.Phys(S.bike,12050,1);phys.v=9;nightLight();show('menu');refreshUI()}
G.applyTime=async k=>{const was=World.time.night;S.time=k;save();World.setTime(k);nightLight();if(!!was!==!!World.time.night)World.clear();setBike(S.bike);Sound.time(k);await prebuild(phys.x,phys.z,'等天色…');$('load').classList.add('off')};
const save=()=>{S.keys=Input.map;store.set('set',S)};
async function applyGfx(){G.busy=1;World.setQuality(S.q,S.gfx);if(!World.Q.simple){$('load').classList.remove('off');$('ltx').textContent='載入實拍材質…';await World.prepare()}World.setTime(S.time);setBike(S.bike);World.clear();World.lite=false;prScale=1;arReset();size();G.busy=1;await prebuild(phys.x,phys.z,'重新鋪設…');if(ghostBike){const g=ghostBike;scene.remove(g.root);ghostBike=Bike.build(S.bike,true,Garage.skin(S.bike));ghostBike.root.visible=false;scene.add(ghostBike.root)}G.busy=0;if(G.state==='pause'){interp(1);render(0)}$('load').classList.add('off');last=performance.now()}
G.applyGfx=applyGfx;
/* 參考時間：同一套物理讓 AI 跑一次 */
const parC={};function par(c,b){const k=c.id+b+(Garage.modded(b)?Garage.levels(b):'');if(parC[k])return parC[k];const dir=c.b>c.a?1:-1,p=new Bike.Phys(b,c.a,dir,{spec:Garage.spec(b)});let t=0;const dt=1/60;while((c.b-p.s)*dir>0&&t<2400){p.step(Bike.ai(p,.8),dt);t+=dt}return parC[k]=t}
G.par=par;
async function start(){if(G.busy)return;G.busy=1;Sound.init();Sound.time(S.time);Sound.engine(Garage.spec(S.bike));save();const c=course(),dir=c.b>c.a?1:-1;show(null);dropGates();
  World.clear();Traffic.clear();setBike(S.bike);phys=G.phys=new Bike.Phys(S.bike,c.a,dir,{...S.ride,spec:Garage.spec(S.bike)});Input.zero();document.activeElement?.blur?.();$('load').classList.remove('off');$('ltx').textContent=c.from+' → '+c.to;$('lbar').style.width='0';if(S.traffic)await Traffic.warm();await prebuild(phys.x,phys.z,c.from+' → '+c.to);warmCrash();
  gates.push(World.gate(c.a+dir*9,dir,c.from+' 出發','縣道 136 ・ '+c.name),World.gate(c.b,dir,c.to,'縣道 136 ・ 終點','#a62a1c'));
  const key=recKey(c.id,S.bike),trial=!Garage.owned(S.bike),best=trial?null:store.get('best.'+key,null);ghost=trial?null:store.get('ghost.'+key,null);if(ghostBike)scene.remove(ghostBike.root);ghostBike=null;if(ghost){ghostBike=Bike.build(S.bike,true,Garage.skin(S.bike));ghostBike.root.visible=false;scene.add(ghostBike.root)}
  const cs=T.corners.filter(q=>dir>0?q.s0>c.a+15&&q.s1<c.b-5:q.s1<c.a-15&&q.s0>c.b+5);if(dir<0)cs.reverse();
  run=G.run={trial:!Garage.owned(S.bike),ride:{...S.ride},c,dir,key,best,t:0,cd:3.4,cs,ci:0,cur:null,money:0,inc:{corner:0,clean:0,finish:0,medal:0,pb:0},combo:0,maxCombo:0,grades:{S:0,A:0,B:0,C:0},cross:0,crossT:0,line:{t:0,off:9,on:false,lvl:0,pass:false},cleanS:c.a,crash:0,maxV:0,maxL:0,rec:[],recT:0,par:par(c,S.bike)*.97,len:Math.abs(c.b-c.a),wrong:0,group:groupText()};
  camH=phys.h;camP.set(phys.x-Math.sin(phys.h)*9,phys.y+3.4,phys.z-Math.cos(phys.h)*9);buildProfile();hudStatic();$('load').classList.add('off');show('hud');G.state='count';G.busy=0;tipped=false;beamT=0;Bike.cluster.boot();arReset();last=performance.now()}
G.start=start;
/* 撞車用的假人先編譯一次著色器（每種畫質和天色各一次） */
const warmed=new Set();function warmCrash(){const k=S.q+S.time+World.photo+S.bike;if(warmed.has(k))return;warmed.add(k);const L=[Bike.dummy(bike).root];if(S.traffic)L.push(Traffic.dummyFor('cyclist'),Traffic.dummyFor('moped'));for(const r of L){r.position.set(phys.x,phys.y+1,phys.z);scene.add(r)}cam.position.set(phys.x+4,phys.y+2,phys.z+4);cam.lookAt(phys.x,phys.y+1,phys.z);R.compile(scene,cam);R.render(scene,cam);for(const r of L){scene.remove(r);r.traverse(q=>q.geometry&&!q.userData.shared&&q.geometry.dispose())}}
function pause(){if(G.state!=='ride'&&G.state!=='count')return;G.prev=G.state;G.state='pause';Sound.set(phys,false);$('pause').classList.add('on')}
function resume(){G.state=G.prev;$('pause').classList.remove('on');document.activeElement?.blur?.();Input.zero();last=performance.now()}
function respawn(){if(G.state!=='ride')return;dropDummy();phys.reset(Traffic.clearS(phys.s,phys.dir));phys.v=4;camH=phys.h;bike.root.visible=true}
/* ---------- 迴圈 ---------- */
let acc=0,tick=0,ri=1000/60,riB=99,riN=0;const STEP=1/120;
/* FPS 顯示：每半秒統計一次真正畫出的格數；暫停或切走分頁時重新計算 */
let fpN=0,fpT=0;function fpsShow(now){if(!S.showFps)return;const d=now-fpT;if(d<500)return;if(fpN&&d<1500){const f=Math.round(fpN*1000/d),e=$('fps');e.textContent=f+' FPS';g=Math.min(S.cap||60,60);e.className=f<g*.6?'bad':f<g*.85?'mid':''}fpN=0;fpT=now}
function loop(now){requestAnimationFrame(loop);fpsShow(now);
  const gap=now-tick;tick=now;if(gap>2){riB=Math.min(riB,gap);if(++riN>=90){ri=riB<40?riB:ri;riB=99;riN=0}} // 量螢幕更新間隔
  if(S.cap){const k=Math.max(1,Math.round(1000/S.cap/ri));if(now-last<(k-.5)*ri)return} // 固定每 k 次更新畫一次，避免忽快忽慢
  const dt=Math.min(.05,(now-last)/1000||.016);last=now;if(document.hidden)return;frame(dt)}
/* 自動解析度：掉幀時一次降到位；升回去若又掉幀，這趟就不再試 */
let arN=0,arT=0,arOk=0,arMax=1,arUp=0,arLow=0;const arReset=()=>{arN=arT=arOk=arUp=arLow=0;arMax=1};
function autoRes(dt){fps=lerp(fps,1/Math.max(dt,.001),.04);if(!playing())return;arN++;arT+=dt;if(arT<1.5)return;const f=arN/arT;arN=arT=0;if(!S.autoRes){if(prScale!==1){prScale=1;size()}return}
  const want=Math.min(S.cap||60,60)*(S.cap?.9:1);let q=prScale;
  if(f<want*.88){if(arUp){arMax=arUp;arUp=0}if(q<=.71&&!World.lite)World.lite=true;else q=Math.max(World.lite?.5:.7,q*clamp(f/want,.7,.93));arOk=0;if(prScale<=.51&&f<42&&++arLow===3&&(S.q!=='low'))pop('畫面吃力','','暫停後到設定，把畫質改成「順暢」')}
  else if(f>want*.95){arLow=0;if(arUp)arUp=0;if(++arOk>=5&&q<arMax-.04){arUp=q;q=Math.min(arMax,q+.1);arOk=0;if(q>=arMax)q=arMax}}
  q=Math.round(q*20)/20;if(Math.abs(q-prScale)>.01){prScale=q;size()}}
G.fps=()=>fps;
function frame(dt){Pad.poll(dt,playing());if(Settings.padTab())Pad.show();
  if(G.state==='pause'||G.busy)return;phys.shape=bike.shape;autoRes(dt);acc+=dt;
  if(G.state==='count'){const o=run.cd;run.cd-=dt;const n=Math.ceil(run.cd);if(n!==Math.ceil(o)&&n<=3&&n>=1)Sound.beep(0);$('cd').textContent=run.cd>3?'':n>0?n:'';if(run.cd<=0){G.state='ride';Sound.beep(1);pop('出發','go');$('cd').textContent=''}
    const i=Input.update(dt,cfg(),S.sens);phys.thr=i.thr;phys.bf=i.bf;phys.br=i.br;phys.brk=Math.max(i.bf,i.br);phys.rpm=lerp(phys.rpm,phys.sp.idle+i.thr*(phys.sp.red*.55),Math.min(1,dt*8));acc=0;snap()}
  if(Garage.isOpen()){acc=0;snap()}
  while(acc>=STEP){acc-=STEP;snap();
    if(G.state==='menu'||G.state==='done'||auto){const i=Bike.ai(phys,G.state==='menu'?.42:.72);if(G.state==='menu')i.thr=Math.min(i.thr,phys.v>13?0:.5);if(G.state==='done'){i.thr=0;i.brk=phys.v>.4?.4:0;if(phys.v<.4)phys.v=0}phys.step(i,STEP)}
    else if(G.state==='ride')phys.step(Input.update(STEP,cfg(),S.sens),STEP);
    if(G.state==='ride')rules(STEP)}
  if(G.state==='menu'&&phys.s>14500){phys.reset(11300);phys.v=9;camP.set(phys.x,phys.y+3,phys.z)}
  if(dummy)Bike.stepDummy(dummy,dt,Traffic.top(dummy));obs.length=0;if(dummy)obs.push({s:dummy.s,d:dummy.d,v:0});
  interp(acc/STEP);
  if(G.state==='ride'||G.state==='count'||G.state==='done'){Traffic.update(phys,G.state==='count'?0:dt,[Math.min(run.c.a,run.c.b)+30,Math.max(run.c.a,run.c.b)-20],S.traffic?(phys.s<7400?7:5):0,obs);tips();playGhost();hud(dt);if(G.state==='ride')Pad.feel(phys)}
  World.stream(phys.x+Math.sin(phys.h)*World.Q.R*.35,phys.z+Math.cos(phys.h)*World.Q.R*.35,1,phys.x,phys.z);
  render(dt);hear();Sound.set(phys,G.state==='ride'||G.state==='count')}
/* 兩側擋土牆的回音；最近一台車的聲音 */
function hear(){const i=T.sideI(phys.s),w=q=>T.side[q][i]===1?Math.min(1,T.wallH[q][i]/2.6):0;phys.echo=.05+.17*(w(0)+w(1));if(!playing())return;let b=null,bd=45;for(const c of Traffic.list){const d=Math.abs(c.s-phys.s);if(d<bd&&!c.down&&c.k!=='cyclist'){bd=d;b=c}}
  if(!b||phys.crash){Sound.pass(null);return}const q=b.g.position,x=q.x-phys.x,z=q.z-phys.z,s=Math.sin(phys.h),c=Math.cos(phys.h),dz=x*s+z*c;Sound.pass({dx:-(x*c-z*s),dz,spd:b.v,v:(phys.v-b.v*b.dir*phys.dir)*Math.sign(dz),big:b.k==='truck',small:b.k==='moped',el:b.t==='ev'||b.t==='elec'})}
/* 前方彎道在目前車速下需要的傾角（正＝右彎），騎士用來提早挪身體 */
function curveAhead(p){const o=curveAhead.o||(curveAhead.o={});let k=0;for(const t of[.35,.7,1.05])k-=T.at(clamp(p.s+p.dir*p.v*t,0,T.len),o).k*p.dir/3;return Math.atan(p.v*p.v*k/9.81)}
function render(dt){const p=view;potholes(p,dt);
  const bump=p.v>1?(Math.random()-.5)*Math.min(.003,p.v*.0001)*(p.off?4:1):0; // 只剩細微震動，坑洞和路面起伏交給避震
  Bike.pose(bike,{x:p.x,y:p.y,z:p.z,h:p.h,yaw:p.yaw,lean:p.lean,slope:p.slope,zf:p.zf,zr:p.zr,wh:p.wh,v:p.lockF&&p.lockR?0:p.v,steerVis:p.steer*(p.v<6?1.6:.5)+clamp(phys.vf*.35,-.25,.25),brk:p.brk,bump,lit:lightOn(),pre:curveAhead(p)},dt);if(!p.crash)bike.shape.update();
  const on=lightOn(),ng=!!World.time.night,fpv=camMode===2&&playing()&&!p.crash;bike.lampM.color.set(on?'#fffbe8':ng?'#17181b':'#a3a29c');camera(dt);
  beamT=Math.max(0,beamT-dt);const lit=beamT>.38||beamT>0&&beamT<.24;beam.visible=lit||on&&!fpv;if(lit){beam.scale.setScalar(1.5);beam.position.set(p.x+Math.sin(p.h)*1.15,p.y+.9,p.z+Math.cos(p.h)*1.15)}else if(on){beam.scale.setScalar(ng?.95:.6);bike.root.updateMatrixWorld(true);bike.body.localToWorld(beam.position.copy(bike.lampAt))}$('beam').classList.toggle('on',lit);$('beam').classList.toggle('lo',on&&!lit);
  dashT+=dt;if(bike.type==='scooter'){if(dashT>.032){const c=cfg();if(G.state==='ride'){const o=odo;odo+=p.v*dashT/1000;if(!auto&&(odo*10|0)!==(o*10|0))store.set('odo',odo)}dashT=0;Bike.dashS({kmh:p.v*3.6,rpm:p.rpm,beam:lit,abs:c.abs,tcs:c.tcs,absOn:p.absOn>0,tcsOn:p.tcsOn>0,km:odo})}}else if(dashT>.12){dashT=0;Bike.dash(Math.round(p.v*3.6),p.rpm/p.sp.red)}
  if(head.visible){head.intensity=lit?1500:on?520:0;const f=v3.set(Math.sin(p.h),0,Math.cos(p.h));head.position.set(p.x,p.y+1,p.z).addScaledVector(f,.7);const hh=p.h-p.lean*.35;head.target.position.set(p.x+Math.sin(hh)*22,p.y+Math.sin(p.slope)*22-.6,p.z+Math.cos(hh)*22);head.target.updateMatrixWorld()}
  World.update(cam,v3.set(p.x+Math.sin(p.h)*26,p.y,p.z+Math.cos(p.h)*26),dt);R.render(scene,cam);fpN++;World.Mirror.update({R,scene,cam,p,bike,fp:camMode===2&&playing()&&!p.crash},dt)}
const v3=new THREE.Vector3();
/* 壓過坑洞：車身一沉、鏡頭一震、一聲悶響；只有感覺，不影響抓地力和秒數 */
let hs=0,jolt=0,jT=0,dashT=0;function potholes(p,dt){jolt*=Math.exp(-dt*9);jT+=dt;if(phys.bot){if(!p.crash&&playing()&&phys.bot>.3){shake=Math.max(shake,phys.bot*.4);Sound.thud(phys.bot*.6)}phys.bot=0} // 避震觸底
  if(phys.land){const f=phys.land;phys.land=0;if(!p.crash){phys.kick(f*1.3,true);if(playing()){shake=Math.max(shake,f*.35);Sound.thud(f*.8)}}}const a=Math.min(hs,p.s),b=Math.max(hs,p.s);hs=p.s;if(b-a>6||b-a<1e-4||p.crash||p.v<3)return;const H=T.holes;let l=0,r=H.length;while(l<r){const m=l+r>>1;H[m].s<a?l=m+1:r=m}for(;l<H.length&&H[l].s<b;l++){const h=H[l];if(Math.abs(h.d-p.d)>h.r+.08)continue;const f=h.b*Math.min(1,p.v/16);if(f>jolt*.6){jolt=Math.max(jolt,f);phys.kick(f);if(playing()){shake=Math.max(shake,f*.38);Sound.thud(f);Pad.shake(f*.9,f*.5,120)}}}}
G.frame=frame;
/* ---------- 規則 / 獎金（只賺不扣） ---------- */
const TRIAL=.5; // 試騎（還沒買的車）獎金折半
const PAY={S:300,A:200,B:100,C:40,cleanKm:150,finishKm:100,medalKm:{金:200,銀:100,銅:50},pb:300};
const cash=n=>'$'+Math.round(n).toLocaleString();
const wallet=()=>store.get('wallet',0);
function earn(n,cat){n=Math.round(n*(run.trial?TRIAL:1));if(auto||n<=0)return 0;run.money+=n;run.inc[cat]+=n;store.set('wallet',wallet()+n);return n}
/* 雙黃線：全程即時判定。d 為輪胎到中線的距離（自己車道為正） */
const LINE=[null,'壓到雙黃線','跨越雙黃線','逆向行駛'];
function lineRule(dt){const p=phys,r=run,L=r.line,off=p.d*p.dir;
  const lvl=off>=.18?0:off>-.5?1:off>-1.5?2:3;
  if(lvl){L.t+=dt;L.off=0}else{L.off+=dt;if(L.off>.25){L.t=0;L.on=false}}
  L.lvl=lvl;if(!lvl||L.t<.1)return;
  // 直線上超越同向慢車不算，彎道一律算
  if(!L.on||L.pass)L.pass=!r.cur&&Traffic.list.some(c=>c.dir===p.dir&&(c.s-p.s)*p.dir>-9&&(c.s-p.s)*p.dir<28);
  if(!L.on){L.on=true;L.count=false}
  if(L.pass)return;
  if(!L.count){L.count=true;r.cross++;Sound.bad()}
  r.crossT+=dt;r.cleanS=p.s;if(r.cur)r.cur.x=1}
let safeT=0; // 重新出發後的保護時間：追撞同向的車只算輕碰，免得一加油又摔
function rules(dt){const p=phys,r=run;r.t+=dt;safeT=Math.max(0,safeT-dt);
  if(p.event==='crash'){p.event=null;crash(p.why||'摔車',/撞上|衝出/.test(p.why));return}
  if(p.crash){const h=Traffic.check(p);if(h&&!(h.rel>4&&Traffic.knock(h.c,p))){const c=h.c,end=Math.abs(h.at.z)>c.L/2-.55;Traffic.halt(c,p,true);if(end)p.v=0;else{p.v*=.98;p.crash.h=T.at(p.s,{}).h+(Math.cos(p.crash.h-T.at(p.s,{}).h)<0?Math.PI:0)}T.pos(p.s+(end?Math.sign(h.at.z)*c.dir*.08:0),p.d+(end?0:Math.sign(p.d-c.d||1)*.04),0,v3);p.x=v3.x;p.z=v3.z;p.locate()} // 倒地的車被車身擋住：撞車頭車尾就停下，擦側面就順著滑，不會穿過去
    if(p.crash.t>2.6){dropDummy();p.reset(Traffic.clearS(p.s,p.dir));p.v=3;safeT=4;Input.zero();camH=p.h}return}
  if(p.event==='hit'){shake=.5;Sound.bad();r.combo=0;if(r.cur)r.cur.hit=1}
  const q=Traffic.check(p);if(q){const c=q.c,safe=safeT>0&&c.dir===p.dir;if(q.rel>6.5&&!safe){Traffic.halt(c,p,true);p.fall(p.d<c.d?-p.dir:p.dir);crash(c.k==='cyclist'?'撞上腳踏車':c.k==='moped'?'撞上機車':'與來車碰撞',true);if(!Traffic.knock(c,p))c.v*=.5;return} // 機車、腳踏車會一起倒，騎士也飛出去
    if(q.first){if(!safe)Traffic.halt(c,p,false);Sound.bad();shake=.4}r.combo=0; // 輕碰：對方停下，玩家被往旁邊推開，仍可慢慢繞過去
    const w=p.d>c.d&&p.d<4.2||p.d<-4.2?1:-1;p.v=Math.max(Math.min(p.v,c.v*.8),Math.min(p.v,2));T.shift(p,p.d+w*2.2*dt)}
  r.maxV=Math.max(r.maxV,p.v*3.6);r.maxL=Math.max(r.maxL,Math.abs(p.lean)*57.3);
  r.recT-=dt;if(r.recT<=0){r.recT=.25;r.rec.push([Math.round(p.x*20),Math.round(p.y*20),Math.round(p.z*20),Math.round(p.h*200),Math.round(p.lean*100)])}
  const d=p.dir,c=r.cs[r.ci];let done=false;
  if(c){const en=d>0?c.s0:c.s1,ex=d>0?c.s1:c.s0;if((p.s-en)*d>0){if(!r.cur)r.cur={v:0,t:0,x:0,l:0,hit:0};const u=r.cur;u.v+=p.v*dt;u.t+=dt;u.l=Math.max(u.l,Math.abs(p.lean));done=(p.s-ex)*d>0}}
  lineRule(dt);
  if(done){grade(c,r.cur);r.cur=null;r.ci++}
  else if((p.s-r.cleanS)*d>=1000){r.cleanS+=1000*d;const n=earn(PAY.cleanKm,'clean');pop('守線 1 公里'+(n?' +'+cash(n):''),'gB')}
  r.wrong=Math.abs(p.err)>1.9&&p.v>1?r.wrong+dt:0;if(r.wrong>1.6){respawn();r.wrong=0}
  if((p.s-r.c.b)*d>=0)finish()}
function grade(c,u){const r=run,v=u.v/Math.max(u.t,.01),id=Math.min(Math.sqrt(.8*Bike.latMax(phys.sp)*9.81*Math.max(c.R*1.25,9)),phys.sp.top/3.6*.62),q=v/id;
  if(u.x||u.hit){r.combo=0;pop(u.x?'這彎壓線，沒有獎金':'擦到路側，沒有獎金','gC');return}
  const g=q>=.97?'S':q>=.8?'A':q>=.6?'B':'C';r.grades[g]++;if(g==='S'||g==='A')r.combo++;else if(g==='C')r.combo=0;r.maxCombo=Math.max(r.maxCombo,r.combo);
  const n=earn(PAY[g]*(1+Math.min(Math.max(r.combo-1,0),10)*.1)*(c.ang>90?1.4:1),'corner');
  pop({S:'神彎',A:'漂亮',B:'順順過',C:'安全下莊'}[g]+(n?' +'+cash(n):''),'g'+g,Math.round(u.l*57.3)+'°'+(r.combo>1?'　連續 '+r.combo:''));if(g==='S'||g==='A')Sound.good(Math.min(r.combo,8))}
function crash(why,hard){eject(hard);run.crash++;run.combo=0;run.cur=null;run.cleanS=phys.s;run.line={t:0,off:9,on:false,lvl:0,pass:false};shake=1.2;Sound.crash();Pad.shake(1,1,420);pop(why,'bad','扶車中…')}
function finish(){const r=run;G.state='done';Sound.set(phys,false);Sound.good(6);const t=r.t,isB=!r.best||t<r.best;if(isB&&!auto&&!r.trial){store.set('best.'+r.key,t);store.set('ghost.'+r.key,r.rec)}
  const q=t/r.par,km=r.len/1000,m=q<=1?['金','赤崁頂車神']:q<=1.12?['銀','136 熟面孔']:q<=1.32?['銅','假日車友']:['','賞景騎士'];
  earn(km*PAY.finishKm,'finish');if(m[0])earn(km*PAY.medalKm[m[0]],'medal');if(r.best&&isB)earn(PAY.pb,'pb');
  $('rMoney').innerHTML=`<b>+${cash(r.money)}</b><span>${[['過彎',r.inc.corner],['守線',r.inc.clean],['完賽',r.inc.finish],[m[0]+'牌',r.inc.medal],['破紀錄',r.inc.pb]].filter(x=>x[1]).map(x=>`<i>${x[0]} ${cash(x[1])}</i>`).join('')}</span><em>${r.trial?'試騎獎金減半　':''}錢包 ${cash(wallet())}</em>`;
  $('rTitle').textContent=`${r.c.from} → ${r.c.to}　${Bike.SPECS[S.bike].name}・${r.group}`;$('rTime').textContent=fmt(t);const mn=Math.floor(t/60);$('rAsk').textContent=`「你 136 幾分？」　「${mn} 分 ${String(Math.floor(t%60)).padStart(2,'0')}。」`;
  $('rBest').textContent=r.trial?'試騎不留紀錄，買下這台車後才會存':!r.best?'首次完騎，已存為個人紀錄':isB?`刷新紀錄，快了 ${(r.best-t).toFixed(2)} 秒`:`個人最佳 ${fmt(r.best)}，慢 ${(t-r.best).toFixed(2)} 秒`;
  $('rMedal').textContent=m[0]||'完';$('rMedal').className='medal m'+(m[0]||'x');$('rRank').textContent=m[1];$('rGold').textContent=`金牌 ${fmt(r.par)}　銀牌 ${fmt(r.par*1.12)}　銅牌 ${fmt(r.par*1.32)}`;
  const g=r.grades;$('rStat').innerHTML=[['神彎／漂亮',g.S+'／'+g.A],['最長連續',r.maxCombo+' 彎'],['最大傾角',Math.round(r.maxL)+'°'],['最高時速',Math.round(r.maxV)+' km/h'],['平均時速',Math.round(r.len/t*3.6)+' km/h'],['壓雙黃線',r.cross+' 次'],['壓線時間',r.crossT.toFixed(1)+' 秒'],['摔車',r.crash+' 次']].map(x=>`<div><dt>${x[0]}</dt><dd>${x[1]}</dd></div>`).join('');
  setTimeout(()=>{if(G.state==='done')show('result')},1300)}
function playGhost(){if(!ghostBike||!ghost)return;const f=run.t/.25,i=f|0;if(G.state==='count'||i>=ghost.length-1){ghostBike.root.visible=false;return}const a=ghost[i],b=ghost[i+1],u=f-i,L=j=>lerp(a[j],b[j],u);const x=L(0)/20,z=L(2)/20;ghostBike.root.visible=Math.hypot(x-phys.x,z-phys.z)>3;Bike.pose(ghostBike,{x,y:L(1)/20,z,h:L(3)/200,lean:L(4)/100,slope:0,v:12},.016)}
/* ---------- 鏡頭 ---------- */
const v1=new THREE.Vector3(),v2=new THREE.Vector3(),po={},po2={};
function camera(dt){const p=view,v=p.v;shake=Math.max(0,shake-dt*1.8);let tf=60+clamp(v,0,55)*.42,roll=0;const fp=G.state!=='menu'&&camMode===2&&!p.crash;for(const q of bike.up.children)q.visible=!fp||q===bike.arms;if(bike.avBody)bike.avBody.visible=!fp;
  if(Garage.isOpen()){menuT+=dt;const h=menuT*.45,wide=innerWidth>innerHeight,L=wide?3.5:5.6;camP.set(p.x+Math.sin(h)*L,p.y+1.25,p.z+Math.cos(h)*L);limit(camP,.9);cam.position.copy(camP);cam.up.set(0,1,0);const rx=Math.cos(h),rz=-Math.sin(h),k=wide?-(innerWidth<760?1.05:.85):0;cam.lookAt(p.x+rx*k,p.y+(wide?.72:-.75),p.z+rz*k);tf=fov=wide?46:52}
  else if(G.state==='menu'){menuT+=dt;const a=menuT*.1,side=Math.sin(a)*2.2,L=6.2;const h=p.h+Math.PI-.55+Math.sin(a*.7)*.35;v1.set(p.x+Math.sin(h)*L,p.y+1.7+Math.cos(a)*.5,p.z+Math.cos(h)*L);limit(v1,.8);camP.lerp(v1,1-Math.exp(-dt*3));if(camP.distanceTo(v1)>30)camP.copy(v1);cam.position.copy(camP);
    const w=innerWidth>900?2.1:0,r=cam.position.clone().sub(v2.set(p.x,p.y,p.z)).setY(0).normalize();cam.up.set(0,1,0);cam.lookAt(p.x+r.z*-w,p.y+(innerWidth>900?1.1:-.5),p.z+r.x*w);tf=52}
  else if(camMode===2&&!p.crash){bike.root.updateMatrixWorld(true);v1.copy(bike.fpAt);if(bike.rig)v1.x+=bike.rig.p('Head').x*.5;bike.body.localToWorld(v1);cam.position.copy(v1);const h=p.h-p.lean*.16;v2.set(Math.sin(h)*20,Math.tan(p.slope)*20-(bike.type==='sport'?7.4:6.2)+Math.tan(p.wh||0)*9,Math.cos(h)*20).add(v1);cam.up.set(0,1,0);cam.lookAt(v2);roll=p.lean*.62;tf+=10;camH=p.h;camP.copy(v1)}
  else{let e=p.h-camH;e=Math.atan2(Math.sin(e),Math.cos(e));if(p.crash){e=T.at(p.s,po2).h+(p.dir<0?Math.PI:0)-camH;e=Math.atan2(Math.sin(e),Math.cos(e))}camH+=e*(1-Math.exp(-dt*(p.crash?3:4.6+v*.05)));const L=(p.crash?1.4:0)+(camMode?2.9:4.3)+clamp(v,0,50)*.022-clamp(p.ax,-9,6)*.045,H=camMode?1.25:1.85;
    v1.set(p.x-Math.sin(camH)*L,p.y+H-Math.sin(p.slope)*L*.8,p.z-Math.cos(camH)*L);limit(v1,.75);camP.lerp(v1,1-Math.exp(-dt*(camMode?26:22)));if(camP.distanceTo(v1)>14)camP.copy(v1);cam.position.copy(camP);
    const ah=camH-p.lean*.1;v2.set(p.x+Math.sin(ah)*7,p.y+1.05+Math.sin(p.slope)*7,p.z+Math.cos(ah)*7);if(p.crash){v2.set(p.x,p.y+.5,p.z);if(dummy){v2.x=lerp(p.x,dummy.x,.55);v2.y=lerp(p.y+.4,dummy.y,.55);v2.z=lerp(p.z,dummy.z,.55)}}cam.up.set(0,1,0);cam.lookAt(v2);roll=p.crash?0:p.lean*.26}
  const k=(clamp(v-24,0,40)*.00022+shake*.02+(p.off?.004:0));cam.rotateZ(-roll+(Math.random()-.5)*k);cam.rotateX((Math.random()-.5)*k);
  fov=lerp(fov,tf,Math.min(1,dt*4));if(cam.aspect<1&&!Garage.isOpen())fov=Math.max(fov,72);if(Math.abs(cam.fov-fov)>.05){cam.fov=fov;cam.updateProjectionMatrix()}}
function limit(q,min){T.project(q.x,q.z,phys.i,po);const sq=po.d>0?1:0,sd=T.side[sq][T.sideI(po.s)],m=sd===1?4.5:sd?5.4:Math.min(6,T.lim[sq][T.edgeI(po.s)]);let d=po.d;if(Math.abs(d)>m){d=m*Math.sign(d);const y=q.y;T.pos(po.s,d,0,q);q.y=y}const g=T.pos(po.s,d,0,new THREE.Vector3()).y+min;if(q.y<g)q.y=g}
/* ---------- HUD ---------- */
const fmt=t=>{const m=Math.floor(t/60),s=t%60;return m+':'+(s<10?'0':'')+s.toFixed(2)};
let popT;function pop(t,cls,sub){const e=$('pop');e.className='pop '+(cls||'');e.innerHTML='';const b=document.createElement('b');b.textContent=t;e.appendChild(b);if(sub){const s=document.createElement('span');s.textContent=sub;e.appendChild(s)}void e.offsetWidth;e.classList.add('on');clearTimeout(popT);popT=setTimeout(()=>e.classList.remove('on'),1500)}
let mm,mg,pf,pfg,pfBase;
function hudStatic(){$('hBest').textContent=run.trial?'試騎中，獎金減半':run.best?'最佳 '+fmt(run.best):'尚無紀錄';$('hName').textContent=run.c.name;$('aids').innerHTML=Settings.chips(S.ride,!Bike.SPECS[S.bike].gears,Bike.SPECS[S.bike].imu).map(c=>`<i data-k="${c[0]}">${c[1]}</i>`).join('');document.body.classList.toggle('manual',S.ride.gear==='manual'&&!!Bike.SPECS[S.bike].gears);$('cd').textContent='';$('pop').className='pop'}
function profilePath(g,w,h,a,b,pad){let lo=1e9,hi=-1e9;const N=240,ys=[];for(let i=0;i<=N;i++){const y=T.at(lerp(a,b,i/N),{}).y;ys.push(y);lo=Math.min(lo,y);hi=Math.max(hi,y)}lo-=20;return{X:s=>pad+(s-a)/(b-a)*(w-2*pad),Y:y=>h-6-(y-lo)/(hi-lo)*(h-pad-14),draw(from,to){g.beginPath();let st=false;for(let i=0;i<=N;i++){const s=lerp(a,b,i/N);if((s-from)*(s-to)>0)continue;const x=this.X(s),y=this.Y(ys[i]);if(!st){g.moveTo(x,y);st=true}else g.lineTo(x,y)}}}}
function fitCanvas(c){const r=c.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);c.width=Math.max(1,r.width*d);c.height=Math.max(1,r.height*d);const g=c.getContext('2d');g.setTransform(d,0,0,d,0,0);return[g,r.width,r.height]}
function buildProfile(){pfBase=null}
function hud(dt){const p=phys,r=run,kmh=p.v*3.6;$('spd').textContent=Math.round(kmh);$('gear').textContent=p.sp.gears?p.gear+1:'D';$('gear').classList.toggle('deny',p.deny>0);$('gear').classList.toggle('up',!!p.sp.gears&&r.ride.gear==='manual'&&p.rpm>p.sp.red*.92);$('pgT').style.transform=`scaleY(${p.thr})`;$('pgB').style.transform=`scaleY(${p.bf})`;$('pgR').style.transform=`scaleY(${r.ride.split?p.br:p.bf})`;const ch=$('aids').children;for(const q of ch){const k=q.dataset.k;q.classList.toggle('act',k==='abs'?p.absOn>0:k==='tcs'?p.tcsOn>0:false)}$('time').textContent=fmt(r.t);$('money').textContent=cash(r.money);const L=r.line,le=$('line'),lv=G.state==='ride'&&L.on&&!p.crash?L.lvl:0;le.className=lv?'on '+(L.pass?'pass':'l'+lv):'';if(lv)le.textContent=L.pass?'超車中':LINE[lv];
  $('km').textContent=(p.s/1000).toFixed(1)+'K';$('alt').textContent=Math.round(p.y)+' m';const rp=clamp(p.rpm/p.sp.red,0,1);$('rpm').style.transform=`scaleX(${rp})`;$('rpm').classList.toggle('hot',rp>.88);
  const ld=p.lean*57.3;$('leanN').style.transform=`rotate(${clamp(ld,-60,60)}deg)`;$('leanV').textContent=Math.round(Math.abs(ld))+'°';
  const c=r.cs[r.ci],cue=$('cue');if(c&&G.state!=='done'){const en=r.dir>0?c.s0:c.s1,ds=(en-p.s)*r.dir,left=r.dir>0?c.left:!c.left;if(ds<170){cue.classList.add('on');const sv=c.R<16&&c.ang>80?3:c.R<26?2:1;cue.dataset.sv=sv;$('cueA').style.transform=left?'scaleX(-1)':'';$('cueP').setAttribute('d',sv===3?'M16 58V26a14 14 0 0 1 28 0v14M34 32l10 12 10-12':sv===2?'M18 58V34a12 12 0 0 1 12-12h16M38 12l12 10-12 10':'M20 58C20 38 30 28 44 20M32 16l14 3-4 14');$('cueT').textContent=(left?'左':'右')+(sv===3?'髮夾':sv===2?'急彎':'彎');const vs=Math.sqrt(.6*Bike.latMax(p.sp)*9.81*Math.max(c.R*1.1,8))*3.6;$('cueV').textContent=ds>3?Math.round(ds)+' m':'過彎中';$('cueS').textContent='建議 '+Math.round(vs/5)*5;cue.classList.toggle('fast',kmh>vs*1.22&&ds<70&&ds>0)}else cue.classList.remove('on')}else cue.classList.remove('on');
  drawMap();drawProf()}
function drawMap(){if(!mm){mm=$('map');let w,h;[mg,w,h]=fitCanvas(mm);mm._w=w;mm._h=h}const g=mg,w=mm._w,h=mm._h,p=phys;if(!w)return;g.clearRect(0,0,w,h);g.save();g.translate(w/2,h*.66);g.scale(w/520,w/520);const c=Math.cos(p.h),s=Math.sin(p.h),X=(x,z)=>-(x-p.x)*c+(z-p.z)*s,Y=(x,z)=>-((x-p.x)*s+(z-p.z)*c);
  g.lineJoin=g.lineCap='round';for(const[lw,cl]of[[24,'rgba(12,13,14,.75)'],[13,'#f4f3ee']]){g.lineWidth=lw;g.strokeStyle=cl;g.beginPath();let pen=false;for(let i=Math.max(0,p.i-190);i<Math.min(T.n,p.i+190);i+=2){const x=X(T.x[i],T.z[i]),y=Y(T.x[i],T.z[i]);pen?g.lineTo(x,y):g.moveTo(x,y);pen=true}g.stroke()}
  for(const t of Traffic.list){g.fillStyle=t.dir===p.dir?'#4aa3e0':'#e2382f';g.beginPath();g.arc(X(t.g.position.x,t.g.position.z),Y(t.g.position.x,t.g.position.z),10,0,7);g.fill()}
  g.fillStyle='#f0b429';g.strokeStyle='#17181a';g.lineWidth=5;g.beginPath();g.moveTo(0,-24);g.lineTo(17,18);g.lineTo(0,8);g.lineTo(-17,18);g.closePath();g.stroke();g.fill();g.restore()}
function drawProf(){if(!pf||!pfBase){pf=$('prof');let w,h;[pfg,w,h]=fitCanvas(pf);if(!w)return;pfBase={w,h,P:profilePath(pfg,w,h,run.c.a,run.c.b,10)}}const g=pfg,{w,h,P}=pfBase;g.clearRect(0,0,w,h);g.lineWidth=3;g.lineCap=g.lineJoin='round';P.draw(run.c.a,run.c.b);g.strokeStyle='rgba(244,243,238,.42)';g.stroke();const s=(phys.s-run.c.a)*(phys.s-run.c.b)>0?(Math.abs(phys.s-run.c.a)<Math.abs(phys.s-run.c.b)?run.c.a:run.c.b):phys.s;P.draw(run.c.a,s);g.strokeStyle='#f0b429';g.stroke();g.fillStyle='#f0b429';g.beginPath();g.arc(P.X(s),P.Y(T.at(s,{}).y),6,0,7);g.fill()}
/* ---------- 選單 ---------- */
function show(id){for(const k of['menu','hud','result','garage'])$(k).classList.toggle('on',k===id);$('pause').classList.remove('on');document.body.classList.toggle('riding',id==='hud')}
function buildUI(){
  $('courses').innerHTML=COURSES.map(c=>`<button data-c="${c.id}"><b>${c.name}</b><span>${c.from} → ${c.to}</span><em>${(Math.abs(c.b-c.a)/1000).toFixed(1)} km</em></button>`).join('');
    $('times').innerHTML=Object.entries(World.TIMES).map(([k,t])=>`<button data-t="${k}">${t.name}</button>`).join('');$('asst').innerHTML=[...Object.entries(Settings.PRESETS).map(([k,p])=>[k,p.name]),['custom','自訂']].map(a=>`<button data-a="${a[0]}">${a[1]}</button>`).join('');$('qual').innerHTML=[['low','順暢'],['mid','均衡'],['high','精細'],['custom','自訂']].map(q=>`<button data-q="${q[0]}">${q[1]}</button>`).join('');
  $('menu').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||G.busy)return;Sound.init();const d=b.dataset;if(d.c){S.course=d.c}else if(d.b){selectBike(d.b)}else if(d.t){if(d.t!==S.time)G.applyTime(d.t)}else if(d.a){if(d.a==='custom')Settings.open('ride');else S.ride={...Settings.PRESETS[d.a].ride}}else if(d.set){Settings.open(d.set)}else if(d.garage!==undefined){Garage.open(S.bike);return}else if(d.q){if(d.q==='custom'){if(S.q!=='custom'){S.gfx=S.gfx||curGfx();S.q='custom';applyGfx()}Settings.open('gfx')}else if(S.q!==d.q){S.q=d.q;applyGfx()}}else if(b.id==='traf'){S.traffic=!S.traffic}else if(b.id==='lite'){nextLight()}else if(b.id==='gpuTip'){Settings.gpuHelp();return}else if(b.id==='go'){start();return}save();refreshUI()});
  Settings.init(S,{save,currentGfx:curGfx,inRun:()=>G.state==='pause',changed:gfx=>{refreshUI();if(gfx)applyGfx()}});Garage.init();$('vols').innerHTML=Settings.volMenu();document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('button');if(b&&b.closest('#menu,#settings,#intro,#garage,#pause,#result')){Sound.init();Sound.click()}});$('snd').onclick=muteBtn;$('bSet').onclick=()=>Settings.open('keys');$('bResume').onclick=resume;$('bRestart').onclick=start;$('bQuit').onclick=back;$('rAgain').onclick=start;$('rMenu').onclick=back;$('bPause').onclick=pause;$('bCam').onclick=nextCam;$('bHorn').onclick=horn;$('bLight').onclick=nextLight;$('ver').onclick=Settings.log;
  for(const[id,k]of[['tL','left'],['tR','right'],['tG','gas'],['tB','brake']]){const e=$(id),on=v=>ev=>{ev.preventDefault();Input.touch[k]=v;e.classList.toggle('dn',!!v)};e.addEventListener('pointerdown',ev=>{on(1)(ev);try{e.setPointerCapture(ev.pointerId)}catch{}});for(const n of['pointerup','pointercancel','lostpointercapture'])e.addEventListener(n,on(0))}
  $('tU').onclick=()=>gearKey(1);$('tD').onclick=()=>gearKey(-1);
  addEventListener('contextmenu',e=>{if(G.state!=='menu')e.preventDefault()});addEventListener('resize',()=>{mm=null;pfBase=null;if(G.state==='menu')drawMenuProfile()})}
async function back(){if(G.busy)return;G.busy=1;show(null);World.clear();toMenu();await prebuild(phys.x,phys.z,'回到山腰…');$('load').classList.add('off');G.busy=0;last=performance.now()}
function selectBike(b){const o=phys;S.bike=b;save();setBike(b);phys=G.phys=new Bike.Phys(b,o.s,1);phys.v=Garage.isOpen()?0:Math.min(o.v,10)}
const curGfx=()=>{const q=World.Q;return{pr:q.pr===.75?.8:q.pr,R:q.R===300?280:q.R,dens:q.dens===.45?.4:q.dens,grass:q.grass===.55?.6:q.grass,shadow:q.shadow,aa:S.q==='high'?1:0,photo:q.simple?0:1,mir:q.mir?1:0}};
function refreshUI(){$('bikes').innerHTML=Object.entries(Bike.SPECS).map(([k,b])=>`<button data-b="${k}"><i class="plate" style="background:${b.plate[1]};color:${b.plate[2]};border-color:${b.plate[2]}">${Garage.plate(k)}</i><b>${b.name}</b><span>${Garage.owned(k)?b.cc+(Garage.modded(k)?'・改裝':''):'未購買 '+cash(Garage.BIKES[k])}</span></button>`).join('');const pre=Settings.presetOf(S.ride);for(const[a,k]of[['c',S.course],['b',S.bike],['t',S.time],['a',pre],['q',S.q]])document.querySelectorAll(`#menu [data-${a}]`).forEach(b=>b.setAttribute('aria-pressed',b.dataset[a]===k));const L=a=>`<kbd>${Input.label(Input.map[a])}</kbd>`;$('keyhint').innerHTML=`${L('gas')}油門 ${L('brake')}煞車 ${L('left')}${L('right')}傾車 ${L('half')}半力 `+(S.ride.gear==='manual'?`${L('up')}${L('down')}進退檔 `:'')+`${L('horn')}喇叭 ${L('flash')}閃大燈 ${L('light')}大燈開關 ${L('cam')}視角 ${L('reset')}扶車 <kbd>Esc</kbd>暫停`;if(Pad.on){const K=a=>`<kbd>${Pad.label(a)}</kbd>`;$('keyhint').innerHTML=`${Pad.name().replace(/[<>&]/g,'')}：${K('lean')}傾車 ${K('gas')}油門 ${K('brake')}煞車 ${K('horn')}喇叭 ${K('cam')}視角 ${K('pause')}發動／暫停`}
  $('traf').textContent=S.traffic?'車流 開':'車流 關';$('traf').setAttribute('aria-pressed',S.traffic);const fe=$('fps');if(fe.hidden===S.showFps){fe.hidden=!S.showFps;fe.textContent='— FPS';fpN=0;fpT=performance.now()}$('lite').textContent='大燈 '+lightName();$('ver').textContent='v'+VERSION+' 更新紀錄';$('ver').classList.toggle('new',S.seen!==VERSION);$('gpuTip').textContent=Settings.gpuTip();$('gpuTip').hidden=!Settings.gpuTip();const c=course(),b=Bike.SPECS[S.bike],a=pre==='custom'?'自訂：'+Settings.chips(S.ride,!Bike.SPECS[S.bike].gears,Bike.SPECS[S.bike].imu).map(q=>q[1]).join('、'):Settings.PRESETS[pre].d;$('cDesc').textContent=c.desc;$('bDesc').textContent=b.desc;$('aDesc').textContent=a;
  $('bBars').innerHTML=['馬力','靈活','抓地'].map((n,i)=>`<span>${n}<i><u style="width:${b.bars[i]*100}%"></u></i></span>`).join('');
  const best=store.get('best.'+recKey(c.id,S.bike),null);$('mBest').textContent=!Garage.owned(S.bike)?'試騎獎金減半，不留紀錄':(best?`最佳 ${fmt(best)}`:'尚無紀錄')+'　'+groupText();$('wallet').textContent=cash(wallet());$('go').textContent=Garage.owned(S.bike)?'發動':'試騎';drawMenuProfile()}
function drawMenuProfile(){const cv=$('mprof');const[g,w,h]=fitCanvas(cv);if(!w)return;const c=course(),P=profilePath(g,w,h-26,0,T.len,14);g.lineJoin=g.lineCap='round';
  const lo=Math.min(c.a,c.b),hi=Math.max(c.a,c.b);P.draw(lo,hi);g.lineTo(P.X(hi),h-26);g.lineTo(P.X(lo),h-26);g.closePath();g.fillStyle='rgba(240,180,41,.2)';g.fill();P.draw(0,T.len);g.lineWidth=2;g.strokeStyle='rgba(244,243,238,.6)';g.stroke();P.draw(lo,hi);g.lineWidth=4.5;g.strokeStyle='#f0b429';g.stroke();
  g.strokeStyle='rgba(244,243,238,.25)';g.lineWidth=1;g.beginPath();g.moveTo(14,h-26);g.lineTo(w-14,h-26);g.stroke();g.textAlign='center';g.font='600 12px "Noto Sans TC","Microsoft JhengHei",sans-serif';let lx=-99;for(const n of w>640?['一江橋','太平開基太白仙宮','蝙蝠洞','樹頭寮','赤崁頂','鹿食水','半路店']:['一江橋','蝙蝠洞','赤崁頂']){const s=T.landmarks.find(l=>l[0]===n)[1],x=clamp(P.X(s),30,w-30);if(x-lx<62)continue;lx=x;const y=P.Y(T.at(s,{}).y);g.fillStyle='#f4f3ee';g.beginPath();g.arc(P.X(s),y,3.2,0,7);g.fill();const t=n==='太平開基太白仙宮'?'太白仙宮':n;g.fillText(t,x,h-9)}
  g.textAlign='right';g.fillText('國姓',w-14,h-9);const q=P.X(c.b),y=P.Y(T.at(c.b,{}).y);g.fillStyle='#c5201d';g.fillRect(q-1,y-19,2,19);g.fillRect(q,y-19,13,9)}
G.setAuto=v=>auto=v;boot();
})();
