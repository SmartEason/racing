/* 競賽型全罩帽（車庫的「圓弧款」）：圓潤帽殼、真的挖空的眼窗與內襯、透明鏡片、側蓋、頂部兩道導流脊、
   葉形中央進氣、下巴風口、側後排氣、下緣橡膠。外形是自己建的，彩繪也是原創，不放廠牌標誌。
   a 方位角（0 正前、90 騎士左側）、e 仰角，單位都是度；長度單位公尺 */
(function(){
const K=window.Bike,T=Track,{clamp,lerp,sstep}=T,PI=Math.PI,D=PI/180,V=(x,y,z)=>new THREE.Vector3(x,y,z);
/* 帽殼基本曲面 */
const S=(a,e)=>{const ca=Math.cos(a*D),sa=Math.sin(a*D),ce=Math.cos(e*D),se=Math.sin(e*D),dx=sa*ce,dy=se,dz=ca*ce,rx=.1265,ry=dy>0?.146:.152,rz=dz>0?.152:.170,n=2.12,r=Math.pow(Math.pow(Math.abs(dx)/rx,n)+Math.pow(Math.abs(dy)/ry,n)+Math.pow(Math.abs(dz)/rz,n),-1/n),p=V(dx*r,dy*r,dz*r),f=Math.max(0,ca),b=Math.max(0,-ca);
  const w=sstep(-10,-46,e);p.x*=1-.10*w*(.35+.65*f)-.05*w*b;p.z+=.020*w*Math.pow(f,1.5);p.z*=1-.07*sstep(-14,-44,e)*b;p.z-=.006*b*sstep(5,35,e)*sstep(75,40,e);return p};
const nor=(a,e)=>{e=Math.min(e,88);const q=1,h=q/Math.max(.05,Math.cos(e*D));return S(a+h,e).sub(S(a-h,e)).cross(S(a,e+q).sub(S(a,e-q))).normalize()};
const low=a=>-52+17*Math.pow(Math.max(0,-Math.cos(a*D)),1.1)+3*Math.pow(Math.sin(a*D),2);
/* 眼窗：左右各 A 度，四角圓弧 */
const A=71,em=-1.5,sq=a=>Math.pow(Math.max(0,1-Math.pow(Math.min(1,Math.abs(a)/A),5.5)),1/3.2),vt=a=>em+(18.5-em-3*Math.pow(Math.abs(a)/A,2))*sq(a),vb=a=>em-(20.5+1.5*Math.pow(Math.abs(a)/A,2))*sq(a)*(1-.10*Math.pow(Math.abs(a)/A,2));
/* 側蓋範圍：<1 在裡面（前緣較直的 D 形） */
const pod=(a,e)=>{const q=Math.abs(((a+540)%360)-180),x=(q-99)/(q<99?20:25),y=(e+4+(q-99)*.10)/27;return Math.pow(Math.pow(Math.abs(x),q<99?4.5:2.6)+Math.pow(Math.abs(y),2.6),1/2.6)};
/* 表面起伏（公尺） */
const H=(a,e,p,g)=>{p=p||S(a,e);const ax=Math.abs(p.x),fr=Math.cos(a*D);let h=0;
  const rb=sstep(.022,.0275,ax)*(1-sstep(.064,.073,ax)),on=fr>0?sstep(33,45,e):sstep(20,30,e);h+=rb*on*(.0050+.0060*sstep(-.03,-.13,p.z));
  const d=pod(a,e);h+=.0034*(1-sstep(.955,1.0,d));h-=.0016*Math.exp(-Math.pow((d-1.018)/.016,2));
  if(fr>.2){const q=Math.abs(a);h+=.0040*sstep(-23.5,-26.5,e)*sstep(-45,-40,e)*(1-sstep(30,37,q)); // 下巴風口外框
    if(!g){const bx=(ax-.046)/.0105,by=(e-48)/4.6;h-=.0042*(1-sstep(.75,1.05,Math.pow(Math.pow(Math.abs(bx),2.6)+Math.pow(Math.abs(by),2.6),1/2.6)))}}
  return h};
const TX=2048,TY=1024,E0=-54,E1=90;let NM;
function normalMap(){if(NM)return NM;const W=1024,Hh=512,h=new Float32Array(W*Hh),du=new Float32Array(Hh*W),dv=2*(E1-E0)/Hh;for(let j=0;j<Hh;j++){const e=E0+(j+.5)/Hh*(E1-E0);for(let i=0;i<W;i++){const a=(i+.5)/W*360-180;h[j*W+i]=H(a,e)}}
  const c=document.createElement('canvas');c.width=W;c.height=Hh;const g=c.getContext('2d'),im=g.createImageData(W,Hh),d=im.data;for(let j=0;j<Hh;j++){const e=E0+(j+.5)/Hh*(E1-E0),R=[];for(let q=0;q<=36;q++){const a=q*10-180;R.push(S(a+.5,Math.min(e,88)).distanceTo(S(a-.5,Math.min(e,88)))*2*360/W+1e-5)}const V1=.15*D*dv;for(let i=0;i<W;i++){const q=i/W*36,k=q|0,m=lerp(R[k],R[Math.min(36,k+1)],q-k),x=-(h[j*W+(i+1)%W]-h[j*W+(i+W-1)%W])/m,y=-(h[Math.min(Hh-1,j+1)*W+i]-h[Math.max(0,j-1)*W+i])/V1,l=Math.hypot(x,y,1),o=((Hh-1-j)*W+i)*4;d[o]=127.5+127.5*x/l;d[o+1]=127.5+127.5*y/l;d[o+2]=127.5+127.5/l;d[o+3]=255}}g.putImageData(im,0,0);NM=new THREE.CanvasTexture(c);NM.wrapS=THREE.RepeatWrapping;NM.anisotropy=8;return NM}
/* 彩繪：底色＋配色色帶。原創圖樣：額頭到後腦的中央飾帶、側面往後上揚的雙刃線條、136 */
const PC={};function livery(base,acc){const key=base+acc;if(PC[key])return PC[key];const c=document.createElement('canvas');c.width=TX;c.height=TY;const g=c.getContext('2d'),X=a=>(a+180)/360*TX,Y=e=>TY-(e-E0)/(E1-E0)*TY,B=new THREE.Color(base),lum=B.r*.3+B.g*.59+B.b*.11,ink=lum<.12?'#e9e9e4':'#14161a',mid=lum<.12?'#6d747b':'#a7adb3';g.fillStyle=base;g.fillRect(0,0,TX,TY);
  const poly=(q,f,s)=>{g.fillStyle=f;g.beginPath();q.forEach((p,i)=>{const x=X(s*p[0]),y=Y(p[1]);p.length>2?g.quadraticCurveTo(X(s*p[2]),Y(p[3]),x,y):i?g.lineTo(x,y):g.moveTo(x,y)});g.closePath();g.fill()};
  /* 頂部：依實際左右位置塗色，才不會在頭頂變形 */
  const im=g.getImageData(0,0,TX,Y(16)|0),d=im.data,rgb=h=>{const q=new THREE.Color(h).convertLinearToSRGB();return[q.r*255,q.g*255,q.b*255]},cA=rgb(acc),cI=rgb(ink),cM=rgb(mid),W2=TX/2,row=im.height;for(let y=0;y<row;y++){const e=E1-(y+.5)/TY*(E1-E0);for(let x=0;x<TX;x++){const a=(x+.5)/TX*360-180,p=S(a,Math.min(e,89.5)),ax=Math.abs(p.x),z=p.z;let q=null;
    const w=.0185+.004*sstep(.05,-.12,z);if(e>27||z<0){if(ax<w)q=cA;else if(ax<w+.0028)q=cI}
    if(e>24+ax*60&&ax>.0755&&ax<.0785+.012*sstep(.09,-.10,z))q=cI;else if(e>24+ax*60&&ax>.0755&&ax<.0850+.020*sstep(.09,-.10,z)&&z<.05)q=cM;if(q){const o=(y*TX+x)*4;d[o]=q[0];d[o+1]=q[1];d[o+2]=q[2]}}}g.putImageData(im,0,0);
  for(const s of[1,-1]){
    poly([[52,-37],[84,-29],[128,6,104,-20],[180,27,150,20],[180,12],[132,-9,154,6],[92,-38,114,-24]],acc,s);          // 主色刃線
    poly([[60,-40.5],[92,-39.5],[132,-11.5,116,-26],[180,9.5,154,3],[180,3],[134,-17,156,-4],[96,-43,116,-31]],ink,s);
    poly([[76,20],[112,17],[180,41,146,34],[180,35],[118,10,148,27],[80,12]],ink,s);poly([[80,10.4],[118,8.2],[180,33,148,25],[180,31],[120,4.5,148,21],[82,7]],mid,s);
    for(let i=0;i<7;i++)poly([[140+i*4.6,-19+i*1.5],[143+i*4.6,-18+i*1.5],[139+i*4.6,-27+i*1.4],[136+i*4.6,-28+i*1.4]],i%2?acc:ink,s);
    poly([[10,24],[40,20],[66,15],[62,18.6],[40,24],[14,27.5]],acc,s)}
  /* 136：額頭、兩側、後腦 */
  g.textAlign='center';g.textBaseline='middle';const tx=(t,a,e,h,f,o,st)=>{g.save();g.translate(X(a),Y(e));g.scale(1/Math.max(.2,Math.cos(e*D))*.98,1);g.transform(1,0,-.18,1,0,0);g.font=`900 ${h}px "Arial Black",Arial,sans-serif`;if(o){g.lineWidth=h*.16;g.strokeStyle=o;g.lineJoin='round';g.strokeText(t,0,0)}g.fillStyle=f;g.fillText(t,0,0);g.restore()};
  const pl=lum<.12?'#14161a':'#ffffff';tx('136',0,27.5,56,ink,pl);tx('136',101,-5,96,ink,pl);tx('136',-101,-5,96,ink,pl);tx('136',180,2,74,ink,pl);tx('136',-180,2,74,ink,pl);
  /* 黑色細節：側蓋縫、額頭進氣孔、滑蓋槽、下巴風口底 */
  const N2=220;for(const s of[1,-1]){g.strokeStyle='rgba(5,6,7,.92)';g.lineWidth=7;g.beginPath();let k=0;for(let i=0;i<=N2;i++){const t=i/N2*2*PI,cx=Math.cos(t),cy=Math.sin(t);let lo=0,hi=2;for(let q=0;q<18;q++){const m=(lo+hi)/2;pod(99+cx*24*m,-4+cy*27*m)<1.018?lo=m:hi=m}const a=99+cx*24*lo,e=-4+cy*27*lo;k++?g.lineTo(X(s*a),Y(e)):g.moveTo(X(s*a),Y(e))}g.closePath();g.stroke()}
  {const i2=g.getImageData(0,0,TX,Y(38)|0),q=i2.data;for(let y=0;y<i2.height;y++){const e=E1-(y+.5)/TY*(E1-E0);if(e<40||e>74)continue;for(let x=TX*.25|0;x<TX*.75;x++){const a=(x+.5)/TX*360-180,ax=Math.abs(S(a,e).x),bx=(ax-.046)/.0095,by=(e-48)/4.1,o=(y*TX+x)*4;if(Math.pow(Math.pow(Math.abs(bx),2.6)+Math.pow(Math.abs(by),2.6),1/2.6)<1){q[o]=8;q[o+1]=9;q[o+2]=10}}}g.putImageData(i2,0,0);
    /* 滑蓋槽：沿著離中線 5.6 公分的線畫 */for(const s of[1,-1]){const L=[];for(let e=57;e<=71;e+=1){let lo=0,hi=90;for(let q=0;q<20;q++){const m=(lo+hi)/2;S(m,e).x<.056?lo=m:hi=m}if(lo<89)L.push([X(s*lo),Y(e)])}g.strokeStyle='#08090a';g.lineWidth=11;g.lineCap='round';g.lineJoin='round';g.beginPath();L.forEach((q,i)=>i?g.lineTo(...q):g.moveTo(...q));g.stroke()}}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.RepeatWrapping;t.anisotropy=8;const L=Object.keys(PC);if(L.length>4){PC[L[0]].dispose();delete PC[L[0]]}return PC[key]=t}
/* ---------- 幾何 ---------- */
const mk=(P,N,U,I)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));if(N)g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);if(!N)g.computeVertexNormals();return g};
/* 曲面上的一塊：as 方位角列表、e0/e1 上下界；off 往外；disp 1 套用起伏；flip 內面 */
const patch=(as,e0,e1,off,ne,o={})=>{const P=[],N=[],U=[],I=[],n=as.length-1,f=(q,a)=>typeof q==='function'?q(a):q,k=o.k||(t=>t);as.forEach(a=>{const a0=f(e0,a),a1=f(e1,a);for(let j=0;j<=ne;j++){const e=lerp(a0,a1,k(j/ne)),b=S(a,e),m=nor(a,e),h=(typeof off==='function'?off(a,e):off)+(o.disp?H(a,e,b,1):0);b.addScaledVector(m,h);if(o.flip)m.negate();P.push(b.x,b.y,b.z);N.push(m.x,m.y,m.z);U.push((a+180)/360,(e-E0)/(E1-E0))}});for(let i=0;i<n;i++)for(let j=0;j<ne;j++){const a=i*(ne+1)+j,b=a+1,c=a+ne+1,d=c+1;o.flip?I.push(a,b,c,b,d,c):I.push(a,c,b,b,c,d)}return mk(P,N,U,I)};
const rng=(a,b,n)=>Array.from({length:n+1},(_,i)=>lerp(a,b,i/n)),port=n=>Array.from({length:n+1},(_,i)=>{const t=i/n*2-1;return A*Math.sign(t)*(1-Math.pow(1-Math.abs(t),1.9))});
const loop=(n,off)=>{const L=[],as=port(n);for(const a of as)L.push([a,vt(a)]);for(let i=as.length-2;i>0;i--)L.push([as[i],vb(as[i])]);return L.map(([a,e])=>S(a,e).addScaledVector(nor(a,e),off))};
const tube=(L,r,closed,seg=8)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L,closed,'catmullrom',.4),L.length*2,r,seg,closed);
/* 面上的鼓包：四角（a,e）圍成的四邊形，中間隆起 h、邊緣利落；pw 越大越平 */
const plate=(q,h,nu=14,nv=8,pw=6,base=.0006)=>{const P=[],U=[],I=[];for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){const u=i/nu,v=j/nv,a=lerp(lerp(q[0][0],q[1][0],u),lerp(q[3][0],q[2][0],u),v),e=lerp(lerp(q[0][1],q[1][1],u),lerp(q[3][1],q[2][1],u),v),m=(1-Math.pow(Math.abs(u*2-1),pw))*(1-Math.pow(Math.abs(v*2-1),pw)),hh=(typeof h==='function'?h(u,v):h),b=S(a,e);b.addScaledVector(nor(a,e),H(a,e,b)*(q.nd?0:1)+base+hh*Math.pow(m,.5)-(m<=0?.0022:0));P.push(b.x,b.y,b.z);U.push(u,v)}
  const c=S((q[0][0]+q[2][0])/2,(q[0][1]+q[2][1])/2);for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const a=i*(nv+1)+j,b=a+1,d=a+nv+1,e=d+1;I.push(a,d,b,b,d,e)}{const k=((nu>>1)*(nv+1)+(nv>>1))*3,g=(o)=>V(P[k+o],P[k+o+1],P[k+o+2]),o=g(0);if(g((nv+1)*3).sub(o).cross(g(3).sub(o)).dot(c)<0)for(let i=0;i<I.length;i+=3){const t=I[i];I[i]=I[i+1];I[i+1]=t}}return mk(P,null,U,I)};
