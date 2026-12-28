/* 全罩安全帽（圓弧款、空力款）與防風外套的貼圖 */
(function(){
const K=window.Bike,T=Track,{clamp,lerp,sstep}=T,PI=Math.PI,D=PI/180,V=(x,y,z)=>new THREE.Vector3(x,y,z);
/* 帽體：a 方位角（0=正前方、90=騎士左側）、e 仰角，單位都是度 */
function shell(aero){const n=2.18;return(a,e)=>{const ca=Math.cos(a*D),sa=Math.sin(a*D),ce=Math.cos(e*D),se=Math.sin(e*D),dx=sa*ce,dy=se,dz=ca*ce,ry=dy>0?.143:.150,rz=dz>0?.149:.155;
  const r=Math.pow(Math.pow(Math.abs(dx)/.1275,n)+Math.pow(Math.abs(dy)/ry,n)+Math.pow(Math.abs(dz)/rz,n),-1/n),p=V(dx*r,dy*r,dz*r),f=Math.max(0,ca),b=Math.max(0,-ca),w=sstep(-6,-36,e);
  p.z+=.022*w*Math.pow(f,1.6);p.x*=1+.035*w*f-.06*w*b;p.z*=1-.10*sstep(-18,-46,e)*b;if(aero){p.z-=.020*b*b*sstep(-2,16,e)*sstep(62,30,e);p.y+=.006*b*sstep(20,50,e);p.z+=.006*w*f}return p}}
const low=a=>-47+9*Math.max(0,-Math.cos(a*D))-3*Math.pow(Math.sin(a*D),2);
function kit(aero){const S=shell(aero),nor=(a,e)=>{e=Math.min(e,88.5);const q=1.2,u=S(a+q/Math.max(.05,Math.cos(e*D)),e).sub(S(a-q/Math.max(.05,Math.cos(e*D)),e)),v=S(a,e+q).sub(S(a,e-q));return u.cross(v).normalize()};
  const geo=(P,N,U,I)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);return g};
  const patch=(a0,a1,e0,e1,off,na,ne)=>{const P=[],N=[],U=[],I=[],f=(q,a,t)=>typeof q==='function'?q(a):Array.isArray(q)?lerp(q[0],q[1],t):q;for(let i=0;i<=na;i++)for(let j=0;j<=ne;j++){const t=i/na,a=lerp(a0,a1,t),e=lerp(f(e0,a,t),f(e1,a,t),j/ne),m=nor(a,e),p=S(a,e).addScaledVector(m,off);P.push(p.x,p.y,p.z);N.push(m.x,m.y,m.z);U.push(t,j/ne)}for(let i=0;i<na;i++)for(let j=0;j<ne;j++){const a=i*(ne+1)+j,b=a+1,c=a+ne+1,d=c+1;I.push(a,c,b,b,c,d)}return geo(P,N,U,I)};
  /* 貼在帽體上的鼓包（風口、耳座）：中心 (a,e)、半徑（度）、高度、旋轉 */
  const blob=(a,e,ra,re,h,rot=0,sq=2.4,nr=5,ns=22)=>{const c=V(Math.sin(a*D)*Math.cos(e*D),Math.sin(e*D),Math.cos(a*D)*Math.cos(e*D)),t1=V(Math.cos(a*D),0,-Math.sin(a*D)),t2=c.clone().cross(t1),P=[],N=[],U=[],I=[],R=rot*D;
    const at=(r,q)=>{const cs=Math.cos(q),sn=Math.sin(q),k=Math.pow(Math.pow(Math.abs(cs),sq)+Math.pow(Math.abs(sn),sq),-1/sq)*r,x=k*cs*ra*D,y=k*sn*re*D,X=x*Math.cos(R)-y*Math.sin(R),Y=x*Math.sin(R)+y*Math.cos(R),d=c.clone().addScaledVector(t1,Math.tan(X)).addScaledVector(t2,Math.tan(Y)).normalize(),aa=Math.atan2(d.x,d.z)/D,ee=Math.asin(clamp(d.y,-1,1))/D;return S(aa,ee).addScaledVector(nor(aa,ee),h*(1-Math.pow(r,4))-(r>.99?.002:0))};
    for(let i=0;i<=nr;i++)for(let j=0;j<=ns;j++){const p=at(i/nr,j/ns*2*PI);P.push(p.x,p.y,p.z);U.push(0,0)}for(let i=0;i<nr;i++)for(let j=0;j<ns;j++){const a=i*(ns+1)+j,b=a+1,c2=a+ns+1,d=c2+1;I.push(a,c2,b,b,c2,d)}const g=geo(P,P.slice(),U,I);g.computeVertexNormals();return g};
  return{S,nor,patch,blob}}
