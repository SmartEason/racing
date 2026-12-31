/* 全罩安全帽（圓弧款、空力款）與防風外套的貼圖 */
(function(){
const K=window.Bike,T=Track,{clamp,lerp,sstep}=T,PI=Math.PI,D=PI/180,V=(x,y,z)=>new THREE.Vector3(x,y,z);
/* 帽體：a 方位角（0=正前方、90=騎士左側）、e 仰角，單位都是度 */
function shell(aero){const n=2.18;return(a,e)=>{const ca=Math.cos(a*D),sa=Math.sin(a*D),ce=Math.cos(e*D),se=Math.sin(e*D),dx=sa*ce,dy=se,dz=ca*ce,ry=dy>0?.143:.150,rz=dz>0?.149:.155;
  const r=Math.pow(Math.pow(Math.abs(dx)/.1275,n)+Math.pow(Math.abs(dy)/ry,n)+Math.pow(Math.abs(dz)/rz,n),-1/n),p=V(dx*r,dy*r,dz*r),f=Math.max(0,ca),b=Math.max(0,-ca),w=sstep(-6,-36,e);
  p.z+=.022*w*Math.pow(f,1.6);p.x*=1+.035*w*f-.06*w*b;p.z*=1-.10*sstep(-18,-46,e)*b;{ // 帽殼的折線：眉骨、太陽穴往後的稜線、下巴的收邊，光影才有層次
    const q=Math.abs(((a+540)%360)-180),rg=(d,w1,w2)=>Math.exp(-Math.pow(d/(d>0?w1:w2),2)),m=1+(aero?.030:.020)*sstep(52,84,q)*sstep(182,120,q)*rg(e-(aero?5+(q-60)*.17:9+(q-60)*.09),3.2,17)+.016*sstep(78,40,q)*rg(e-29.5,9,2.6)+(aero?.030:.020)*sstep(70,20,q)*rg(e+29,3.4,12);p.multiplyScalar(m)}
  if(aero){p.z-=.020*b*b*sstep(-2,16,e)*sstep(62,30,e);p.y+=.006*b*sstep(20,50,e);p.z+=.006*w*f}return p}}
const low=a=>-50+9*Math.max(0,-Math.cos(a*D))-3*Math.pow(Math.sin(a*D),2);
function kit(aero){const S=shell(aero),nor=(a,e)=>{e=Math.min(e,88.5);const q=1.2,u=S(a+q/Math.max(.05,Math.cos(e*D)),e).sub(S(a-q/Math.max(.05,Math.cos(e*D)),e)),v=S(a,e+q).sub(S(a,e-q));return u.cross(v).normalize()};
  const geo=(P,N,U,I)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);return g};
  const patch=(a0,a1,e0,e1,off,na,ne)=>{const P=[],N=[],U=[],I=[],f=(q,a,t)=>typeof q==='function'?q(a):Array.isArray(q)?lerp(q[0],q[1],t):q;for(let i=0;i<=na;i++)for(let j=0;j<=ne;j++){const t=i/na,a=lerp(a0,a1,t),e=lerp(f(e0,a,t),f(e1,a,t),j/ne),m=nor(a,e),p=S(a,e).addScaledVector(m,off);P.push(p.x,p.y,p.z);N.push(m.x,m.y,m.z);U.push(t,j/ne)}for(let i=0;i<na;i++)for(let j=0;j<ne;j++){const a=i*(ne+1)+j,b=a+1,c=a+ne+1,d=c+1;I.push(a,c,b,b,c,d)}return geo(P,N,U,I)};
  /* 貼在帽體上的鼓包（風口、耳座）：中心 (a,e)、半徑（度）、高度、旋轉 */
  const blob=(a,e,ra,re,h,rot=0,sq=2.4,nr=5,ns=22)=>{const c=V(Math.sin(a*D)*Math.cos(e*D),Math.sin(e*D),Math.cos(a*D)*Math.cos(e*D)),t1=V(Math.cos(a*D),0,-Math.sin(a*D)),t2=c.clone().cross(t1),P=[],N=[],U=[],I=[],R=rot*D;
    const at=(r,q)=>{const cs=Math.cos(q),sn=Math.sin(q),k=Math.pow(Math.pow(Math.abs(cs),sq)+Math.pow(Math.abs(sn),sq),-1/sq)*r,x=k*cs*ra*D,y=k*sn*re*D,X=x*Math.cos(R)-y*Math.sin(R),Y=x*Math.sin(R)+y*Math.cos(R),d=c.clone().addScaledVector(t1,Math.tan(X)).addScaledVector(t2,Math.tan(Y)).normalize(),aa=Math.atan2(d.x,d.z)/D,ee=Math.asin(clamp(d.y,-1,1))/D;return S(aa,ee).addScaledVector(nor(aa,ee),h*(1-Math.pow(r,4))-(r>.99?.002:0))};
    for(let i=0;i<=nr;i++)for(let j=0;j<=ns;j++){const p=at(i/nr,j/ns*2*PI);P.push(p.x,p.y,p.z);U.push(0,0)}for(let i=0;i<nr;i++)for(let j=0;j<ns;j++){const a=i*(ns+1)+j,b=a+1,c2=a+ns+1,d=c2+1;I.push(a,c2,b,b,c2,d)}const g=geo(P,P.slice(),U,I);g.computeVertexNormals();return g};
  /* 進氣口／排氣口：前緣是一道開口，往後收平。mouth 是開口裡的黑色 */
  const scoop=(a,e,ra,re,h,rot=0,tp=.62,nu=16,nv=10)=>{const c=V(Math.sin(a*D)*Math.cos(e*D),Math.sin(e*D),Math.cos(a*D)*Math.cos(e*D)),t1=V(Math.cos(a*D),0,-Math.sin(a*D)),t2=c.clone().cross(t1),R=rot*D,loc=(x,y,k)=>{x*=D;y*=D;const X=x*Math.cos(R)-y*Math.sin(R),Y=x*Math.sin(R)+y*Math.cos(R),d=c.clone().addScaledVector(t1,Math.tan(X)).addScaledVector(t2,Math.tan(Y)).normalize(),aa=Math.atan2(d.x,d.z)/D,ee=Math.asin(clamp(d.y,-1,1))/D;return S(aa,ee).addScaledVector(nor(aa,ee),k)};
    const grid=(f,n,m)=>{const P=[],U=[],I=[];for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){const q=f(i/n*2-1,j/m);P.push(q.x,q.y,q.z);U.push(0,0)}for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=i*(m+1)+j,b=a+1,c2=a+m+1,d=c2+1;I.push(a,c2,b,b,c2,d)}const A=V(P[0],P[1],P[2]),k=(m+1)*3,M=(n>>1)*k,p0=V(P[M],P[M+1],P[M+2]),p1=V(P[M+k],P[M+k+1],P[M+k+2]),p2=V(P[M+3],P[M+4],P[M+5]);if(p1.clone().sub(p0).cross(p2.clone().sub(p0)).dot(m===1?t2.clone().multiplyScalar(-1).applyAxisAngle(c,R):p0)<0)for(let i=0;i<I.length;i+=3){const t=I[i];I[i]=I[i+1];I[i+1]=t}const g=geo(P,P.slice(),U,I);g.computeVertexNormals();return g};
    const hh=(u,v)=>h*(1-Math.pow(Math.abs(u),5))*Math.pow(1-v,.8)*(1+.25*v)-(v>.99||Math.abs(u)>.99?.0015:0),wd=v=>ra*lerp(1,tp,v);
    return{top:grid((u,v)=>loc(u*wd(v),lerp(-re,re,v),hh(u,v)),nu,nv),lip:grid((u,v)=>loc(u*ra*lerp(1,.93,v),-re+v*re*.10,v?hh(u,0)*.80-.0002:hh(u,0)),nu,1),mouth:grid((u,v)=>loc(u*ra*.94,-re*.90,lerp(-.001,h*.86*(1-Math.pow(Math.abs(u),5)),v)),nu,1)}};
  return{S,nor,patch,blob,scoop}}
