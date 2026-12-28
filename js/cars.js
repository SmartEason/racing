/* 路上的四輪車：車身側面是一圈環繞曲面（輪拱真的挖開），再加引擎蓋、座艙玻璃與車頂。
   單位公尺，z 朝前、y 朝上、x 朝左。外形參考常見的日系家用車，不使用品牌標誌 */
(function(){
const C=window.Cars={},T=Track,{clamp,lerp,sstep}=T,PI=Math.PI;
const cr=(P,x)=>{let i=0;const n=P.length;while(i<n-2&&x>P[i+1][0])i++;const a=P[Math.max(0,i-1)],b=P[i],c=P[i+1],d=P[Math.min(n-1,i+2)],t=clamp((x-b[0])/((c[0]-b[0])||1),0,1),w=c[0]-b[0],m1=((c[1]-a[1])/((c[0]-a[0])||1))*w,m2=((d[1]-b[1])/((d[0]-b[0])||1))*w,t2=t*t,t3=t2*t;return(2*t3-3*t2+1)*b[1]+(t3-2*t2+t)*m1+(-2*t3+3*t2)*c[1]+(t3-t2)*m2}; // x 遞增的平滑曲線
const ln=(P,x)=>{let i=0;while(i<P.length-2&&x>P[i+1][0])i++;const b=P[i],c=P[i+1];return lerp(b[1],c[1],clamp((x-b[0])/((c[0]-b[0])||1),0,1))};
/* 規格。belt 腰線、hood 引擎蓋中線、roof 車頂中線（z 遞增）；side/front/rear：高度→內縮量；dr 車門縫；well 輪心 z */
const SPEC={
 sedan:{zF:2.31,zR:-2.31,W:.888,nose:.30,tail:.20,well:[1.385,-1.315],R:.375,wr:.327,sill:.23,bot:.20,
  belt:[[-2.31,.985],[-1.75,1.0],[-1.0,.965],[.3,.925],[1.0,.90],[1.6,.835],[2.0,.755],[2.31,.665]],
  roof:[[-2.31,1.05],[-1.98,1.075],[-1.72,1.09],[-1.02,1.365],[-.45,1.432],[-.05,1.435],[.28,1.395],[1.12,.985]],zc:1.12,zA:.26,zB:-1.0,zd:-1.72,hood:[[1.12,.985],[1.6,.93],[2.0,.84],[2.31,.69]],
  side:[[.18,.075],[.27,.022],[.42,.012],[.55,.020],[.68,.004],[.76,.0],[.80,.018],[1.0,.055]],front:[[.18,.14],[.26,.05],[.40,.0],[.54,.012],[.66,.06],[.76,.13]],rear:[[.20,.12],[.32,.02],[.46,.0],[.62,.035],[.80,.045],[.98,.03],[1.08,.07]],xr:.60,ins:.05,bp:-.28,qp:-1.02,dr:[.86,-.26,-1.12]},
 suv:{zF:2.30,zR:-2.30,W:.928,nose:.25,tail:.15,well:[1.365,-1.325],R:.425,wr:.372,sill:.34,bot:.26,
  belt:[[-2.30,1.12],[-1.6,1.13],[-.6,1.085],[.4,1.05],[1.1,1.03],[1.7,.985],[2.1,.92],[2.30,.86]],
  roof:[[-2.30,1.12],[-2.16,1.20],[-1.92,1.58],[-1.3,1.665],[-.4,1.685],[.12,1.67],[.42,1.625],[1.16,1.13]],zc:1.16,zA:.40,zB:-1.90,zd:-2.20,hood:[[1.16,1.13],[1.7,1.09],[2.1,1.01],[2.30,.90]],
  side:[[.24,.07],[.36,.018],[.50,.022],[.66,.028],[.80,.002],[.90,.0],[.95,.022],[1.13,.06]],front:[[.24,.13],[.34,.04],[.50,.0],[.66,.004],[.80,.02],[.90,.055]],rear:[[.26,.11],[.40,.01],[.58,.0],[.78,.03],[1.0,.03],[1.15,.05]],xr:.655,ins:.05,bp:-.20,qp:-1.42,dr:[.92,-.18,-1.06],clad:1,rails:1},
 van:{zF:2.13,zR:-2.13,W:.848,nose:.27,tail:.10,well:[1.32,-1.43],R:.365,wr:.318,sill:.25,bot:.20,
  belt:[[-2.13,1.0],[-1.0,1.0],[.2,.965],[.9,.94],[1.4,.905],[1.8,.83],[2.13,.74]],
  roof:[[-2.13,1.02],[-2.08,1.12],[-1.95,1.60],[-1.4,1.68],[-.4,1.695],[.3,1.675],[.62,1.62],[1.34,1.06]],zc:1.34,zA:.60,zB:-1.94,zd:-2.09,hood:[[1.34,1.06],[1.7,.985],[1.95,.90],[2.13,.79]],
  side:[[.18,.06],[.28,.015],[.45,.010],[.62,.014],[.74,.0],[.82,.004],[.87,.022],[1.02,.05]],front:[[.18,.13],[.28,.035],[.44,.0],[.60,.006],[.72,.04],[.80,.09]],rear:[[.20,.09],[.34,.01],[.5,.0],[.8,.012],[1.02,.03]],xr:.655,ins:.035,bp:.02,qp:-1.30,dr:[.98,.05,-1.02],slide:1},
 truck:{zF:2.36,zR:.70,W:.846,nose:.07,tail:.02,well:[1.52],R:.385,wr:.31,sill:.40,bot:.36,
  belt:[[.70,1.15],[1.4,1.15],[2.0,1.13],[2.36,1.10]],roof:[[.70,1.80],[.78,1.865],[1.3,1.90],[1.72,1.885],[1.90,1.84],[2.26,1.14]],zc:2.26,zA:1.90,zB:.74,zd:.705,hood:[[2.26,1.14],[2.30,1.135],[2.36,1.12]],
  side:[[.34,.04],[.46,.008],[.7,.0],[.9,.0],[1.0,.006],[1.16,.02]],front:[[.34,.07],[.44,.0],[.62,.0],[.8,.012],[1.0,.03],[1.14,.06]],rear:[[.34,0],[1.2,0]],xr:.70,ins:.012,bp:-9,qp:.80,dr:[2.04,.92],flat:1}};
C.SPEC=SPEC;
/* 建一台車：B 合批、c 車色、P 一般材質、G 亮面材質 */
C.body=function(kind,c,B,P,G,o={}){const S=SPEC[kind],I=new THREE.Matrix4(),V=(x,y,z)=>new THREE.Vector3(x,y,z),L=S.zF-S.zR,blk='#101214',gls='#0d1216',GL=o.glass||G;
  /* 平面輪廓：t 0 = 車頭正中、1 = 車尾正中（只算左半，另一半鏡射） */
  const W=S.W,nz=S.nose,tz=S.tail,PL=[[S.zF,0],[S.zF-nz*.10,W*.42],[S.zF-nz*.42,W*.74],[S.zF-nz*1.15,W*.94],[S.zF-nz*2.1,W*.992],[(S.zF+S.zR)/2,W],[S.zR+tz*2.4,W*.988],[S.zR+tz*1.2,W*.955],[S.zR+tz*.38,W*.78],[S.zR+tz*.07,W*.44],[S.zR,0]],LN=[0];for(let i=1;i<PL.length;i++)LN.push(LN[i-1]+Math.hypot(PL[i][0]-PL[i-1][0],PL[i][1]-PL[i-1][1]));const TT=LN.map(v=>v/LN[LN.length-1]);
  const zt=TT.map((t,i)=>[t,PL[i][0]]),xt=TT.map((t,i)=>[t,PL[i][1]]),plan=t=>[cr(zt,t),Math.max(0,cr(xt,t))],nrm=t=>{const a=plan(Math.max(0,t-.004)),b=plan(Math.min(1,t+.004));let nx=-(b[0]-a[0]),nzz=b[1]-a[1];const l=Math.hypot(nx,nzz)||1;return[nx/l,nzz/l]};
  const top=t=>cr(S.belt,plan(t)[0]);
  const wrap=(t,y,off=0)=>{const p=plan(t),n=t<=0?[0,1]:t>=1?[0,-1]:nrm(t),ws=n[0]*n[0],wf=Math.max(0,n[1])**2,wr=Math.max(0,-n[1])**2,s=ws+wf+wr,d=(ws*cr(S.side,y)+wf*cr(S.front,y)+wr*cr(S.rear,y))/s-off;return V(p[1]-n[0]*d,y,p[0]-n[1]*d)};
  const tz_=z=>{let a=0,b=1;for(let i=0;i<30;i++){const m=(a+b)/2;plan(m)[0]>z?a=m:b=m}return(a+b)/2},tf=x=>{let a=0,b=.35;for(let i=0;i<26;i++){const m=(a+b)/2;plan(m)[1]<x?a=m:b=m}return(a+b)/2},tr=x=>{let a=.65,b=1;for(let i=0;i<26;i++){const m=(a+b)/2;plan(m)[1]>x?a=m:b=m}return(a+b)/2};
  /* 格點曲面（自動鏡射） */
  const surf=(f,nu,nv,col,mat=P,hint)=>{const Q=[];for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++)Q.push(f(i/nu,j/nv));for(const s of[1,-1]){const p=[],ix=[];for(const q of Q)p.push(q.x*s,q.y,q.z);let d=0;const e1=V(),e2=V();for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const a=Q[i*(nv+1)+j],b=Q[i*(nv+1)+j+1],c_=Q[(i+1)*(nv+1)+j];d+=e1.subVectors(c_,a).cross(e2.subVectors(b,a)).dot(hint)}const fl=(d>0)===(s>0);for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const a=i*(nv+1)+j,b=a+1,c_=a+nv+1,e=c_+1;fl?ix.push(a,c_,b,b,c_,e):ix.push(a,b,c_,b,e,c_)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();B.add(g,mat,I,col)}};
  const HX=V(1,.1,0),HF=V(.3,.1,1),HR=V(.3,.1,-1),HU=V(.05,1,.05);
  /* 車身側圍：遇到輪拱就把下緣換成圓弧 */
  const bot=t=>{const z=plan(t)[0];let y=S.sill;const n=nrm(t);if(Math.abs(n[1])>.5)y=S.bot;else y=lerp(S.sill,S.bot,sstep(.15,.5,Math.abs(n[1])));return y},ts=[];for(let i=0;i<=64;i++)ts.push(i/64);
  const cut=[];for(const w of S.well){const a=tz_(w+S.R),b=tz_(w-S.R);cut.push([a,b,w]);for(let i=0;i<=16;i++)ts.push(tz_(w+S.R*Math.cos(i/16*PI)));}ts.sort((a,b)=>a-b);
  const low=(t,edge)=>{for(const[a,b,w]of cut)if(t>a-1e-5&&t<b+1e-5){const z=plan(t)[0],q=Math.max(0,S.R*S.R-(z-w)*(z-w));return Math.max(bot(t),S.wr+Math.sqrt(q)*1.02)}return bot(t)};
  const NV=11;{const rows=[];let last=-1;for(const t of ts){if(t-last<.0012&&last>=0)continue;last=t;let e=0;for(const[a,b]of cut){if(Math.abs(t-a)<1e-4)e=1;if(Math.abs(t-b)<1e-4)e=2}const y1=top(t),mk=y0=>Array.from({length:NV+1},(_,j)=>wrap(t,lerp(y0,y1,j/NV)));if(e===1){rows.push(mk(bot(t)));rows.push(mk(low(t)))}else if(e===2){rows.push(mk(low(t)));rows.push(mk(bot(t)))}else rows.push(mk(low(t)))}surf((u,v)=>rows[Math.round(u*(rows.length-1))][Math.round(v*NV)],rows.length-1,NV,c,G,HX)}
  /* 貼在側圍上的四邊形：角點 [t,y]（順序：左上、右上、右下、左下） */
  const pq=(q,col,off=.004,mat=G,nu=6,nv=3,h=HX)=>surf((u,v)=>{const a=lerp(q[0][0],q[1][0],u),b=lerp(q[3][0],q[2][0],u),ya=lerp(q[0][1],q[1][1],u),yb=lerp(q[3][1],q[2][1],u);return wrap(lerp(a,b,v),lerp(ya,yb,v),off)},nu,nv,col,mat,h);
  /* 引擎蓋、後車廂蓋 */
  const tc=tz_(S.zc),hood=(t,u,off=0)=>{const e=wrap(t,top(t)),y=cr(S.hood,e.z);return V(e.x*u,lerp(y,e.y,Math.pow(u,2.4))+off,e.z)};surf((a,b)=>hood(a*tc,b),18,10,c,G,HU);
  if(!S.flat){for(const u of[.60])surf((a,b)=>hood(lerp(tc*.30,tc*.98,a),lerp(u-.02*(1-a),u+.012,b),.003),10,1,'#00000',G,HU);surf((a,b)=>hood(tc*lerp(.965,1,a),b,.003),1,10,blk,P,HU)}
  const td=tz_(S.zd);surf((a,b)=>{const e=wrap(lerp(td,1,a),top(lerp(td,1,a))),y=cr(S.roof,e.z);return V(e.x*b,lerp(y,e.y,Math.pow(b,2.6)),e.z)},10,10,c,G,HU);
  /* 座艙：中線 yc、車頂邊樑 (xr,yr)、腰線 */
  const yc=z=>cr(S.roof,z),kz=z=>clamp((yc(z)-top(tz_(z)))/(yc(S.zA)-top(tz_(S.zA))),0,1),belt=z=>{const e=wrap(tz_(z),top(tz_(z)));return V(e.x-S.ins*Math.min(1,kz(z)*4),e.y,z)},rail=z=>{const b=belt(z),k=Math.pow(kz(z),.9);return V(lerp(b.x,S.xr*(1-.035*Math.max(0,-z-.6)),k),lerp(b.y,yc(z)-.055*Math.min(1,k*1.4),k),z)};
  const roof=(z,u,off=0)=>{const r=rail(z);return V(r.x*u,lerp(yc(z),r.y,Math.pow(u,2.7))+off,z)},sd=(z,v,off=0)=>{const r=rail(z),b=belt(z);return V(lerp(r.x,b.x,v)+.035*Math.sin(v*PI)*kz(z)+off,lerp(r.y,b.y,v),z)};
  const rf=o.roof||c;surf((a,b)=>roof(lerp(S.zc,S.zA,a),b),10,10,gls,GL,V(0,.6,1));surf((a,b)=>roof(lerp(S.zA,S.zB,a),b),14,10,rf,G,HU);surf((a,b)=>roof(lerp(S.zB,S.zd,a),b),8,10,S.flat?c:gls,S.flat?G:GL,V(0,.5,-1));
  const ze=S.zd+.01,zs=S.zc-.01,NS=30;surf((a,b)=>sd(lerp(zs,ze,a),b),NS,6,gls,GL,HX);
  const sp=(z0,z1,v0,v1,col,off=.004,nu=10,nv=2,m=G)=>surf((a,b)=>{const f=(q,t)=>Array.isArray(q)?lerp(q[0],q[1],t):q;return sd(lerp(f(z0,b),f(z1,b),a),lerp(f(v0,a),f(v1,a),b),off)},nu,nv,col,m,HX);
  sp(zs,ze,0,.085,rf,.004,NS,2);sp(zs,ze,.94,1,o.chrome?'#b9bec3':blk,.005,NS,1);if(S.bp>-9){sp(S.bp+.045,S.bp-.05,0,1,blk,.005,1,6);sp(S.qp+.02,S.qp-.03,0,1,blk,.005,1,6)}
  const pz={sedan:[S.qp-.10,S.qp-.34],suv:[-1.66,-1.82],van:[-1.84,-1.90],truck:[.86,.86]}[kind];sp(pz,ze,0,1,c,.006,8,6);
  if(kind==='truck'){sp(2.14,2.02,0,1,c,.005,2,6);sp(.98,ze,0,1,c,.006,3,6);const BW=World.BOX,MM=World.M4;B.add(BW,G,MM(0,1.46,.712,0,1.46,.66,.02),c);B.add(BW,GL,MM(0,1.55,.700,0,.98,.34,.012),gls);B.add(BW,G,MM(0,.78,.70,0,1.62,.76,.02),c)}
  // A 柱：沿擋風玻璃兩側
  surf((a,b)=>roof(lerp(S.zc,S.zA,a),lerp(.945,1.0,b),.006),10,1,rf,G,V(.5,.6,.6));if(!S.flat)surf((a,b)=>roof(lerp(S.zB,S.zd,a),lerp(.90,1,b),.006),8,1,rf,G,V(.5,.5,-.6));
  surf((a,b)=>roof(lerp(S.zA+.07,S.zA+.005,a),b,.004),1,10,'#050607',G,V(0,.7,.7));
  /* 車門縫、把手、裙邊 */
  const seam=(z,y0,y1)=>{const t=tz_(z);pq([[t-.0011,y1],[t+.0011,y1],[t+.0011,y0],[t-.0011,y0]],'#040505',.0015,P,1,8)};for(const z of S.dr)seam(z,S.sill+.04,top(tz_(z))-.005);{const a=tz_(S.dr[0]),b=tz_(S.dr[S.dr.length-1]);pq([[a,S.sill+.05],[b,S.sill+.05],[b,S.sill+.042],[a,S.sill+.042]],'#040505',.0015,P,24,1)}
  for(let i=0;i<S.dr.length-1;i++){const z=S.dr[i+1]+(S.slide&&i===1?.62:.16),y=top(tz_(z))-(S.flat?.20:.105),t=tz_(z),e=.105/L*.86;pq([[t-e,y],[t+e,y],[t+e*.96,y-.026],[t-e*.96,y-.026]],o.chrome?'#a9aeb3':c,.026,G,5,2);pq([[t-e*1.0,y-.022],[t+e*1.0,y-.022],[t+e*.95,y-.038],[t-e*.95,y-.038]],'#0b0c0d',.0015,P,4,1)}
  if(S.slide){const y=top(tz_(-1.2))-.15;pq([[tz_(-1.04),y],[tz_(-1.95),y],[tz_(-1.95),y-.014],[tz_(-1.04),y-.014]],'#060707',.002,P,8,1)}
  if(S.clad){const h=S.sill+.11;for(const[a,b]of[[tz_(S.well[0]-S.R),tz_(S.well[1]+S.R)]])pq([[a,h],[b,h],[b,S.sill],[a,S.sill]],'#1d2023',.012,P,18,3);for(const w of S.well)surf((a,b)=>{const q=a*PI,r=S.R+lerp(-.004,.065,b),z=w+Math.cos(q)*r,y=S.wr+Math.sin(q)*r*1.02;return wrap(tz_(z),Math.max(S.sill,y),.013)},20,2,'#1d2023',P,HX)}
  else for(const w of S.well)surf((a,b)=>{const q=a*PI,r=S.R+lerp(-.003,.016,b);return wrap(tz_(w+Math.cos(q)*r),Math.max(S.sill,S.wr+Math.sin(q)*r*1.02),.008)},20,1,c,G,HX);
  if(S.rails)for(const s of[1,-1])B.add(Bike.pipe([[s*.60,1.60,.30],[s*.615,1.70,.12],[s*.62,1.735,-.6],[s*.61,1.71,-1.45],[s*.59,1.62,-1.72]],.017,6,18),G,I,'#9ea3a8');
  /* 下圍黑色飾條：前後保桿底部到輪拱 */
  if(!S.flat){const h=S.bot+(S.clad?.10:.075),a=tz_(S.well[0]+S.R)-.004,b=tz_(S.well[1]-S.R)+.004;pq([[0,h],[a,h+.01],[a,S.bot],[0,S.bot]],'#141618',.006,P,20,2);pq([[b,h+.01],[1,h],[1,S.bot],[b,S.bot]],'#141618',.006,P,20,2)}
  /* 車頭：頭燈、水箱罩、霧燈、保桿 */
  const f=tf,BX=World.BOX,CY=World.CYL,M=World.M4,box=(x,y,z,a,b,d,col,m=P,rx=0,ry=0,rz=0)=>B.add(BX,m,M(x,y,z,ry,a,b,d,rx,rz),col);
  if(kind==='sedan'){pq([[f(.47),.685],[tz_(1.80),.745],[tz_(1.90),.655],[f(.50),.585]],'#0c0e10',.005,G,10,4,HF);pq([[f(.50),.672],[tz_(1.84),.732],[tz_(1.845),.715],[f(.51),.650]],'#ffffff',.009,P,10,1,HF);pq([[f(.53),.635],[f(.64),.655],[f(.64),.600],[f(.55),.595]],'#dfe8ee',.010,G,3,2,HF);pq([[f(.68),.655],[f(.77),.680],[f(.76),.620],[f(.68),.605]],'#dfe8ee',.010,G,3,2,HF);
    pq([[0,.655],[f(.47),.685],[f(.50),.60],[0,.585]],'#0b0c0d',.004,G,8,3,HF);pq([[f(.10),.633],[f(.48),.655],[f(.49),.640],[f(.10),.612]],'#c9ced2',.009,G,6,1,HF);
    pq([[0,.515],[f(.60),.535],[f(.70),.285],[0,.265]],'#0a0b0c',.004,G,10,5,HF);for(let i=0;i<6;i++){const y=.30+i*.040;pq([[0,y+.012],[f(.66-i*.012),y+.014],[f(.66-i*.012),y],[0,y-.002]],'#2c3034',.012,G,8,1,HF)}
    pq([[f(.72),.505],[tz_(1.98),.515],[tz_(2.02),.38],[f(.74),.36]],'#0d0f10',.004,G,5,3,HF);pq([[f(.745),.44],[f(.80),.445],[f(.80),.405],[f(.75),.40]],'#e9edf0',.010,P,2,1,HF)}
  if(kind==='suv'){pq([[f(.50),.86],[tz_(1.86),.925],[tz_(1.94),.835],[f(.53),.765]],'#0c0e10',.005,G,10,4,HF);pq([[f(.53),.842],[tz_(1.90),.905],[tz_(1.905),.885],[f(.54),.818]],'#ffffff',.009,P,10,1,HF);pq([[f(.56),.805],[f(.67),.826],[f(.67),.780],[f(.58),.772]],'#dfe8ee',.010,G,3,2,HF);
    pq([[0,.855],[f(.50),.86],[f(.57),.745],[f(.50),.70]],'#0b0c0d',.004,G,8,3,HF);pq([[0,.70],[f(.50),.70],[f(.44),.44],[0,.43]],'#0b0c0d',.005,G,8,4,HF);pq([[0,.86],[f(.52),.865],[f(.50),.70],[0,.70]],'#0b0c0d',.005,G,8,4,HF);
    for(let i=0;i<8;i++){const y=.47+i*.046;pq([[0,y+.013],[f(.45+.012*i),y+.013],[f(.45+.012*i),y],[0,y]],'#30353a',.013,G,8,1,HF)}pq([[0,.715],[f(.52),.715],[f(.52),.695],[0,.695]],'#aeb4b9',.016,G,8,1,HF);
    pq([[f(.62),.60],[tz_(2.0),.62],[tz_(2.04),.44],[f(.60),.42]],'#15181a',.006,P,5,3,HF);pq([[f(.70),.555],[f(.78),.56],[f(.78),.515],[f(.70),.51]],'#e9edf0',.012,P,2,1,HF);pq([[0,.36],[f(.62),.37],[f(.60),.29],[0,.28]],'#aeb4b9',.010,G,8,2,HF)}
  if(kind==='van'){pq([[f(.50),.775],[tz_(1.60),.885],[tz_(1.74),.755],[f(.54),.665]],'#0c0e10',.005,G,10,4,HF);pq([[f(.53),.755],[tz_(1.64),.862],[tz_(1.65),.838],[f(.54),.730]],'#ffffff',.009,P,10,1,HF);pq([[f(.58),.718],[f(.69),.748],[f(.69),.695],[f(.60),.678]],'#dfe8ee',.010,G,3,2,HF);
    pq([[0,.735],[f(.50),.765],[f(.52),.69],[0,.67]],'#0b0c0d',.004,G,8,2,HF);pq([[f(.10),.715],[f(.50),.735],[f(.50),.72],[f(.10),.695]],'#c9ced2',.009,G,6,1,HF);pq([[0,.54],[f(.52),.55],[f(.60),.30],[0,.28]],'#0a0b0c',.004,G,8,4,HF);for(let i=0;i<5;i++){const y=.32+i*.042;pq([[0,y+.012],[f(.56-i*.01),y+.013],[f(.56-i*.01),y],[0,y-.001]],'#2c3034',.011,G,8,1,HF)}pq([[f(.64),.52],[tz_(1.86),.53],[tz_(1.90),.42],[f(.68),.40]],'#15181a',.005,P,4,3,HF)}
  if(kind==='truck'){pq([[f(.40),.86],[f(.74),.88],[f(.74),.68],[f(.42),.68]],'#0c0e10',.006,G,5,4,HF);pq([[f(.44),.835],[f(.70),.85],[f(.70),.71],[f(.45),.71]],'#eef2f4',.010,G,4,3,HF);pq([[f(.755),.87],[tz_(2.22),.87],[tz_(2.22),.69],[f(.755),.69]],'#e8901c',.008,P,3,2,HF);pq([[0,.84],[f(.38),.85],[f(.40),.70],[0,.70]],'#16191b',.006,G,6,3,HF);for(let i=0;i<3;i++)pq([[0,.735+i*.04],[f(.37),.738+i*.04],[f(.37),.722+i*.04],[0,.719+i*.04]],'#c3c8cc',.012,G,6,1,HF);pq([[0,.60],[tz_(2.14),.60],[tz_(2.14),.38],[0,.37]],'#d7dadc',.016,G,12,4,HF);pq([[0,.53],[f(.40),.53],[f(.38),.42],[0,.42]],'#101214',.020,P,5,2,HF);pq([[0,1.085],[f(.70),1.085],[f(.70),1.04],[0,1.04]],'#15181a',.004,P,8,2,HF)}
  if(!S.flat){const e=wrap(0,kind==='suv'?.775:kind==='van'?.702:.622,.014);B.add(new THREE.TorusGeometry(.050,.008,6,18).scale(1.35,1,1),G,M(0,e.y,e.z,0,1,1,1),'#d5dade')}
  const plate=(y,front)=>{const e=wrap(front?0:1,y,.018),s=front?1:-1;box(0,y,e.z,.38,.155,.014,'#f3f3ee');box(0,y,e.z+s*.008,.30,.075,.006,'#1b1e22')};plate(kind==='sedan'?.44:kind==='suv'?.55:kind==='van'?.43:.48,1);
  /* 車尾：尾燈、把手飾條、保桿 */
  if(!S.flat){const Tq=(q,col,off,m,nu=6,nv=3)=>pq(q,col,off,m,nu,nv,HR),r=tr;
    if(kind==='sedan'){Tq([[tz_(-1.86),.945],[r(.42),.905],[r(.45),.785],[tz_(-1.90),.80]],'#6e0c0a',.006,G,10,4);Tq([[tz_(-1.92),.915],[r(.45),.878],[r(.46),.850],[tz_(-1.93),.882]],'#ff3b28',.010,P,10,1);Tq([[r(.70),.845],[r(.50),.835],[r(.50),.800],[r(.70),.808]],'#e7e2d8',.010,G,4,1);Tq([[r(.42),.90],[1,.89],[1,.862],[r(.42),.87]],'#c3c8cc',.009,G,6,1);Tq([[r(.62),.38],[1,.38],[1,.24],[r(.70),.24]],'#121416',.007,P,10,3);plate(.70,0);box(0,1.445,-.88,.03,.035,.12,blk,G)}
    if(kind==='suv'){Tq([[tz_(-1.94),1.075],[r(.50),1.035],[r(.53),.90],[tz_(-1.98),.93]],'#6e0c0a',.006,G,10,4);Tq([[tz_(-2.0),1.045],[r(.53),1.008],[r(.54),.975],[tz_(-2.01),1.01]],'#ff3b28',.010,P,10,1);Tq([[r(.74),.965],[r(.56),.955],[r(.56),.915],[r(.74),.925]],'#e7e2d8',.010,G,4,1);Tq([[r(.50),1.0],[1,1.0],[1,.95],[r(.51),.95]],'#17191c',.008,G,6,2);Tq([[tz_(-1.92),.56],[1,.56],[1,.28],[tz_(-1.96),.30]],'#1a1d20',.006,P,10,4);plate(.80,0);}
    if(kind==='van'){Tq([[tz_(-2.0),1.0],[r(.62),.985],[r(.64),.66],[tz_(-1.99),.70]],'#6e0c0a',.007,G,6,6);Tq([[r(.80),.96],[r(.75),.96],[r(.77),.72],[r(.81),.72]],'#ff3b28',.011,P,2,5);Tq([[r(.73),.76],[r(.66),.758],[r(.67),.70],[r(.74),.703]],'#e7e2d8',.011,G,2,1);Tq([[r(.58),.90],[1,.90],[1,.865],[r(.58),.865]],'#c3c8cc',.010,G,6,1);Tq([[r(.60),.36],[1,.36],[1,.23],[r(.68),.23]],'#15181a',.007,P,8,2);plate(.74,0)}
    if(kind!=='sedan'){surf((a,b)=>{const z=lerp(S.zB+.10,S.zB-.10,a);return V(lerp(0,S.xr*.86,b),yc(S.zB)+.012-.02*b*b-a*.012,z)},3,8,rf,G,HU);surf((a,b)=>V(lerp(0,S.xr*.86,b),yc(S.zB)-.0-.02*b*b-a*.030,lerp(S.zB-.10,S.zB+.02,a)),2,8,blk,P,V(0,-1,-.3))}
    box(.18,yc(S.zB)-.36,S.zB-(kind==='sedan'?.0:.19),.0,.0,.0,blk)}
  /* 後照鏡、雨刷、底盤、輪子 */
  for(const s of[1,-1]){if(!S.flat){const z=S.zc-.34,b=belt(z);B.add(MIR,G,M(s*(b.x+.115),b.y+.075,z,s*-.12,.105,.070,.075),c);B.add(MIR,G,M(s*(b.x+.112),b.y+.072,z-.018,s*-.12,.092,.058,.068),'#1a2228');box(s*(b.x+.035),b.y+.028,z,.07,.022,.05,blk)}else{B.add(Bike.pipe([[s*.80,1.62,1.98],[s*.93,1.66,2.10],[s*.95,1.52,2.12]],.010,5,8),P,I,blk);box(s*.955,1.46,2.12,.15,.27,.055,blk,P);box(s*.955,1.46,2.09,.125,.24,.012,'#5d6b74',G)}
    B.add(Bike.pipe(S.flat?[[s*.10+.1,1.16,2.30],[s*.10+.35,1.24,2.265]]:[[s*.30,yc(S.zc-.02)+.005,S.zc-.02],[s*.02,yc(S.zc-.10)+.012,S.zc-.10]],.006,4,4),P,I,'#0a0b0c')}
  box(0,S.bot+.04,(S.zF+S.zR)/2,W*1.66,.16,L*.90,'#0c0d0e');
  for(const w of S.well)for(const s of[1,-1]){B.add(WELL,P,M(s*(W-.20),S.wr,w,0,S.R*1.0,.30,S.R*1.0,0,PI/2),'#08090a');C.wheel(B,P,G,s*(W-.115),w,S.wr,kind==='truck'?.18:.205,s,o.alloy||0)}
  return S};