const KT={};
K.helmet=function(p,M,y=0,z=0,cast=true,style='round',lo=0){const aero=style==='aero',k=KT[style]||(KT[style]=kit(aero)),g=new THREE.Group();g.position.set(0,y,z);p.add(g);const a=(geo,m)=>{const q=new THREE.Mesh(geo,m);q.castShadow=cast&&m===M.helm;g.add(q);return q},A=M.hacc||M.jac2,LR=f=>{f(1);f(-1)};
  a(k.patch(0,360,low,90,0,lo?28:52,lo?14:24),M.helm);
  // 鏡片與膠條
  const vt=q=>25-7*Math.pow(q/80,2),vb=q=>-19+8*Math.pow(q/80,2),n=lo?14:30;a(k.patch(-84,84,q=>vb(q)-2.6,q=>vt(q)+2.4,.0014,n,6),M.blk);a(k.patch(-80,80,vb,vt,.0052,n,9),M.visor);if(!lo)a(k.patch(-79,79,vb,q=>vb(q)+1.1,.0066,n,1),M.blk);
  a(k.patch(0,360,low,q=>low(q)+3.6,.0022,lo?24:44,1),M.blk);
  const nk=a(new THREE.TorusGeometry(.094,.027,lo?6:10,lo?16:28),M.liner||M.blk);nk.rotation.x=PI/2;nk.scale.set(1,1.12,1);nk.position.set(0,-.112,-.004);
  if(lo)return g;
  LR(s=>{ // 鏡片耳座、側面護蓋
    a(k.blob(s*(aero?84:86),0,aero?12:14,aero?13:12,.0105,s*-8,2.6),M.helm);a(k.blob(s*(aero?84:86),0,5,5,.0128),M.blk);
    if(aero){a(k.blob(s*17,38.2,4.6,1.7,.0098,s*-8),M.blk);a(k.blob(s*17.5,46,5.2,8.2,.0108,s*-12),M.helm);a(k.blob(180-s*19,40,3.6,2,.0095),M.blk);a(k.blob(180-s*19,52,4.2,13,.011,s*6),M.helm)}
    else{a(k.blob(s*25,34.6,6.6,1.5,.0088,s*-9),M.blk);a(k.blob(s*25,39.2,7.8,4.6,.0098,s*-9),M.helm);a(k.blob(s*27,57.5,3.4,1.5,.0095,s*-6),M.blk);a(k.blob(s*28,66,4.8,8.6,.0105,s*-16),M.helm);a(k.blob(180-s*27,21,3.8,1.6,.0092,s*8),M.blk);a(k.blob(180-s*26,33,5,12.5,.0112,s*10),M.helm)}
    a(k.blob(s*30,-36,3.4,1.2,.003,s*10),M.blk);a(k.blob(s*116,-34,13,3.4,.004,s*-6),M.blk)});
  a(k.blob(0,-32.2,10.5,1.5,.0082,0,3),M.blk);a(k.blob(0,-28.4,12,3.4,.0088,0,2.8),M.helm);a(k.blob(0,-22.4,3.2,.9,.007),M.blk);
  if(aero){a(k.blob(180,30,38,6.5,.021,0,3),M.helm);a(k.blob(180,24.5,30,3,.017,0,3),M.blk);a(k.blob(0,58,4.5,9,.0085),M.blk);a(k.blob(0,60,3.4,8.4,.0112),M.helm)}else a(k.blob(180,3,15,4.4,.0075,0,3),M.blk);
  // 彩繪：側面斜線
  if(A){const G=(...q)=>LR(s=>{const[a0,a1,e0,e1]=q;a(s>0?k.patch(a0,a1,e0,e1,.0011,18,4):k.patch(-a1,-a0,[e0[1],e0[0]],[e1[1],e1[0]],.0011,18,4),A)});
    if(aero){G(100,166,[-6,16],[4,25]);G(100,158,[-13,2],[-10,7]);G(58,100,[-36,-20],[-27,-14])}else{G(102,180,[-14,-4],[-4,6]);G(102,180,[-1,9],[1.5,11.5])}}
  const bd=M.badge||(M.badge=World.fog(new THREE.MeshStandardMaterial({map:Tex.badge(),transparent:true,roughness:.35,metalness:.1,polygonOffset:true,polygonOffsetFactor:-2})));a(k.patch(-10,10,27.6,aero?35:35.5,.0016,8,3),bd);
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
