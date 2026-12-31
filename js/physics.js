/* 機車物理：前後輪荷重、摩擦圓、ABS/TCS、檔位、摔車；以及 AI 駕駛 */
(function(){
const K=window.Bike,T=Track,{clamp,lerp}=T,G=9.81;
K.ver=b=>b==='scooter'?'v6':'v4'; // 各車的物理版本：性能改版時遞增，該車舊紀錄即失效
const _t=new THREE.Vector3(),sm=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)};
/* 白牌油門到底的推力（牛頓）：低速有力，52～90 km/h 慢慢收，到極速歸零。以原廠重量計算，減重後會更快 */
const drive=(sp,v)=>{const q=K.ENG[sp.eng],k=v*3.6,m=K.SPECS.scooter.mass;return Math.max(0,m*(q.b*(1-(k/sp.top)**2)+q.x*(1-sm(52,90,k)))*Math.min(1,.6+v*.16)+sp.cd*v*v+m*G*.014)};
// slip 打滑多久會摔，hit 撞擊門檻倍率，sus 避震對抓地力和轉向的影響程度
const FALL={loose:{slip:Infinity,hit:1.5,sus:.4},std:{slip:.5,hit:1,sus:.8},strict:{slip:.28,hit:.75,sus:1}};
/* 傾角：壓到 lean−9° 之前很快，之後放慢，最多到 lean 就停住，不會因為傾角摔車 */
const DEG=Math.PI/180,SOFT=9*DEG,SLOW=24*DEG;
/* 起身：每秒固定度數（線性），反打方向時較快；inp.up 是玩家設定的倍率 */
const UP=60*DEG,REV=1.9;
K.latMax=sp=>Math.min(Math.tan(sp.lean*DEG),sp.mu*sp.lat*.95); // 過彎極限（g）
// 扭力曲線：轉速比 → 相對扭力（1 = 紅線處的最大馬力扭力）
const TQ=[[0,.32],[.2,.55],[.4,.84],[.6,1.03],[.78,1.1],[.92,1.03],[1,.93],[1.04,0]];
const tq=r=>{if(r<=0)return TQ[0][1];for(let i=1;i<TQ.length;i++)if(r<TQ[i][0]){const a=TQ[i-1],b=TQ[i];return lerp(a[1],b[1],(r-a[0])/(b[0]-a[0]))}return 0};
// 摩擦圓的形狀：煞車或補油用掉 x（0–1）之後，還剩多少側向抓地力。指數越大，邊煞邊彎越不會推頭（2 = 正圓）
const PW=2.6,left=x=>x>=1?0:Math.pow(1-Math.pow(Math.max(0,x),PW),1/PW);
class Phys{
  constructor(type,s,dir,opt){this.sp=opt?.spec||K.SPECS[type];this.dir=dir;this.opt={assist:0,ab:false,gear:'auto',abs:true,tcs:true,fall:'std',...opt};this.reset(s)}
  reset(s){const p=T.at(s,{}),d=1.85*this.dir,q=T.pos(s,d,0,new THREE.Vector3());
    this.v=0;this.lean=0;this.flick=0;this.steer=0;this.h=p.h+(this.dir<0?Math.PI:0);this.x=q.x;this.y=q.y;this.z=q.z;this.s=s;this.d=d;this.i=p.i;this.slope=Math.atan(p.g*this.dir);
    this.pitch=0;this.zf=this.zr=this.vf=this.vr=0;this.lF=this.lR=this.gF=this.gR=1;this.bot=0;this.kr=[];this.hF=this.hR=null;this.yaw=0;this.wh=0;this.land=0;this.gear=0;this.rpm=this.sp.idle;this.ax=0;this.axL=0;this.alat=0;this.thr=0;this.brk=0;this.bf=0;this.br=0;
    this.slide=0;this.slipF=0;this.slipR=0;this.lockF=false;this.lockR=false;this.spin=false;this.absOn=0;this.tcsOn=0;this.shiftT=0;this.shiftC=0;this.deny=0;this.scrape=0;this.off=false;this.crash=null;this.event=null;this.why='';this.err=0;this.nT=(this.nT||0)+1}
  vred(g){const G_=this.sp.gears;return this.sp.top/3.6*1.02*G_[G_.length-1]/G_[g]} // 該檔紅線時速
  // 方向鍵打到底所要求的側向加速度：比極限傾角多 3°，確保壓得到極限
  acmd(v){const sp=this.sp;return Math.min(Math.tan((sp.lean+3)*DEG)*G,sp.mu*sp.lat*G*.95,v*v/4.6)}
  shift(n){const g=this.sp.gears;if(!g||this.crash||this.shiftC>0)return false;const t=this.gear+n;if(t<0||t>=g.length)return false;
    if(n<0&&this.v>this.vred(t)*1.03){this.deny=.5;return false} // 轉速會爆表，拒絕退檔
    this.gear=t;this.shiftT=n>0?.13:.09;this.shiftC=.12;return true}
  step(inp,dt){const sp=this.sp,o=this.opt,dir=this.dir,m=sp.mass,P=T.at(this.s,this._p||(this._p={}));
    if(this.crash){this.stepCrash(dt);return}
    this.event=null;const v=this.v,road=Math.abs(this.d)<4.75,mu=road?sp.mu:.62,K_=road?sp.lat:1,F=FALL[o.fall]||FALL.std;
    this.steer+=clamp(clamp(inp.steer||0,-1,1)-this.steer,-14*dt,14*dt);
    let thr=clamp(inp.thr||0,0,1),bf=clamp(inp.bf??inp.brk??0,0,1),br=clamp(inp.br??(inp.brk??0)*.3,0,1);
    const hr=P.h+(dir<0?Math.PI:0);let e=hr-this.h;e=Math.atan2(Math.sin(e),Math.cos(e));this.err=e;
    if(o.ab){const al=T.allowed(this.s,dir,v,Math.min(sp.mu*sp.lat*.55,K.latMax(sp)*.72)*G,4.8);if(v>al){const b=clamp((v-al)*.3,0,.8);bf=Math.max(bf,b);br=Math.max(br,b*.3);thr=0}else if(v>al-1.5)thr*=.35}
    /* --- 前後輪荷重（加減速時重心轉移，懸吊讓轉移慢一拍） --- */
    const slope=Math.atan(P.g*dir),W=m*G*Math.cos(slope);this.axL+=(this.ax-this.axL)*Math.min(1,dt*9);
    /* 輪胎實際荷重＝避震器當下的彈簧力＋阻尼力（lF、lR）：剛煞車時前叉還沒壓下去，前輪荷重慢慢才上來；
       過坑回彈的瞬間荷重變小，抓地力也跟著變小 */
    const Ns=clamp(W*sp.wf-m*(this.axL+G*Math.sin(slope))*sp.hl,W*.02,W*.98),Nf=clamp(lerp(Ns,W*sp.wf*this.lF,F.sus),W*.02,W*1.25),Nr=clamp(lerp(W-Ns,W*(1-sp.wf)*this.lR,F.sus),W*.02,W*1.25),Nt=Nf+Nr,cf=mu*Nf,cr=mu*Nr,cb=cf*(sp.bk||1); // cb：前輪能承受的煞車力
    /* --- 側向需求（前輪離地時比較不聽話） --- */
    const am=this.acmd(v);let want=(inp.ang===undefined?this.steer*am:clamp(Math.tan(this.steer*(sp.lean+1)*DEG)*G,-am,am))*(1-Math.min(.25,this.wh*.8));
    if(o.assist>0&&v>1.5){const look=T.at(this.s+dir*v*.28,this._l||(this._l={})),kr=-look.k*dir,free=1-Math.abs(this.steer)*.45;want+=o.assist*free*(v*v*kr-clamp(e,-.6,.6)*v*3.2);
      if(o.assist>.5){const ln=clamp(this.d*dir-1.85,-3,3);want-=(o.assist-.5)*2*free*ln*.55*Math.min(v,14)*.32}
      const own=Math.abs(this.steer)*this.acmd(v),top=Math.max(own,Math.tan((sp.lean-6)*DEG)*G);want=clamp(want,-top,top)} // 輔助自己不會壓到底
    const lat=m*Math.min(Math.abs(G*Math.tan(this.lean))/K_,mu*G*.98),fyF=lat*Nf/Nt,fyR=lat*Nr/Nt;
    /* --- 引擎 --- */
    this.shiftT-=dt;this.shiftC-=dt;this.deny=Math.max(0,this.deny-dt);let Fd=0,eb=0,r=0;
    if(sp.gears){const n=sp.gears.length;r=v/this.vred(this.gear);
      if(o.gear==='auto'&&this.shiftT<=0&&this.shiftC<=0){const lim=Math.abs(this.lean)>.6?1:.95;if(r>lim&&this.gear<n-1&&thr>.05)this.shift(1);else if(this.gear>0&&r<(thr>.6?.52:bf>.1?.46:.38)&&v<this.vred(this.gear-1)*.92)this.shift(-1);r=v/this.vred(this.gear)}
      const re=this.gear===0&&thr>.05?Math.max(r,.5):r; // 一檔起步半離合
      Fd=thr*sp.power/this.vred(this.gear)*tq(re)*(this.shiftT>0?0:1);
      if(v>.8)eb=m*1.15*Math.min(r,1.15)*Math.pow(this.vred(n-1)/this.vred(this.gear),.4)*(1-Math.min(1,thr*7));
      let tr=Math.max(sp.idle,r*sp.red);if(this.gear===0&&v<this.vred(0)*.5)tr=Math.max(tr,sp.idle+(sp.red*.5-sp.idle)*thr);if(this.spin)tr=Math.min(sp.red*1.02,tr*1.25);this.rpm=lerp(this.rpm,Math.min(tr,sp.red*1.03),Math.min(1,dt*14))}
    else{Fd=thr*(drive(sp,v)+m*G*Math.max(0,Math.sin(slope))*(K.ENG[sp.eng].up||0));if(v>1)eb=m*.55*(1-Math.min(1,thr*7));const t=v<.5&&thr<.05?sp.idle:sp.idle+(sp.red-sp.idle)*clamp(.2+thr*.42+v*3.6/sp.top*.42,0,1);this.rpm=lerp(this.rpm,t,Math.min(1,dt*5))}
    /* --- 輪胎縱向：ABS / 鎖死 / TCS / 空轉 --- */
    this.absOn=Math.max(0,this.absOn-dt);this.tcsOn=Math.max(0,this.tcsOn-dt);
    let xF=bf*1.22*m*G*sp.brake/9.6,xB=br*.5*m*G,latF,latR;const mv=v>2.2;
    const roomF=cb*Math.max(.17,left(fyF/cf)),roomR=cr*Math.max(.17,left(fyR/cr));
    // 加速時荷重會壓到後輪，判斷空轉要用轉移後的抓地力（直線猛補油是翹孤輪，不是打滑）
    const NrD=clamp(W*(1-sp.wf)+(Fd+m*G*Math.sin(slope))*sp.hl,W*.3,W*.98),roomD=mu*NrD*Math.max(.17,left(lat/(mu*W)))*lerp(1,clamp(this.lR,.55,1),F.sus);
    if(o.abs){const need=Math.min(1,Math.abs(want)/(mu*K_*G))*(sp.imu?.97:.93),l=cb*Math.min(sp.absk||.88,Math.max(.3,left(need))); // 彎道 ABS：壓車時先保留轉彎的抓地力
      if(xF>l){xF=l;if(mv)this.absOn=.12}const l2=cr*.8;if(xB>l2){xB=l2;if(mv)this.absOn=.12}this.lockF=this.lockR=false}
    else{this.lockF=mv&&(this.lockF?xF>roomF*.8:xF>roomF);this.lockR=mv&&(this.lockR?xB>roomR*.8:xB>roomR);xF=Math.min(xF,cb);xB=Math.min(xB,cr)}
    if(this.lockF){xF=Math.min(xF,cb*.72);latF=cf*.2}else latF=cf*left(xF/cb);
    if(this.wh>.03)xF*=clamp(1-this.wh*12,0,1); // 前輪離地，前煞沒有作用
    let xR=Fd;this.spin=false;
    if(o.tcs){const l=Math.min(roomD*(sp.imu?.98:.95),m*(G*sp.wf/sp.hl*.86+G*Math.sin(slope)));if(xR>l){xR=l;if(v>1)this.tcsOn=.12}}else if(xR>roomD&&v>1){this.spin=true;xR=cr*.8}
    if(this.lockR){xB=Math.min(xB,cr*.72);latR=cr*.3}else{const c=xR>xB?Math.max(cr,mu*clamp(W*(1-sp.wf)+(xR+m*G*Math.sin(slope))*sp.hl,0,W*.98)):cr,x=Math.min(c,Math.abs(xR-xB-eb));latR=this.spin?cr*.35:c*left(x/c)}
    const amax=(latF+latR)/m*K_; // 煞車或補油後，剩下多少抓地力可以拿來過彎
    /* --- 動力孤輪：推力（含上坡）超過門檻，前輪就離地；抬起後重心後移，用較小的油門就能維持。
       收油、煞車、壓車都會放下；開 TCS 會壓低高度，永遠不會往後翻 --- */
    {const th=sp.lift||G*sp.wf/sp.hl*.95,wl=this.wh,go=xR/m+G*Math.sin(slope)*.8,top=o.tcs?.33:.5,ok=v>1.2&&road&&!this.spin&&bf+br<.05?1-sm(.14,.42,Math.abs(this.lean)):0;
      const tg=wl>0||go>th?top*clamp((go-th*.5)/(th*1.05),0,1)*ok:0,r=tg>wl?2.6:bf+br>.05?9:4.2;this.wh=Math.max(0,wl+clamp((tg-wl)*r,-1.6,.9)*dt);if(this.wh<.002&&tg<=0){if(wl>0&&this.whM>.07)this.land=Math.min(1,this.whM*2.4);this.wh=0;this.whM=0}else this.whM=Math.max(this.whM||0,this.wh)}
    /* --- 打滑累積 → 摔車 --- */
    const L=Math.abs(this.lean),lo=v>5?Math.max(0,Math.abs(want)-amax*1.12)/G:0;
    this.slipF=this.lockF?this.slipF+dt*(.15+L*1.5):Math.max(0,this.slipF-dt*3);
    this.slipR=this.lockR||this.spin?this.slipR+dt*(this.spin?Math.max(0,L-.15)*2.2:.06+L*1.6):Math.max(0,this.slipR-dt*2.5);
    if(!road&&lo>.1)this.slipF+=dt*(3+lo*2);
    const wSide=Math.sign(this.lean)||1;
    if(this.slipF>F.slip||this.slipR>F.slip){this.why=this.slipF>F.slip?(this.lockF?'前輪鎖死':'路肩打滑'):this.spin?'補油太猛，後輪滑掉':'後輪鎖死';this.fall(wSide);this.event='crash';return}
    const sl=Math.max(clamp(lo*3.2,0,.8),this.lockF||this.lockR?.75:0,this.spin?.65:0);this.slide=lerp(this.slide,sl,Math.min(1,dt*8));
    const yT=this.lockR||this.spin?-wSide*Math.min(.38,(L>.12?.1:.03)+this.slipR*.7)*(L>.12?1:Math.sin(this.slipR*26)):0;this.yaw=lerp(this.yaw,yT,Math.min(1,dt*7));
    /* --- 傾角與轉向（geo：前叉壓縮時龍頭角度變陡，進彎更靈活；加速坐尾時變鈍） --- */
    const a=clamp(want,-amax,amax),LIM=sp.lean*DEG,tl=clamp(Math.atan(a/G),-LIM,LIM),geo=1+clamp((this.zf-this.zr)*8,-.38,.45)*F.sus,lr=(3*sp.agile+1.3)*lerp(1,.88,F.sus)/(1+v*.012)*geo;let st=clamp((tl-this.lean)*9,-lr,lr);
    const uk=UP*(.8+.2*sp.agile)*(inp.up||1)*(1+(geo-1)*.5),rv=Math.min(lr,uk*REV),sl2=clamp((v-3)/5,0,1); // 快停下來時照舊，免得車頭亂轉
    if(st*this.lean<0){const cross=tl*this.lean<0,u=lerp(lr,cross?rv:Math.min(lr,uk),sl2);st=clamp((tl-this.lean)*12,-u,u);if(cross)this.flick=.3}
    else if(this.flick>0){this.flick-=dt;const u=lerp(lr,rv,sl2*clamp(this.flick/.3,0,1));st=clamp(st,-u,u)} // 換邊過了直立點，倒下去的速度慢慢接上
    if(st*this.lean>0){const q=Math.max((LIM-SOFT-L)/dt,SLOW);st=clamp(st,-q,q)}this.lean+=st*dt;
    /* 前後輪各自撐得住嗎：過坑回彈、出彎大油門會讓前輪變輕→往外推；後輪變輕→車尾滑一下 */
    const nd=Math.abs(Math.tan(this.lean))/(mu*K_),gF=nd>.05&&v>4?clamp(lerp(1,this.lF,F.sus)/nd,.5,1):1,gR=nd>.05&&v>4?clamp(lerp(1,this.lR,F.sus)/nd,.5,1):1;
    this.gF=gF<this.gF?gF:lerp(this.gF,1,Math.min(1,dt*7));this.gR=gR<this.gR?gR:lerp(this.gR,1,Math.min(1,dt*7));if(this.gR<.97)this.yaw=lerp(this.yaw,-wSide*(1-this.gR)*.42,Math.min(1,dt*14));this.slide=Math.max(this.slide,(1-Math.min(this.gF,this.gR))*1.1);
    this.alat=clamp(G*Math.tan(this.lean),-amax,amax)*(1-(1-this.gF)*.8-(1-this.gR)*.3);if(v>.3)this.h-=this.alat/Math.max(v,2.2)*dt;
    /* --- 縱向 --- */
    const cd=sp.cd||sp.power/Math.pow(sp.top/3.6,3)*.9,brakes=xF+xB+eb+m*G*.014;let Fx=xR-cd*v*v-(v>.5||thr>.05?m*G*Math.sin(slope):0);
    let acc=Fx/m-(road?0:v*.16)-Math.abs(this.alat)*.03*(v>4?1:0)-(this.lockF||this.lockR?0:this.slide*1.2),nv=v+acc*dt;nv=Math.max(0,nv-brakes/m*dt);
    this.ax=lerp(this.ax,(nv-v)/dt,Math.min(1,dt*20));this.v=nv;this.thr=thr;this.bf=bf;this.br=br;this.brk=Math.max(bf,br);
    this.x+=Math.sin(this.h)*nv*dt;this.z+=Math.cos(this.h)*nv*dt;this.locate();
    /* --- 路側碰撞 --- */
    const sg=this.d>0?1:-1,qi=sg>0?1:0,si=T.sideI(this.s),t=T.side[qi][si],ad=Math.abs(this.d),ei=T.edgeI(this.s),ek=t?0:T.ek[qi][ei],out=Math.sin(e)*dir*sg*this.v;
    const lb=t&&this.shape?ad>2.8?Math.min(4.9,ad-Hit.over(this,sg,t,T.wallH[qi][si],hr)):9:t===3?4.3:t?4.62:T.lim[qi][ei]; // 車身或騎士真的碰到牆才算
    this.scrape=Math.max(0,this.scrape-dt*3);this.off=ad>4.75;
    const sf=Math.max(4.85,lb-1.3),back=()=>{const d=Math.max(lb,ad-(Math.max(0,out)+4)*dt);T.shift(this,d*sg)}; // 邊界往內縮時慢慢推回來，不會瞬間橫移
    if(!t&&!ek&&ad>sf){ // 草地：越往外越陷，車子慢下來、車頭被帶回路的方向；沒有看不見的牆
      const f=clamp((ad-sf)/Math.max(.1,lb-sf),0,1.5);this.v*=1-Math.min(.9,(.15+f*.55)*dt);if(out>0)this.h+=Math.atan2(Math.sin(hr-this.h),Math.cos(hr-this.h))*Math.min(1,dt*f*4.5);
      if(ad>lb){back();if(out>9*F.hit){this.why='衝出路面';this.fall(sg*dir);this.event='crash';return}}}
    else if(ad>lb){back();
      if(out>(t?5.2:ek===2?5.2:7.5)*F.hit){this.why=t===1?'撞上擋土牆':t?'撞上護欄':ek===2?'撞上路邊房屋':'衝出路面';this.fall(sg*dir);this.event='crash';return}
      if(out>0){this.h=hr+dir*sg*.045;this.v*=1-clamp(out*.05+.03*Math.min(1,out*1.5),0,.4);this.scrape=1;this.lean*=.4;this.event='hit'}else{this.v*=1-.35*dt;this.scrape=Math.max(this.scrape,.4)}}
    /* 標誌桿、電線桿 */
    if(ad>3.6&&this.shape)for(const k of[Math.floor(this.s/6)-1,Math.floor(this.s/6),Math.floor(this.s/6)+1]){const A=T.posts.get(k);if(A)for(const q of A)if(Math.abs(q.s-this.s)<1.5&&Math.abs(q.d-this.d)<1.5&&Hit.post(this,q)){const w=Math.abs(q.d)>lb-1?-1:Math.sign(Math.abs(this.d)-Math.abs(q.d))||-1;
      if((q.s-this.s)*dir>.25&&this.v>7*F.hit){this.why='撞上'+q.name;this.fall(-w*sg*dir);this.event='crash';return}
      if(this.v>2.5)this.event='hit';this.v=Math.min(this.v*(1-3*dt),(q.s-this.s)*dir>.25?1.6:99);const m=w*sg*2.4*dt;this.h=hr-dir*sg*w*.14;T.shift(this,this.d+m)}}
    if(this.s<4||this.s>T.len-4)this.v*=.9;
    const p=T.pos(this.s,this.d,0,_t);let gy=p.y;if(ad>4.7)gy-=(ad-4.7)*.3;this.y=lerp(this.y,gy,Math.min(1,dt*30));this.slope=lerp(this.slope,slope,Math.min(1,dt*10));
    this.suspend(dt,road?1:4,slope)}
  /* 前後避震：各是一組彈簧＋阻尼，zf／zr 是比靜止時多壓縮多少（公尺）。
     荷重來自加減速的重心轉移、上下坡、過彎離心力、路面起伏和坑洞；彈簧力＋阻尼力（lF、lR，1＝靜止時）回到 step() 決定抓地力 */
  suspend(dt,rough,slope){const sp=this.sp,q=sp.sus,v=this.v,W=sp.mass*G,F0=W*sp.wf,R0=W-F0,o=this._g||(this._g={});
    const d=sp.mass*(this.ax+G*Math.sin(slope))*sp.hl,cn=Math.min(1.6,Math.hypot(1,this.alat/G))*Math.cos(slope),g1=T.at(this.s-this.dir*3,o).g,g2=T.at(this.s+this.dir*3,o).g,az=1+clamp(v*v*(g2-g1)*this.dir/6/G,-.35,.5); // 過凹處變重、過坡頂變輕
    const up=Math.min(1,this.wh*25);let Lf=(F0*cn*az-d)*(1-up),Lr=R0*cn*az+d+up*(F0-d)*.6;
    const k=this.kr;if(k.length&&(k[0][0]-=v*dt)<=0){const h=k.shift();this.vr+=h[1];this.hR=[.085,h[2]]} // 後輪晚一點壓到同一個坑
    const n=Math.min(.10,v*.0042)*rough*Math.sqrt(dt*120);this.vf+=(Math.random()-.5)*n;this.vr+=(Math.random()-.5)*n;
    const one=(z,vz,L,L0,sag,tr)=>{const w2=G/sag,lim=tr-sag,x=z/lim,t=sag*(L/L0-1);vz+=(w2*(t-z*(1+.8*Math.max(0,x)*x))-2*(vz>0?.38:.62)*Math.sqrt(w2)*vz)*dt;z+=vz*dt;const N=Math.max(0,1+z*(1+.8*Math.max(0,x)*x)/sag+2*(vz>0?.38:.62)*vz/Math.sqrt(G*sag));if(z>lim){if(vz>.25)this.bot=Math.min(1,vz);z=lim;vz=Math.min(0,vz)}else if(z<-sag){z=-sag;vz=Math.max(0,vz)}return[z,vz,N]};
    let a,b;[this.zf,this.vf,a]=one(this.zf,this.vf,Lf,F0,q[0],q[2]);[this.zr,this.vr,b]=one(this.zr,this.vr,Lr,R0,q[1],q[3]);const cc=Math.min(1.6,Math.hypot(1,this.alat/G));this.lF=a/cc;this.lR=b/cc;for(const[h,l]of[[this.hF,'lF'],[this.hR,'lR']])if(h&&h[0]>0){h[0]-=dt;this[l]=Math.min(this[l],1.05-.75*h[1])} // 輪子掉進坑的瞬間幾乎沒有荷重
     // 過彎多出來的荷重已經算在過彎抓地倍率裡，這裡扣掉
    this.pitch=(this.zf-this.zr)/1.3}
  /* 坑洞、落地：f 是撞擊力道 0～1 */
  kick(f,front){this.vf+=f*.95;if(!front)this.hF=[.085,f];if(!front&&this.kr.length<4)this.kr.push([1.3,f*.95,f])}
  stepCrash(dt){const c=this.crash;this.wh=lerp(this.wh,0,Math.min(1,dt*8));c.t+=dt;this.event=null;this.v=Math.max(0,this.v-9*dt);c.w*=Math.exp(-dt*1.6);this.yaw+=c.w*Math.min(1,this.v*.25)*dt; // 倒地後邊滑邊轉
    this.x+=Math.sin(c.h)*this.v*dt;this.z+=Math.cos(c.h)*this.v*dt;this.locate();const lim=4.4;
    if(Math.abs(this.d)>lim){T.shift(this,lim*Math.sign(this.d));this.v*=.93}
    this.lean=lerp(this.lean,c.side*1.42,Math.min(1,dt*7));this.pitch=0;this.zf*=Math.exp(-dt*6);this.zr*=Math.exp(-dt*6);this.vf=this.vr=0;this.thr=this.bf=this.br=this.brk=0;this.rpm=lerp(this.rpm,this.sp.idle,Math.min(1,dt*3));this.y=T.pos(this.s,this.d,0,_t).y+.06}
  locate(){const q=T.project(this.x,this.z,this.i,this._o||(this._o={}));this.s=q.s;this.d=q.d;this.i=q.i}
  fall(side){if(this.crash)return;this.crash={t:0,side:side||1,h:this.h,v:this.v,w:-(side||1)*Math.min(3.2,this.v*.16)};this.slide=0;this.scrape=1}
}
K.Phys=Phys;
/* AI 駕駛：選單示範、獎牌參考時間、測試 */
K.ai=function(p,skill=.8,lane=1.7){const sp=p.sp,dir=p.dir,v=p.v,L=5+v*.42,t=T.pos(clamp(p.s+dir*L,0,T.len),lane*dir,0,new THREE.Vector3());
  let al=p.h-Math.atan2(t.x-p.x,t.z-p.z);al=Math.atan2(Math.sin(al),Math.cos(al));const a=v*v*2*Math.sin(al)/L;
  const dv=T.allowed(p.s,dir,v,K.latMax(sp)*Math.min(.92*skill,.75)*G,sp.brake*.55)-v;
  const tl=p.opt.tcs?1:clamp(1.15-Math.abs(p.lean)*1.1,.2,1);
  const mx=Math.min(1,Math.tan((sp.lean-4)*DEG)*G/Math.max(.5,p.acmd(v)));return{steer:clamp(a/Math.max(.5,p.acmd(v)),-mx,mx),thr:dv>0?clamp(dv*.5,0,tl):0,brk:dv<-.3?clamp(-dv*.25,0,.8):0}};
})();