/* 帽側拉花：u 由前到後（26°→180°）、v 由下到上（-42°→64°） */
const GR={};function graphic(key,aero,col,dark){if(GR[key])return GR[key];const W=1024,H=704,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),X=a=>(a-26)/154*W,Y=e=>H-(e+42)/106*H,poly=(q,f)=>{g.fillStyle=f;g.beginPath();q.forEach((p,i)=>{const x=X(p[0]),y=Y(p[1]);if(p[2]!==undefined)g.quadraticCurveTo(X(p[2]),Y(p[3]),x,y);else i?g.lineTo(x,y):g.moveTo(x,y)});g.closePath();g.fill()},ink=dark?'#e9e9e4':'#17191d',mid=dark?'#7c838a':'#9ba2a8';
  if(aero){poly([[52,-34],[104,-8],[180,30],[180,14],[112,-20],[66,-38]],col);poly([[70,-38.5],[116,-22],[180,11],[180,6],[120,-26],[80,-40]],ink);poly([[98,8],[180,48],[180,34],[104,-3]],ink);poly([[101,14],[180,54],[180,50.5],[100,10.5]],col);for(let i=0;i<9;i++)poly([[128+i*5.2,-22+i*2.6],[131+i*5.2,-20.6+i*2.6],[127+i*5.2,-31+i*2.6],[124+i*5.2,-32.4+i*2.6]],i%3?mid:col);poly([[30,31],[96,45],[150,61],[92,51],[30,35.5]],col);poly([[30,37.5],[88,53.5],[120,63],[80,55.5],[30,40]],mid)}
  else{poly([[100,-12],[180,4,140,-14],[180,-9],[100,-23,138,-26]],col);poly([[100,-25],[180,-11.5,138,-28],[180,-15],[104,-29.5,138,-32]],ink);poly([[98,17],[180,29,136,14],[180,24.5],[98,13,136,9]],ink);poly([[98,11],[180,22.5,136,7],[180,8],[98,-8,140,-6]],mid);poly([[106,7],[180,18,138,4],[180,12],[106,-3,140,-1]],ink);poly([[30,30.5],[92,36,60,36],[150,52,122,42],[90,41,122,47],[30,35,60,41]],col)}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;const K_=Object.keys(GR);if(K_.length>7){GR[K_[0]].dispose();delete GR[K_[0]]}return GR[key]=t}
