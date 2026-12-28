/* WebAudio 合成音效 */
(function(){
const A=window.Sound={on:true};let c,m,eng,wind,sq,amb,cy=1;
const noiseBuf=()=>{const b=c.createBuffer(1,c.sampleRate*2,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;return b};
A.init=function(){if(c){c.resume();return}const X=window.AudioContext||window.webkitAudioContext;if(!X)return;c=new X();m=c.createGain();m.gain.value=A.on?.55:0;const cp=c.createDynamicsCompressor();m.connect(cp);cp.connect(c.destination);const nb=noiseBuf();
  const src=(type,f,q)=>{const s=c.createBufferSource();s.buffer=nb;s.loop=true;const b=c.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q;const g=c.createGain();g.gain.value=0;s.connect(b);b.connect(g);g.connect(m);s.start();return{b,g}};
  // 引擎：鋸齒+方波諧波 → 失真 → 低通
  const g=c.createGain(),lp=c.createBiquadFilter(),ws=c.createWaveShaper(),cv=new Float32Array(256);for(let i=0;i<256;i++){const x=i/128-1;cv[i]=Math.tanh(x*2.6)}ws.curve=cv;lp.type='lowpass';lp.Q.value=1.2;g.gain.value=0;const os=[['sawtooth',1,.5],['square',.5,.34],['sawtooth',2.01,.2],['triangle',.25,.35]].map(([t,r,a])=>{const o=c.createOscillator(),k=c.createGain();o.type=t;k.gain.value=a;o.connect(k);k.connect(ws);o.start();return{o,r}});ws.connect(lp);lp.connect(g);g.connect(m);eng={os,lp,g};
  const ex=src('bandpass',220,.8);eng.ex=ex;wind=src('bandpass',600,.5);sq=src('bandpass',1500,7);amb=src('bandpass',5200,14);const lfo=c.createOscillator(),lg=c.createGain();lfo.frequency.value=17;lg.gain.value=.5;const am=c.createGain();am.gain.value=.5;lfo.connect(lg);lg.connect(am.gain);amb.g.disconnect();amb.g.connect(am);am.connect(m);lfo.start();A.lfo=lfo};
A.time=k=>{if(!c)return;amb.b.frequency.value=k==='night'?4100:k==='dawn'?6200:5200;A.lfo.frequency.value=k==='night'?9:k==='dawn'?5:21;amb.v=k==='noon'?.05:k==='night'?.045:.028};
A.set=function(p,active){if(!c)return;const t=c.currentTime,S=(q,v,k=.04)=>q.setTargetAtTime(v,t,k);if(!active){S(eng.g.gain,0,.1);S(eng.ex.g.gain,0,.1);S(wind.g.gain,0,.2);S(sq.g.gain,0);S(amb.g.gain,amb.v||.03,.3);return}
  const f=p.rpm/60*Math.max(1,p.sp.cyl/2)*(p.sp.cyl===1?.9:1),l=p.thr;for(const o of eng.os)S(o.o.frequency,Math.max(18,f*o.r),.025);S(eng.lp.frequency,380+l*2300+p.rpm*.16);S(eng.g.gain,.10+l*.15);S(eng.ex.b.frequency,f*1.5+80);S(eng.ex.g.gain,.05+l*.13);S(wind.g.gain,Math.min(.34,p.v*p.v*.00022));S(wind.b.frequency,320+p.v*17);S(sq.g.gain,Math.min(.2,(p.slide>.12?p.slide*.2:0)+(p.scrape>.05?.13:0)));S(sq.b.frequency,p.scrape>.05?2900:1250+p.v*9);S(amb.g.gain,(amb.v||.03)*Math.max(.25,1-p.v/30),.3)};
const blip=(f,d,t='sine',v=.2,to)=>{if(!c)return;const o=c.createOscillator(),g=c.createGain(),n=c.currentTime;o.type=t;o.frequency.setValueAtTime(f,n);if(to)o.frequency.exponentialRampToValueAtTime(to,n+d);g.gain.setValueAtTime(v,n);g.gain.exponentialRampToValueAtTime(.001,n+d);o.connect(g);g.connect(m);o.start();o.stop(n+d)};
A.beep=go=>blip(go?1050:620,go?.55:.18,'square',.1);A.good=n=>{blip(660+n*110,.12,'triangle',.16);setTimeout(()=>blip(990+n*110,.2,'triangle',.14),80)};A.bad=()=>blip(200,.25,'sawtooth',.12,110);
A.horn=()=>{blip(415,.4,'square',.11);blip(520,.4,'square',.09)};
A.tick=()=>{blip(1900,.03,'square',.05);setTimeout(()=>blip(1500,.03,'square',.05),240)};
A.crash=()=>{if(!c)return;const s=c.createBufferSource(),g=c.createGain(),b=c.createBiquadFilter(),n=c.currentTime;s.buffer=noiseBuf();b.type='lowpass';b.frequency.setValueAtTime(3800,n);b.frequency.exponentialRampToValueAtTime(200,n+1.1);g.gain.setValueAtTime(.7,n);g.gain.exponentialRampToValueAtTime(.001,n+1.2);s.connect(b);b.connect(g);g.connect(m);s.start();s.stop(n+1.3);blip(90,.5,'sine',.6,35)};
A.toggle=()=>{A.on=!A.on;if(m)m.gain.value=A.on?.55:0;return A.on};
})();