const GC={},geo=(k,f)=>GC[k]||(GC[k]=f());
K.helmetR=function(p,M,y=0,z=0,cast=true){const g=new THREE.Group();g.position.set(0,y,z);p.add(g);const gh=!!M.helm.transparent,std=(o,f)=>{const m=World.fog(new THREE.MeshStandardMaterial({envMap:World.env,...o}),f);if(gh){m.transparent=true;m.opacity=.32;m.depthWrite=false}return m},a=(k,f,m,sh)=>{const G=geo(k,f).clone();const q=new THREE.Mesh(G,m);q.castShadow=cast&&!!sh;g.add(q);return q},LR=f=>{f(1);f(-1)};
  const hx=c=>'#'+c.getHexString(),sh=M.hR||(M.hR=(()=>{const o={envMap:World.env,envMapIntensity:1,map:livery(hx(M.helm.color),hx((M.hacc||M.jac2).color)),normalMap:normalMap(),normalScale:new THREE.Vector2(1,1),roughness:Math.max(.12,M.helm.roughness),metalness:M.helm.metalness*.6};if(gh)return std(o);return World.fog(M.helm.roughness>.45?new THREE.MeshStandardMaterial(o):new THREE.MeshPhysicalMaterial({...o,roughness:.3,clearcoat:1,clearcoatRoughness:.05}))})()),
    gl=M.hRg||(M.hRg=std({color:'#0b0c0e',roughness:.13,metalness:.25,envMapIntensity:1.2,side:THREE.DoubleSide})),rb=M.hRb||(M.hRb=std({color:'#0e0f11',roughness:.62,metalness:0})),ln=M.hRl||(M.hRl=std({color:'#23252d',roughness:.95,metalness:0,side:THREE.DoubleSide})),mt=M.hmet||(M.hmet=std({color:'#9aa0a6',roughness:.3,metalness:.85})),
    vs=M.hRv||(M.hRv=World.fog(new THREE.MeshStandardMaterial({envMap:World.env,envMapIntensity:1.5,color:'#161b22',roughness:.04,metalness:.55,transparent:true,opacity:gh?.3:.80,depthWrite:false}),{flip:'.8,1.5,2.4'}));
  /* 帽殼三塊：後側、額頭、下巴 */
  a('s',()=>patch(rng(A,360-A,104),low,89.6,0,54,{disp:1,k:t=>t}),sh,1);a('t',()=>patch(port(56),vt,89.6,0,34,{disp:1,k:t=>Math.pow(t,1.25)}),sh,1);a('c',()=>patch(port(56),low,vb,0,18,{disp:1}),sh,1);
  /* 眼窗：膠條、往內的窗框、內襯、額頭墊、頰墊、導氣片 */
  a('g1',()=>tube(loop(34,.0008),.0052,true,8),rb);a('g2',()=>{const L=loop(40,-.001),L2=loop(40,-.024),P=[],U=[],I=[];L.forEach((q,i)=>{const w=L2[i];P.push(q.x,q.y,q.z,w.x*.985,w.y*.96,w.z);U.push(0,0,0,1)});const n=L.length;for(let i=0;i<n;i++){const b=(i+1)%n;I.push(i*2,i*2+1,b*2,b*2,i*2+1,b*2+1)}return mk(P,null,U,I)},gl);
  a('l1',()=>patch(rng(58,302,40),a=>low(a)+4,86,-.021,16,{flip:1}),ln);a('l2',()=>patch(rng(-60,60,20),a=>vt(a)+1,86,-.020,10,{flip:1}),ln);a('l3',()=>patch(rng(-60,60,20),a=>low(a)+3,a=>vb(a)-1,-.017,5,{flip:1}),rb);
  a('df',()=>patch(rng(-34,34,20),a=>vb(a)-3,a=>vb(a)+5.5-4.5*Math.pow(a/34,2)+1.6*Math.cos(a*D*9),-.012,4),rb);
  LR(s=>a('ck'+s,()=>{const q=new THREE.SphereGeometry(1,16,12);q.scale(.013,.030,.038);q.rotateY(s*.35);q.translate(s*.080,-.050,.040);return q},ln));
  /* 鏡片：上下框、開啟凸耳、固定銷、兩個上緣風口 */
  const vis=a('v',()=>patch(rng(-80,80,44),a=>Math.max(vb(clamp(a,-66,66))-4,-27+3*Math.pow(a/80,2))+ (Math.abs(a)>66?(Math.abs(a)-66)*.9:0),a=>vt(clamp(a,-66,66))+3.6-(Math.abs(a)>66?(Math.abs(a)-66)*.7:0),.0062,14),vs);vis.renderOrder=3;
  a('vf',()=>patch(rng(-70,70,40),a=>vb(clamp(a,-66,66))-4.4,a=>vb(clamp(a,-66,66))-2.5,.0072,2),gl);a('vu',()=>patch(rng(-72,72,40),a=>vt(clamp(a,-66,66))+2.9,a=>vt(clamp(a,-66,66))+4.1,.0068,1),gl);
  a('tab',()=>plate(Object.assign([[14,-24.4],[27,-24.0],[26,-21.2],[15,-21.6]],{nd:1}),.0045,8,5,4,.0068),gl);
  LR(s=>{a('vv'+s,()=>plate(Object.assign([[s*20,13.0],[s*40,10.6],[s*38,14.6],[s*22,17.2]],{nd:1}),(u,v)=>.0042*(.5+.5*v),12,5,5,.0064),gl);
    a('pin'+s,()=>{const q=new THREE.SphereGeometry(.0035,10,8);const c=S(s*66,2).addScaledVector(nor(s*66,2),.0068);q.translate(c.x,c.y,c.z);return q},mt);
    a('lv'+s,()=>plate([[s*63,-33],[s*79,-30],[s*80,-22],[s*66,-25]],.0046,10,6,4),gl);a('ls'+s,()=>{const c=S(s*72,-27.6).addScaledVector(nor(s*72,-27.6),.0058),q=new THREE.CylinderGeometry(.0042,.0042,.002,14).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),nor(s*72,-27.6)));q.translate(c.x,c.y,c.z);return q},mt);
    /* 側後三角排氣 */a('ex'+s,()=>plate([[s*113,-34],[s*141,-23],[s*140,-7.5],[s*134,-9.5]],(u,v)=>.0052,14,8,7),gl);a('ex2'+s,()=>plate([[s*119,-31],[s*137,-23.5],[s*136.5,-13],[s*133,-13.6]],.0052,10,6,8,.0030),rb);
    /* 導流脊尾端的出風口 */a('rw'+s,()=>plate([[s*165,31],[s*146,29],[s*147,38],[s*163,41]],(u,v)=>.0068*(1-v*.55),10,8,8),gl)});
  /* 下巴風口：兩片鏡面蓋＋中柱 */
  a('ch',()=>plate([[-29,-37.5],[29,-37.5],[33,-28.6],[-33,-28.6]],-.0006,30,8,10,.0008),rb);LR(s=>a('cl'+s,()=>plate([[s*3,-36.4],[s*25,-35.4],[s*29,-29.9],[s*3,-30.6]],.0034,14,6,5,.0008),gl));a('cb',()=>plate([[-2,-37],[2,-37],[2.2,-29.4],[-2.2,-29.4]],.0050,4,6,4,.0010),mt);
  /* 頂部葉形進氣、後腦中央出風 */
  a('tp',()=>{const P=[],U=[],I=[],nu=22,nv=10;for(let i=0;i<=nu;i++){const u=i/nu,zz=lerp(.112,.018,u),w=.0165*Math.pow(Math.sin(Math.PI*Math.pow(u,.72)),.85)+.0004;for(let j=0;j<=nv;j++){const v=j/nv*2-1,x=v*w;let e=60;let lo=10,hi=89.9;for(let q=0;q<22;q++){const m=(lo+hi)/2,aa=Math.atan2(x,zz)/D,pp=S(aa,m),r=Math.hypot(pp.x,pp.z);r>Math.hypot(x,zz)?lo=m:hi=m}const aa=Math.atan2(x,zz)/D;const b=S(aa,lo),n=nor(aa,lo);b.addScaledVector(n,.0004+(1-Math.pow(Math.abs(v),2.6))*(.0105*Math.pow(Math.sin(Math.PI*Math.min(1,u*.9+.08)),.7)-(u>.30&&u<.72&&Math.abs(v)<.5?.0035:0))-(Math.abs(v)>.99?.002:0));P.push(b.x,b.y,b.z);U.push(u,v)}}for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const q=i*(nv+1)+j,b=q+1,c=q+nv+1,d=c+1;I.push(q,c,b,b,c,d)}return mk(P,null,U,I)},gl);
  a('rc',()=>plate([[161,46],[199,46],[196,55],[164,55]],(u,v)=>.0100*(1-v*.8),16,8,7),gl);a('rc2',()=>plate([[165,44.6],[195,44.6],[194,48.2],[166,48.2]],.0072,14,4,8,.0006),rb);
  /* 下緣橡膠、頸圍 */
  a('lo',()=>patch(rng(0,360,96),low,a=>low(a)+6.2+2.2*Math.max(0,-Math.cos(a*D)),(a,e)=>.0030-.0022*sstep(low(a)+5.0+2.2*Math.max(0,-Math.cos(a*D)),low(a)+6.2+2.2*Math.max(0,-Math.cos(a*D)),e),5),rb);a('lt',()=>tube(rng(0,354,59).map(q=>S(q,low(q)).addScaledVector(nor(q,low(q)),-.002)),.0058,true,8),rb);
  a('nk',()=>{const q=new THREE.TorusGeometry(.078,.017,12,40);q.rotateX(PI/2);q.scale(1,1.1,1.18);q.rotateX(-.16);q.translate(0,-.098,-.012);return q},ln);
  return g};
})();