const KT={};
K.helmet=function(p,M,y=0,z=0,cast=true,style='round',lo=0){if(style==='round'&&!lo&&World.photo&&K.helmetR)return K.helmetR(p,M,y,z,cast);if(style==='aero'&&!lo&&World.photo&&K.helmetC)return K.helmetC(p,M,y,z,cast);const aero=style==='aero',k=KT[style]||(KT[style]=kit(aero)),g=new THREE.Group();g.position.set(0,y,z);p.add(g);const a=(geo,m)=>{const q=new THREE.Mesh(geo,m);q.castShadow=cast&&m===M.helm;g.add(q);return q},A=M.hacc||M.jac2,LR=f=>{f(1);f(-1)};
  a(k.patch(0,360,low,90,0,lo?28:96,lo?14:46),M.helm);
  // 鏡片與膠條
  const vt=q=>25-7*Math.pow(q/80,2),vb=q=>-19+8*Math.pow(q/80,2),n=lo?14:30;a(k.patch(-84,84,q=>vb(q)-2.6,q=>vt(q)+2.4,.0014,n,6),M.blk);a(k.patch(-80,80,vb,vt,.0052,n,9),M.visor);if(!lo)a(k.patch(-79,79,vb,q=>vb(q)+1.1,.0066,n,1),M.blk);
  a(k.patch(0,360,low,q=>low(q)+(lo?3.6:2.4),.0024,lo?24:64,1),M.blk);
  const nk=a(new THREE.TorusGeometry(.088,.024,lo?6:12,lo?16:36),M.liner||M.blk);nk.rotation.x=PI/2;nk.scale.set(1,1.14,1);nk.position.set(0,-.108,-.004);
  if(lo)return g;
  const sc=(p)=>{a(p.top,M.helm);a(p.lip,M.blk);a(p.mouth,M.blk)},met=M.hmet||(M.hmet=World.fog(new THREE.MeshStandardMaterial({color:'#9aa0a6',roughness:.3,metalness:.85,envMap:World.env})));
  /* 鏡片：上緣膠條、下緣卡榫、開啟用的小耳朵、防霧片固定柱 */
  a(k.patch(-79,79,q=>vt(q)-.9,vt,.0070,n,1),M.blk);a(k.blob(aero?14:26,vb(20)+1.4,3.6,1.25,.0068,0,4),M.blk);a(k.blob(aero?14:26,vb(20)+.3,2.6,.7,.0095,0,3),M.blk);LR(s=>a(k.blob(s*66,3,1.0,1.0,.0072),met));
  LR(s=>{ // 鏡片轉軸：多邊形護蓋、螺絲
    a(k.blob(s*86,1,aero?11.5:12.5,aero?10.5:11.5,.0088,s*-14,aero?3.6:4.2,6,32),M.helm);a(k.blob(s*86.5,1,aero?7.6:8.2,aero?6.6:7.4,.0104,s*-14,4,5,28),M.blk);a(k.blob(s*86.5,1,3.0,3.0,.0126,0,2,3,18),met);a(k.blob(s*86.5,1,1.3,1.3,.0132,0,6,2,6),M.blk);
    if(aero){sc(k.scoop(s*18,42.5,5.4,7.2,.0098,s*-10));sc(k.scoop(180-s*22,47,5.2,9.5,.0105,s*8));a(k.blob(s*112,-20,9,2.1,.0052,s*-14,3),M.blk)}
    else{sc(k.scoop(s*25,41,7.0,6.2,.0088,s*-12));sc(k.scoop(180-s*27,36,5.8,11,.0112,s*10));a(k.blob(180-s*27,20,3.4,1.3,.0070,s*8,3),M.blk)}
    a(k.blob(s*33,-35,3.8,1.3,.0040,s*12,3),M.blk);a(k.blob(s*122,-37,11,2.6,.0036,s*-6,3),M.blk)});
  /* 下巴：中央進氣、推鈕、導流片 */
  a(k.blob(0,-29.6,13.5,4.0,.0058,0,3.4,6,34),M.helm);a(k.blob(0,-30.4,11.0,1.9,.0084,0,4,5,30),M.blk);for(const y of[-1,1])a(k.blob(0,-30.4+y*.62,9.6,.26,.0098,0,4,3,20),met);a(k.blob(0,-26.6,3.4,.85,.0086,0,4),M.blk);a(k.patch(-46,46,q=>low(q)-2.2,q=>low(q)+.4,-.004,20,2),M.blk);
  if(aero){sc(k.scoop(0,61,6.4,10.5,.0125,0,.7)); // 頂部大進氣、後擾流翼
    a(k.blob(180,31,41,5.6,.024,0,3.4,8,44),M.helm);a(k.blob(180,25.8,34,2.5,.0205,0,4,5,36),M.blk);LR(s=>a(k.blob(180-s*33,27.5,3.0,6.0,.021,s*24,3),M.helm));a(k.blob(180,2,13,4,.0060,0,3.4),M.blk);for(const x of[-6,0,6])a(k.blob(180+x,2,1.2,3.0,.0085,0,3),M.helm)}
  else{sc(k.scoop(0,64,7.4,7.4,.0090,0,.75));a(k.blob(180,4,17,4.6,.0068,0,3.4),M.blk);for(const x of[-9,-3,3,9])a(k.blob(180+x,4,1.1,3.4,.0088,0,3),M.helm);a(k.blob(180,15.5,21,2.0,.0080,0,3.4,6,34),M.helm)}
  /* 扣帶 */
  if(M.liner){const w=new THREE.TorusGeometry(.079,.0075,5,20,PI);LR(()=>0);const q=a(w,M.blk);q.rotation.set(PI,0,0);q.position.set(0,-.112,.018);q.scale.set(1,.42,1.9)}
  // 彩繪：側面拉花（貼圖，左右共用）與後腦號碼
  if(A){const cA='#'+A.color.getHexString(),cH=M.helm.color,dkh=cH.r+cH.g+cH.b<.9,gk=style+cA+(dkh?1:0),mt=M.hgr||(M.hgr=World.fog(new THREE.MeshStandardMaterial({map:graphic(gk,aero,cA,dkh),transparent:true,envMap:World.env,roughness:.2,metalness:.08,envMapIntensity:1,polygonOffset:true,polygonOffsetFactor:-1,...(M.helm.transparent?{opacity:.32,depthWrite:false}:{})})));
    const side=k.patch(26,180,-42,64,.0011,44,26);a(side,mt);const L=side.clone(),P=L.attributes.position,Q=L.attributes.normal;for(let i=0;i<P.count;i++){P.setX(i,-P.getX(i));Q.setX(i,-Q.getX(i))}const ix=[...side.index.array];for(let i=0;i<ix.length;i+=3){const t=ix[i];ix[i]=ix[i+1];ix[i+1]=t}L.setIndex(ix);a(L,mt)}
  const bd=M.badge||(M.badge=World.fog(new THREE.MeshStandardMaterial({map:Tex.badge(),transparent:true,roughness:.35,metalness:.1,polygonOffset:true,polygonOffsetFactor:-2})));a(k.patch(-10,10,30.2,aero?36.5:37.5,.0018,8,3),bd);
  return g};
