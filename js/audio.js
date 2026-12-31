/* WebAudio 合成音效 */
(function(){
const A=window.Sound={on:true};let bus={},nbuf,pv=0,lp=null;let c,m,eng,wind,sq,amb,near;
/* 四組音量：sys 系統（倒數、獎金、壓線警示）、ui 介面（按鈕）、eng 引擎、env 環境（風、輪胎、蟲鳴、喇叭、撞擊）。70 為標準 */
A.vol={sys:70,ui:70,eng:70,env:70};const gainOf=k=>Math.pow(A.vol[k]/70,2);
A.setVol=(k,v)=>{A.vol[k]=v;if(c)bus[k].gain.setTargetAtTime(gainOf(k),c.currentTime,.02)};
const noiseBuf=()=>{const b=c.createBuffer(1,c.sampleRate*2,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;return b};
A.init=function(){if(c){c.resume();return}const X=window.AudioContext||window.webkitAudioContext;if(!X)return;c=new X();m=c.createGain();m.gain.value=A.on?.55:0;for(const k in A.vol){bus[k]=c.createGain();bus[k].gain.value=gainOf(k);bus[k].connect(m)}const cp=c.createDynamicsCompressor();m.connect(cp);cp.connect(c.destination);const nb=nbuf=noiseBuf();
  const src=(type,f,q,to=bus.env)=>{const s=c.createBufferSource();s.buffer=nb;s.loop=true;const b=c.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q;const g=c.createGain();g.gain.value=0;s.connect(b);b.connect(g);g.connect(to);s.start();return{b,g}};
  // 引擎（engine.js）：直達聲＋山壁回音
  const eg=c.createGain(),dl=c.createDelay(.3),lf=c.createBiquadFilter(),wt=c.createGain(),fb=c.createGain();eg.connect(bus.eng);eg.connect(dl);dl.delayTime.value=.062;lf.type='lowpass';lf.frequency.value=1500;dl.connect(lf);lf.connect(wt);lf.connect(fb);fb.gain.value=.34;fb.connect(dl);wt.gain.value=0;wt.connect(bus.eng);eng={g:eg,wet:wt,e:null};if(lp)A.engine(lp.sp);
  // 會車、超車時對方的聲音：左右位置＋都卜勒
  {const pn=c.createStereoPanner?c.createStereoPanner():c.createGain(),n1=src('bandpass',420,.6,pn),hm=c.createOscillator(),hg=c.createGain(),hf=c.createBiquadFilter();pn.connect(bus.env);hm.type='sawtooth';hm.frequency.value=70;hg.gain.value=0;hf.type='lowpass';hf.frequency.value=420;hm.connect(hf);hf.connect(hg);hg.connect(pn);hm.start();near={pn,n1,hm,hg}}
  wind=src('bandpass',600,.5);sq=src('bandpass',1500,7);amb=src('bandpass',5200,14);const lfo=c.createOscillator(),lg=c.createGain();lfo.frequency.value=17;lg.gain.value=.5;const am=c.createGain();am.gain.value=.5;lfo.connect(lg);lg.connect(am.gain);amb.g.disconnect();amb.g.connect(am);am.connect(bus.env);lfo.start();A.lfo=lfo};
A.time=k=>{if(!c)return;amb.b.frequency.value=k==='night'?4100:k==='dawn'?6200:5200;A.lfo.frequency.value=k==='night'?9:k==='dawn'?5:21;amb.v=k==='noon'?.05:k==='night'?.045:.028};
/* 換車或換引擎時先把聲音算好（約 0.1～0.3 秒），避免騎到一半卡住 */
A.engine=sp=>{if(!c||!eng)return;const k=Engine.kindOf(sp)+'|'+Engine.layers(sp).map(Math.round).join();if(eng.e&&eng.e.key===k)return;if(eng.e)eng.e.stop();eng.e=Engine.make(c,sp,eng.g)};
/* 最近的一台車：dx 右方距離、dz 前方距離（公尺）、v 相對速度（正＝靠近）、big 大車 */
A.pass=o=>{if(!c||!near)return;const t=c.currentTime,S=(q,v,k=.06)=>q.setTargetAtTime(v,t,k);if(!o){S(near.n1.g.gain,0,.15);S(near.hg.gain,0,.15);return}const d=Math.hypot(o.dx,o.dz),a=Math.min(1,18/(d*d+14))*Math.min(1,.25+o.spd/14),dop=1+Math.max(-.2,Math.min(.25,o.v/340));if(near.pn.pan)S(near.pn.pan,Math.max(-.9,Math.min(.9,o.dx/(Math.abs(o.dz)*.5+2.5))));S(near.n1.g.gain,a*.55);S(near.n1.b.frequency,(380+o.spd*22)*dop);S(near.hg.gain,o.el?0:a*(o.big?.20:.11));S(near.hm.frequency,(o.big?48:o.small?92:72)*(1+o.spd*.03)*dop)};
A.set=function(p,active){lp=p;if(!c||!active&&c.currentTime<pv)return;const t=c.currentTime,S=(q,v,k=.04)=>q.setTargetAtTime(v,t,k);if(!active){S(eng.g.gain,0,.1);A.pass(null);S(wind.g.gain,0,.2);S(sq.g.gain,0);S(amb.g.gain,amb.v||.03,.3);return}
  A.engine(p.sp);S(eng.g.gain,1,.05);eng.e.set(p,1,t);S(eng.wet.gain,p.echo||0,.25);S(wind.g.gain,Math.min(.34,p.v*p.v*.00022));S(wind.b.frequency,320+p.v*17);S(sq.g.gain,Math.min(.2,(p.slide>.12?p.slide*.2:0)+(p.scrape>.05?.13:0)));S(sq.b.frequency,p.scrape>.05?2900:1250+p.v*9);S(amb.g.gain,(amb.v||.03)*Math.max(.25,1-p.v/30),.3)};
const blip=(f,d,t='sine',v=.2,to,k='sys')=>{if(!c)return;const o=c.createOscillator(),g=c.createGain(),n=c.currentTime;o.type=t;o.frequency.setValueAtTime(f,n);if(to)o.frequency.exponentialRampToValueAtTime(to,n+d);g.gain.setValueAtTime(v,n);g.gain.exponentialRampToValueAtTime(.001,n+d);o.connect(g);g.connect(bus[k]);o.start();o.stop(n+d)};
A.beep=go=>blip(go?1050:620,go?.55:.18,'square',.1);A.good=n=>{blip(660+n*110,.12,'triangle',.16);setTimeout(()=>blip(990+n*110,.2,'triangle',.14),80)};A.bad=()=>blip(200,.25,'sawtooth',.12,110);
A.horn=()=>{blip(415,.4,'square',.11,0,'env');blip(520,.4,'square',.09,0,'env')};
A.tick=()=>{blip(1900,.03,'square',.05,0,'env');setTimeout(()=>blip(1500,.03,'square',.05,0,'env'),240)};
A.crash=()=>{if(!c)return;const s=c.createBufferSource(),g=c.createGain(),b=c.createBiquadFilter(),n=c.currentTime;s.buffer=noiseBuf();b.type='lowpass';b.frequency.setValueAtTime(3800,n);b.frequency.exponentialRampToValueAtTime(200,n+1.1);g.gain.setValueAtTime(.7,n);g.gain.exponentialRampToValueAtTime(.001,n+1.2);s.connect(b);b.connect(g);g.connect(bus.env);s.start();s.stop(n+1.3);blip(90,.5,'sine',.6,35,'env')};
A.click=()=>{blip(1150,.045,'triangle',.13,820,'ui')};
/* 調音量時試聽 */
A.preview=k=>{if(!c)return;if(k==='sys')A.good(2);else if(k==='ui')A.click();else{const sp=lp?lp.sp:{cyl:2,idle:1400,red:10800},n=c.currentTime,q={sp,thr:.8,v:k==='env'?24:0,slide:0,scrape:0,shiftT:0};pv=0;
  for(const g of[eng.g,wind.g,sq.g])g.gain.cancelScheduledValues(n);
  if(k==='env'){for(const[g,v]of[[wind.g.gain,.16],[amb.g.gain,amb.v||.04]]){g.setTargetAtTime(v,n,.08);g.setTargetAtTime(g===wind.g.gain?0:amb.v||.03,n+.9,.12)}}
  else{q.rpm=sp.red*.55;A.set(q,true);wind.g.gain.cancelScheduledValues(n);wind.g.gain.setTargetAtTime(0,n,.02);eng.g.gain.setTargetAtTime(0,n+.75,.09)}
  pv=n+1.3}};
let an;A.level=()=>{if(!c)return 0;if(!an){an=c.createAnalyser();an.fftSize=2048;m.connect(an)}const b=new Float32Array(2048);an.getFloatTimeDomainData(b);let v=0;for(const x of b)v+=x*x;return Math.sqrt(v/2048)}; // 測試用：目前輸出音量
A.thud=f=>{blip(88,.16,'sine',.34*f,42,'env');if(!c)return;const s=c.createBufferSource(),g=c.createGain(),b=c.createBiquadFilter(),n=c.currentTime;s.buffer=nbuf;b.type='lowpass';b.frequency.value=520;g.gain.setValueAtTime(.3*f,n);g.gain.exponentialRampToValueAtTime(.001,n+.13);s.connect(b);b.connect(g);g.connect(bus.env);s.start();s.stop(n+.15)}; // 壓過坑洞
A.toggle=()=>{A.on=!A.on;if(m)m.gain.value=A.on?.55:0;return A.on};
})();
