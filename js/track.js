/* 賽道核心：解碼路線/高程、曲率、最近點查詢、彎道分析 */
(function(){
const T=window.Track={};
const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
const sstep=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
T.clamp=clamp;T.lerp=lerp;T.sstep=sstep;
T.hash=(a,b=0)=>{let h=Math.imul((a|0)^0x9e3779b9,0x85ebca6b)^Math.imul((b|0)+0x7f4a7c15,0xc2b2ae35);h^=h>>>15;h=Math.imul(h,0x2c1b3c6d);h^=h>>>12;h=Math.imul(h,0x297a2d39);h^=h>>>15;return(h>>>0)/4294967296};
T.rng=seed=>{let a=(seed*7919+13)|0;return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
T.noise=(x,z)=>{const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j,a=u*u*(3-2*u),b=v*v*(3-2*v),h=T.hash;
  return lerp(lerp(h(i,j),h(i+1,j),a),lerp(h(i,j+1),h(i+1,j+1),a),b)};
async function inflate(b64){
  const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
  const st=new Blob([bin]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Int16Array(await new Response(st).arrayBuffer());
}
T.load=async function(){
  const D=window.DATA136,n=T.n=D.n,st=T.step=D.step;
  const r=await inflate(D.road.z),ch=[];
  for(let c=0;c<3;c++){const a=new Float64Array(n);let q=D.road.b[c];for(let i=0;i<n;i++){q+=r[c*n+i];a[i]=q/100}ch.push(a)}
  const X=T.x=ch[0],Z=T.z=ch[1],Y=T.y=ch[2];
  T.len=(n-1)*st;
  const g=D.dem,q=await inflate(g.d.z),E=T.dem=new Float32Array(g.nx*g.nz);
  for(let j=0;j<g.nz;j++){let a=0;for(let i=0;i<g.nx;i++){a+=q[j*g.nx+i];E[j*g.nx+i]=a*g.scale}}
  T.g=g;T.bridges=D.bridges;T.landmarks=D.landmarks;T.sections=D.sections;
  // 航向 / 曲率 (左彎為正) / 超高
  const H=T.h=new Float64Array(n),K=T.k=new Float32Array(n),B=T.bank=new Float32Array(n);
  for(let i=0;i<n;i++){const a=Math.max(0,i-1),b=Math.min(n-1,i+1);H[i]=Math.atan2(X[b]-X[a],Z[b]-Z[a]);
    if(i){while(H[i]-H[i-1]>Math.PI)H[i]-=2*Math.PI;while(H[i]-H[i-1]<-Math.PI)H[i]+=2*Math.PI}}
  const k0=new Float32Array(n);
  for(let i=1;i<n-1;i++)k0[i]=(H[i+1]-H[i-1])/(2*st);
  for(let i=0;i<n;i++){let s=0,w=0;for(let j=-2;j<=2;j++){const m=i+j;if(m<0||m>=n)continue;const u=3-Math.abs(j);s+=k0[m]*u;w+=u}K[i]=s/w}
  for(let i=0;i<n;i++){let s=0,w=0;for(let j=-4;j<=4;j++){const m=clamp(i+j,0,n-1);s+=K[m];w++}B[i]=clamp(s/w*1.6,-.065,.065)}
  // 橋樑旗標與地形下切
  T.br=new Int16Array(n).fill(-1);T.ty=new Float32Array(n);
  for(let i=0;i<n;i++)T.ty[i]=Y[i];
  D.bridges.forEach((b,bi)=>{const a=Math.ceil(b[1]/st),e=Math.floor(b[2]/st);
    for(let i=a;i<=e;i++){T.br[i]=bi;const edge=Math.min(i-a,e-i)*st;T.ty[i]=Y[i]-sstep(3,14,edge)*Math.min(7,(b[2]-b[1])*.16)}});
  // 空間雜湊
  T.cell=40;T.hashMap=new Map();
  for(let i=0;i<n;i++){const k=Math.floor(X[i]/40)+','+Math.floor(Z[i]/40);let a=T.hashMap.get(k);if(!a)T.hashMap.set(k,a=[]);a.push(i)}
  buildSides();buildCorners();
};
T.near=(x0,z0,x1,z1)=>{const o=[];for(let a=Math.floor(x0/40);a<=Math.floor(x1/40);a++)for(let b=Math.floor(z0/40);b<=Math.floor(z1/40);b++){const l=T.hashMap.get(a+','+b);if(l)for(const i of l)o.push(i)}return o};
const cub=(a,b,c,d,t)=>b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
T.demAt=(x,z)=>{const g=T.g,E=T.dem;let u=clamp((x-g.x0)/g.cell,1,g.nx-3.01),v=clamp((z-g.z0)/g.cell,1,g.nz-3.01);const i=u|0,j=v|0;u-=i;v-=j;
  const r=m=>{const o=(j+m)*g.nx+i;return cub(E[o-1],E[o],E[o+1],E[o+2],u)};return cub(r(-1),r(0),r(1),r(2),v)};
T.rd=0; // 最近一次 ground() 的道路距離
T.ground=(x,z,c)=>{ // 地表高度，c=候選道路點
  if(!c)c=T.near(x-40,z-40,x+40,z+40);
  let m=1e9,W=0,S=0;const X=T.x,Z=T.z,ty=T.ty;
  for(let q=0;q<c.length;q++){const i=c[q],dx=X[i]-x,dz=Z[i]-z,d=dx*dx+dz*dz;if(d<m)m=d;if(d<1700){let w=1/(d+1);w=w*w*w;W+=w;S+=w*ty[i]}}
  const d=T.rd=Math.sqrt(m);
  const t=sstep(7.5,30,d);
  let e=t>0?T.demAt(x,z)+(T.noise(x*.09,z*.09)-.5)*2.4+(T.noise(x*.025,z*.025)-.5)*5:0;
  return W>0&&t<1?lerp(S/W-.8,e,t):e};
T.at=(s,o)=>{o=o||{};const n=T.n;let f=clamp(s/T.step,0,n-1.001),i=f|0;f-=i;const j=i+1;
  const a=i?i-1:0,b=j<n-1?j+1:j;o.i=i;o.x=cub(T.x[a],T.x[i],T.x[j],T.x[b],f);o.z=cub(T.z[a],T.z[i],T.z[j],T.z[b],f);o.y=cub(T.y[a],T.y[i],T.y[j],T.y[b],f);o.h=lerp(T.h[i],T.h[j],f);o.k=lerp(T.k[i],T.k[j],f);o.bank=lerp(T.bank[i],T.bank[j],f);o.g=(T.y[j]-T.y[i])/T.step;return o};
T.pos=(s,d,yo,v)=>{const p=T.at(s,T._p||(T._p={}));const c=Math.cos(p.h),q=Math.sin(p.h);return v.set(p.x-c*d,p.y+p.bank*clamp(d,-4.7,4.7)+(yo||0),p.z+q*d)};
// 由世界座標求 (s,d)，hint 為上次索引
T.project=(x,z,hint,o)=>{const X=T.x,Z=T.z,n=T.n;let a=0,b=n-1;if(hint>=0){a=Math.max(0,hint-14);b=Math.min(n-1,hint+14)}
  let m=1e18,bi=a;for(let i=a;i<=b;i++){const dx=X[i]-x,dz=Z[i]-z,d=dx*dx+dz*dz;if(d<m){m=d;bi=i}}
  let best=1e18;for(let i=Math.max(0,bi-1);i<=Math.min(n-2,bi);i++){const ex=X[i+1]-X[i],ez=Z[i+1]-Z[i],L=ex*ex+ez*ez,t=clamp(((x-X[i])*ex+(z-Z[i])*ez)/L,0,1);
    const px=x-X[i]-ex*t,pz=z-Z[i]-ez*t,d=px*px+pz*pz;if(d<best){best=d;o.i=bi;o.s=(i+t)*T.step;o.d=(-ez*px+ex*pz)/Math.sqrt(L)}}
  // 折線只是近似：在彎裡再修兩次，讓 (s,d) 剛好是 T.pos 的反函數，過折點時才不會左右跳
  if(Math.abs(T.k[bi])>1/90&&Math.abs(o.d)<9){const q=T._j||(T._j={});for(let e=0;e<2;e++){T.at(o.s,q);const c=Math.cos(q.h),w=Math.sin(q.h),rx=x-q.x,rz=z-q.z;o.d=-rx*c+rz*w;o.s=clamp(o.s+clamp((rx*w+rz*c)/Math.max(.3,1+q.k*o.d),-2,2),0,T.len)}o.i=clamp(Math.round(o.s/T.step),0,n-1)}
  return o};
/* 路側：0 開放 1 擋土牆 2 護欄 3 橋欄 */
function buildSides(){
  const n=T.n;T.side=[new Uint8Array(n),new Uint8Array(n)];T.wallH=[new Float32Array(n),new Float32Array(n)];
  for(let q=0;q<2;q++){const sg=q?1:-1,A=T.side[q],W=T.wallH[q],raw=new Float32Array(n);
    for(let i=0;i<n;i++){const c=Math.cos(T.h[i]),s=Math.sin(T.h[i]);let e=0;for(const d of[11,17])e+=T.demAt(T.x[i]-c*d*sg,T.z[i]+s*d*sg)-T.y[i];raw[i]=e/2}
    for(let i=0;i<n;i++){let e=0,w=0;for(let j=-4;j<=4;j++){const m=i+j;if(m>=0&&m<n){e+=raw[m];w++}}e/=w;A[i]=e>2.4?1:e<-1.6?2:0;W[i]=clamp(e*.42,1.1,3.6)}
    // 急彎外側一定有護欄
    for(let i=0;i<n;i++)if(A[i]===0&&T.k[i]*sg>1/45)A[i]=2;
    // 去除過短區段
    for(let pass=0;pass<2;pass++)for(let i=0;i<n;){let j=i;while(j<n&&A[j]===A[i])j++;if(j-i<6&&i>0)A.fill(A[i-1],i,j);i=j}
    for(let i=0;i<n;i++){if(T.br[i]>=0){A[i]=3;continue}
      // 與其他路段太近則不設置
      const c=Math.cos(T.h[i]),s=Math.sin(T.h[i]),x=T.x[i]-c*5.2*sg,z=T.z[i]+s*5.2*sg;
      for(const m of T.near(x-9,z-9,x+9,z+9))if(Math.abs(m-i)>9&&Math.hypot(T.x[m]-x,T.z[m]-z)<6.5){A[i]=0;break}}
    // 牆高兩端漸收
    for(let i=0;i<n;){let j=i;while(j<n&&A[j]===A[i])j++;if(A[i]===1)for(let m=i;m<j;m++)W[m]*=.45+.55*clamp(Math.min(m-i,j-1-m)/6,0,1);i=j}
  }
}
function buildCorners(){
  const C=T.corners=[],n=T.n,st=T.step,K=T.k,th=1/75;
  for(let i=0;i<n;){if(Math.abs(K[i])<th){i++;continue}const sg=Math.sign(K[i]);let j=i,ang=0,mk=0,mi=i,gap=0,end=i;
    while(j<n&&gap<4){if(K[j]*sg>=th){ang+=Math.abs(K[j])*st;if(Math.abs(K[j])>mk){mk=Math.abs(K[j]);mi=j}end=j;gap=0}else{if(K[j]*sg<-th/2)break;gap++}j++}
    ang*=180/Math.PI;if(ang>18)C.push({s0:i*st,s1:end*st,apex:mi*st,R:1/mk,ang,left:sg>0});i=Math.max(end+1,i+1)}
}
/* 把 o 往旁邊移到離路中心 d 的位置，只動左右、不動前後。
   不能用 T.pos(o.s,d) 重設：彎道外側一整片都投影到同一個 s，會被一直放回原點，變成看不見的牆 */
T.shift=(o,d)=>{const h=T.at(o.s,T._h||(T._h={})).h,e=d-o.d;o.x-=Math.cos(h)*e;o.z+=Math.sin(h)*e;o.d=d};
/* 路側資料的索引：模型從 i*3 公尺畫到 (i+1)*3 公尺，碰撞也用同一格，看得到的牆和擋得住的牆才會對齊 */
T.sideI=s=>clamp(Math.floor(s/3+1e-6),0,T.n-1);
/* 沒有牆也沒有護欄的路段（side 0）：lim＝車子中心最多能離路中心多遠；ek：0 草地（軟，只會慢下來）、1 路緣矮坎、2 房屋正面 */
T.edgeI=s=>clamp(Math.round(s),0,T.lim[0].length-1);
/* 立在可騎範圍內的桿子（標誌、電線桿、拱門柱），每 6 公尺一格 */
T.posts=new Map();T.addPost=(s,d,r,name)=>{const v=T.pos(s,d,0,new THREE.Vector3()),q={s,d,r,name,x:v.x,y:v.y,z:v.z},k=Math.floor(s/6);let a=T.posts.get(k);if(!a)T.posts.set(k,a=[]);a.push(q);return q};
T.dropPost=q=>{const a=T.posts.get(Math.floor(q.s/6)),i=a?a.indexOf(q):-1;if(i>=0)a.splice(i,1)};
/* 依曲率求某抓地力下的安全速度 */
T.vmax=(s,a)=>Math.sqrt(a/Math.max(Math.abs(T.at(s,T._q||(T._q={})).k),1e-4));
T.allowed=(s,dir,v,a,b)=>{let m=99;const L=v*v/(2*b)+12;for(let d=0;d<L;d+=3){const q=s+dir*d;if(q<0||q>T.len)break;const u=T.vmax(q,a);const w=Math.sqrt(u*u+2*b*Math.max(0,d-2));if(w<m)m=w}return m};
})();