const MIR=(()=>{const g=new THREE.SphereGeometry(1,14,10),p=g.attributes.position;for(let i=0;i<p.count;i++){const e=q=>Math.sign(q)*Math.pow(Math.abs(q),.72);p.setXYZ(i,e(p.getX(i)),e(p.getY(i)),e(p.getZ(i)))}g.computeVertexNormals();return g})();
const WELL=new THREE.CylinderGeometry(1,1,1,28,1,true);{const ix=WELL.index.array;for(let i=0;i<ix.length;i+=3){const t=ix[i];ix[i]=ix[i+1];ix[i+1]=t}WELL.computeVertexNormals()} // 內壁朝內
/* 輪胎（有胎肩）＋鋁圈：0 五雙輻、1 十輻、2 鐵圈 */
const WG={};C.wheel=function(B,P,G,x,z,r,w,s,style){const V2=(a,b)=>new THREE.Vector2(a,b),M=World.M4,rk=style===2?.62:.70;if(!WG.t){const L=(p,n)=>{const g=new THREE.LatheGeometry(p.map(q=>V2(...q)),n);g.rotateZ(-PI/2);return g};
    WG.t=L([[.69,-.46],[.76,-.5],[.92,-.49],[.985,-.42],[1,-.25],[1,.25],[.985,.42],[.92,.49],[.76,.5],[.69,.46]],32);WG.rim=L([[.70,.47],[.665,.46],[.64,.36],[.62,.0],[.62,-.4]],32);WG.back=L([[0,.02],[.63,.02]],28);WG.disc=L([[.12,.10],[.42,.10],[.42,.06]],24);WG.cap=L([[0,.40],[.075,.39],[.10,.33],[.13,.25]],16);
    const sp=(h0,h1,d)=>{const g=new THREE.BoxGeometry(1,1,1,1,3,1),p=g.attributes.position;for(let i=0;i<p.count;i++){const v=p.getY(i)+.5,k=lerp(h0,h1,v);p.setXYZ(i,p.getX(i)*d*.5+lerp(.31,.405,Math.sin(v*PI/2)),.08+v*.575,p.getZ(i)*k)}g.computeVertexNormals();return g};WG.s=sp(.075,.105,.13);WG.n=sp(.060,.070,.12);WG.steel=L([[.0,.22],[.18,.24],[.30,.36],[.46,.33],[.62,.12]],28)}
  const m=(rx=0,k=1)=>new THREE.Matrix4().makeTranslation(x,r,z).multiply(new THREE.Matrix4().makeRotationX(rx)).multiply(new THREE.Matrix4().makeScale(s>0?w:-w,r,r)),add=(g,mt,c,rx)=>{let q=g;if(s<0){q=WG['f'+g.uuid];if(!q){q=g.clone();const ix=q.index.array.slice();for(let i=0;i<ix.length;i+=3){const t=ix[i];ix[i]=ix[i+1];ix[i+1]=t}q.setIndex([...ix]);const n=q.attributes.normal;WG['f'+g.uuid]=q}}B.add(q,mt,m(rx),c)};
  add(WG.t,P,'#141517');add(WG.rim,G,style===2?'#50565b':'#4a4f54');if(style===2){add(WG.steel,G,'#5d6368');add(WG.cap,G,'#7d8388');return}add(WG.back,P,'#0c0d0e');add(WG.disc,G,'#5a5f63');const cl=style===1?'#565b60':'#4c5156';if(style===1)for(let i=0;i<10;i++)add(WG.n,G,cl,i*PI/5);else for(let i=0;i<5;i++)for(const d of[-.16,.16])add(WG.s,G,cl,i*PI*.4+d);add(WG.cap,G,cl)};
})();