/* 防風外套：把運動外套的紅色換成指定顏色，保留皺褶，背後和胸前印字 */
const JT={};
K.jacketTex=function(col,ink,text){const src=World.tx&&World.tx.rider10;if(!src)return null;const key=col+ink+'|'+text;if(JT[key])return JT[key];const im=src.image,W=im.width,H=im.height,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);
  const d=g.getImageData(0,0,W,H),p=d.data,C=new THREE.Color(col).convertLinearToSRGB(),B=[C.r*255,C.g*255,C.b*255];for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,R=p[i],G_=p[i+1],b=p[i+2];if(y>H*.838&&(x<W*.255||x>W*.74)){const l=(R*.3+G_*.59+b*.11)/165,k=20*Math.pow(l,1.6)+6;p[i]=k;p[i+1]=k;p[i+2]=k*1.06;continue} // 手：戴黑手套
    if(R>28&&R>G_*1.7&&R>b*1.6){const l=clamp(R/122,.2,1.6),k=Math.pow(l,1.35),s=Math.max(0,l-1.02)*34;for(let q=0;q<3;q++)p[i+q]=clamp(B[q]*k+s,0,255)}}g.putImageData(d,0,0);
  const o=document.createElement('canvas');o.width=o.height=2048;const h=o.getContext('2d');h.imageSmoothingQuality='high';h.drawImage(c,0,0,2048,2048);
  const F='"Noto Sans TC","Microsoft JhengHei",sans-serif',fit=(t,max,size,w)=>{let f=size;do h.font=`${w} ${f}px ${F}`;while(h.measureText(t).width>max&&(f-=4)>24);return f};
  if(text){h.textAlign='center';h.textBaseline='middle';h.fillStyle=ink;h.save();h.translate(1024,610);h.rotate(PI);const f=fit(text,440,170,900);h.fillText(text,0,0);h.globalAlpha=.85;h.fillRect(-150,f*.62,300,7);h.globalAlpha=1;h.font=`700 38px ${F}`;h.fillText('ROUTE 136',0,f*.62+42);h.restore();
    h.save();h.translate(1175,1235);fit(text,210,56,800);h.fillText(text,0,0);h.restore()}
  const t=new THREE.CanvasTexture(o);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.flipY=src.flipY;t.anisotropy=8;const L=Object.keys(JT);if(L.length>5){JT[L[0]].dispose();delete JT[L[0]]}return JT[key]=t};
})();
