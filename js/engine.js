/* 引擎聲合成：照點火順序產生排氣脈衝，經過排氣管來回反射、消音器共鳴，再加進氣聲和機械聲。
   每種引擎先算好幾段不同轉速的循環音，騎乘時依轉速交叉淡入，同一段再微調播放速度。
   fire：一個四行程循環（曲軸 720°）裡的點火時間點，1 = 整個循環 */
(function(){
const E=window.Engine={},PI=Math.PI,clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t;
/* 158 單缸：每兩圈響一次，低沉、一下一下；皮帶變速箱的嗡聲和風扇聲
   400 並列雙缸（270° 曲軸）：270°－450° 不等間隔，咚咚—咚咚
   600 直列四缸：每 180° 點火一次，高轉尖銳 */
const KIND={
 single:{fire:[0],amp:[1],pipe:[1.15,.56],mufA:[105,215,420,900],lp:[900,3400],tau:.00080,noise:.34,tick:.055,whine:[[13.2,.020],[27,.007]],hum:.03,gain:1.0},
 single2:{fire:[0],amp:[1],pipe:[1.0,.66],mufA:[92,190,510,1150],lp:[1200,4800],tau:.00062,noise:.46,tick:.05,whine:[[13.2,.022],[27,.008]],hum:.03,gain:1.12},
 twin:{fire:[0,.375],amp:[1,.93],pipe:[1.25,.60],mufA:[98,205,460,1050],lp:[1000,4300],tau:.00068,noise:.36,tick:.045,whine:[[31,.010],[62,.004]],hum:.02,gain:1.02},
 four:{fire:[0,.25,.5,.75],amp:[1,.90,1.05,.94],pipe:[.72,.62],mufA:[180,390,860,1900],lp:[1300,7000],tau:.00036,noise:.30,tick:.030,whine:[[44,.012],[88,.004]],hum:.015,gain:.92}};
E.kindOf=sp=>sp.cyl===1?(sp.eng>0?'single2':'single'):sp.cyl===2?'twin':'four';
const bq=(type,f,q,sr,g=0)=>{const w=2*PI*Math.min(f,sr*.45)/sr,c=Math.cos(w),a=Math.sin(w)/(2*q),A=Math.pow(10,g/40);let b0,b1,b2,a0,a1,a2;if(type==='lp'){b0=(1-c)/2;b1=1-c;b2=b0;a0=1+a;a1=-2*c;a2=1-a}else if(type==='hp'){b0=(1+c)/2;b1=-1-c;b2=b0;a0=1+a;a1=-2*c;a2=1-a}else if(type==='bp'){b0=a;b1=0;b2=-a;a0=1+a;a1=-2*c;a2=1-a}else{b0=1+a*A;b1=-2*c;b2=1-a*A;a0=1+a/A;a1=-2*c;a2=1-a/A}let x1=0,x2=0,y1=0,y2=0;b0/=a0;b1/=a0;b2/=a0;a1/=a0;a2/=a0;return x=>{const y=b0*x+b1*x1+b2*x2-a1*y1-a2*y2;x2=x1;x1=x;y2=y1;y1=y;return y}};
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
/* 一段循環：rpm 轉速、load 1 補油／0 收油。整段是整數個循環，跑兩遍取第二遍，頭尾才會無縫 */
E.loop=function(k,rpm,load,sr,sec=.85){const K=KIND[k],cyc=120/rpm,nc=Math.max(4,Math.round(sec/cyc)),N=Math.round(nc*cyc*sr),T=N/nc,R=rng(Math.round(rpm)*7+load*3+k.length),x=new Float32Array(N),nz=new Float32Array(N),hi=new Float32Array(N);for(let i=0;i<N;i++)nz[i]=R()*2-1;
  const tau=K.tau*sr*lerp(1.35,1,load),dur=T*.24,ex=load?1:.42;
  for(let c=0;c<nc;c++)K.fire.forEach((f,j)=>{const jit=load?.004:.012,a=K.amp[j]*ex*(1+(R()-.5)*(load?.12:.42))*(load?1:R()<.12?1.9:1),t0=(c+f+(R()-.5)*jit)*T;const L=Math.min(N,Math.ceil(Math.max(tau*9,dur*1.6)));for(let i=0;i<L;i++){const t=i/tau,u=i/dur,p=t*Math.exp(1-t)-.42*(u*Math.exp(1-u*1.0))*Math.min(1,t*.3)*.9,q=((Math.floor(t0)+i)%N+N)%N;x[q]+=a*(p+K.noise*nz[(q*3+17)%N]*Math.exp(-t*.32)*Math.min(1,t*2)*(load?1:.7))}
    for(const v of[.30,.62]){const q0=Math.floor((c+f+v)*T);for(let i=0;i<sr*.0022;i++)hi[((q0+i)%N+N)%N]+=nz[(i*7+j*131+c*17)%N]*Math.exp(-i/(sr*.00035))*K.tick*(.8+R()*.4)}});
  /* 進氣：開閥時的氣流聲 */for(let c=0;c<nc;c++)K.fire.forEach(f=>{const q0=Math.floor((c+f+.5)*T),L=Math.floor(T*.22);for(let i=0;i<L;i++)hi[(q0+i)%N]+=nz[(q0+i*2)%N]*Math.sin(i/L*PI)*(load?.10:.018)});
  const D=K.pipe[0]*2/520*sr,dl=new Float32Array(Math.ceil(D)+3),lim=lerp(K.lp[0],K.lp[1],load)*lerp(.75,1.25,clamp(rpm/9000,0,1)),lp1=bq('lp',lim,.75,sr),lp2=bq('lp',lim*1.7,.7,sr),hp=bq('hp',62,.7,sr),pk=K.mufA.map((f,i)=>bq('pk',f,[2.2,2.4,2.0,1.6][i],sr,[2.5,4,6.5,load?6:2][i])),ibp=bq('bp',k==='four'?1500:880,.8,sr),thp=bq('hp',1800,.7,sr);let di=0,fl=0,sl=0;const sk=1-Math.exp(-2*PI*(k==='four'?520:330)/sr);const out=new Float32Array(N),W=K.whine.map(w=>Math.round(w[0]*rpm/60*N/sr)/N*2*PI);
  for(let pass=0;pass<2;pass++)for(let i=0;i<N;i++){const r0=di-D,a=(Math.floor(r0)%dl.length+dl.length)%dl.length,fr=r0-Math.floor(r0),back=dl[a]*(1-fr)+dl[(a+1)%dl.length]*fr;fl+=(back-fl)*.55;const y=x[i]-K.pipe[1]*fl;dl[di%dl.length]=y;di++;let v=lp2(lp1(y));for(const f of pk)v=f(v);v=hp(v);sl+=(v-sl)*sk;v=sl*.62+(v-sl)*(load?2.3:1.7);let m=ibp(hi[i])*2.2+thp(hi[i])*.9;for(let w=0;w<W.length;w++)m+=Math.sin(W[w]*i)*K.whine[w][1]*(.5+.5*load);m+=nz[(i*5)%N]*K.hum*.12;if(pass)out[i]=Math.tanh(v*(load?1.15:.9))*1+m}
  let e=0;for(const v of out)e+=v*v;e=Math.sqrt(e/N);const g=K.gain*(load?.24:.115)*lerp(.80,1.12,clamp(rpm/(k==='four'?13000:9000),0,1))/Math.max(e,1e-5);let pkv=0;for(let i=0;i<N;i++){out[i]*=g;pkv=Math.max(pkv,Math.abs(out[i]))}if(pkv>.95)for(let i=0;i<N;i++)out[i]=Math.tanh(out[i]*1.0)*.95/Math.max(.95,Math.tanh(pkv));return out};
/* 收油回火：短促的爆聲 */
E.pop=function(sr,seed=1){const R=rng(seed*977),N=Math.floor(sr*.16),o=new Float32Array(N),lp=bq('lp',900+R()*1300,.8,sr),pk=bq('pk',150+R()*120,1.5,sr,8);for(let i=0;i<N;i++){const t=i/sr;o[i]=Math.tanh(pk(lp((R()*2-1)*Math.exp(-t*55)+Math.sin(2*PI*(130-300*t)*t)*Math.exp(-t*38)*.9))*1.6)*.6}return o};
E.layers=sp=>{const lo=sp.idle,hi=sp.red*1.02,n=sp.cyl===4?7:6,o=[];for(let i=0;i<n;i++)o.push(lo*Math.pow(hi/lo,i/(n-1)));return o};
/* ---------- 播放 ---------- */
E.make=function(c,sp,to){const k=E.kindOf(sp),R=E.layers(sp),key=k+'|'+R.map(Math.round).join(),B=E.make.cache[key]||(E.make.cache[key]=R.map(r=>[1,0].map(l=>{const d=E.loop(k,r,l,c.sampleRate),b=c.createBuffer(1,d.length,c.sampleRate);b.copyToChannel(d,0);return b}))),out=c.createGain();out.gain.value=0;out.connect(to);
  const L=R.map((r,i)=>B[i].map((b,j)=>{const s=c.createBufferSource(),g=c.createGain();s.buffer=b;s.loop=true;g.gain.value=0;s.connect(g);g.connect(out);s.start(0,Math.random()*b.duration*.5);return{s,g}}));const pops=E.make.pops||(E.make.pops=[1,2,3,4].map(n=>{const d=E.pop(c.sampleRate,n),b=c.createBuffer(1,d.length,c.sampleRate);b.copyToChannel(d,0);return b}));
  let ld=0,was=0,popT=0,lim=0;
  return{key,out,set(p,vol,t){const S=(q,v,k=.03)=>q.setTargetAtTime(v,t,k),cut=p.shiftT>0?0:1,l=clamp(p.thr,0,1)*cut;ld+=(l-ld)*.35;
    /* 紅線斷油：一斷一續 */lim=(lim+1)%8;const rl=sp.gears&&p.rpm>sp.red*1.0&&l>.5&&lim<3?.35:1;
    const rpm=clamp(p.rpm,R[0]*.82,R[R.length-1]*1.06),x=clamp(Math.log(rpm/R[0])/Math.log(R[1]/R[0]),0,R.length-1);
    L.forEach((q,i)=>{const w=Math.max(0,1-Math.abs(x-i)),a=Math.sin(w*PI/2),on=Math.sqrt(clamp(ld*1.25,0,1)),of=Math.sqrt(1-clamp(ld*1.25,0,1)*.92);for(const[z,m]of[[q[0],on],[q[1],of]]){S(z.g.gain,a*m,.028);if(w>0||i===Math.round(x))S(z.s.playbackRate,rpm/R[i],.02)}});
    S(out.gain,vol*rl*(.62+.38*ld),.03);
    /* 高轉收油：排氣管回火 */if(was>.45&&l<.1&&cut&&p.rpm>sp.red*.5)popT=.9;was+=(l-was)*.2;if(popT>0&&l<.15){popT-=.016;if(Math.random()<(k==='single'?.018:k==='four'?.05:.075)){const s=c.createBufferSource(),g=c.createGain();s.buffer=pops[Math.random()*4|0];s.playbackRate.value=.8+Math.random()*.7;g.gain.value=vol*(.10+Math.random()*.20)*(k==='single'?.6:1);s.connect(g);g.connect(to);s.start()}}else if(l>.2)popT=0},
    stop(){out.gain.setTargetAtTime(0,c.currentTime,.05);setTimeout(()=>{L.flat().forEach(q=>{try{q.s.stop()}catch{}});out.disconnect()},400)}}};
E.make.cache={};
})();
