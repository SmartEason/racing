/* 細分曲面（Catmull–Clark，可設銳邊）：用少量控制點做出有折線、又有小圓角的車殼。
   cage：{v:[[x,y,z]…], f:[[頂點編號…]…], s:不要銳邊的邊, k:銳度, mir:左右鏡射}；邊界一律保持銳利 */
(function(){
const K=window.Bike;
K.subdiv=function(c,lv=3,o={}){
  let V=c.v.map(p=>p.slice()),F=c.f.map(f=>f.slice());const key=(a,b)=>a<b?a+'_'+b:b+'_'+a;let sh=new Map();const soft=new Set((c.s||[]).map(e=>key(...e)));
  /* 鏡射：中線上的點（x=0）左右共用 */
  if(c.mir){const n=V.length,m=V.map((p,i)=>{if(Math.abs(p[0])<1e-6)return i;V.push([-p[0],p[1],p[2]]);return V.length-1});for(const e of c.s||[])soft.add(key(m[e[0]],m[e[1]]));F=F.concat(F.map(f=>f.map(i=>m[i]).reverse()))}
  /* 面的方向統一：從第一面往鄰面傳，最後讓整體朝外（離 o.c 遠的那側） */
  {const E=new Map();F.forEach((f,i)=>f.forEach((a,j)=>{const b=f[(j+1)%f.length],k=key(a,b);(E.get(k)||E.set(k,[]).get(k)).push([i,a<b])}));const st=new Array(F.length).fill(0),flip=[];for(let s=0;s<F.length;s++){if(st[s])continue;st[s]=1;const q=[s],comp=[s];while(q.length){const i=q.pop(),f=F[i];for(let j=0;j<f.length;j++){const a=f[j],b=f[(j+1)%f.length];for(const[t,d]of E.get(key(a,b))){if(t===i)continue;const me=(a<b),same=me===d;if(!st[t]){st[t]=same?-st[i]:st[i];q.push(t);comp.push(t)}}}}
      let v=0;const C=o.c||[0,.55,0];for(const i of comp){const f=F[i],p=f.map(k=>V[k]),n=nrm(p),m=mean(p),g=st[i]*(n[0]*(m[0]-C[0])+n[1]*(m[1]-C[1])*(o.wy??1)+n[2]*(m[2]-C[2]));v+=g}if(v<0)comp.forEach(i=>st[i]*=-1)}F=F.map((f,i)=>st[i]<0?f.slice().reverse():f)}
  for(const f of F)for(let j=0;j<f.length;j++){const k=key(f[j],f[(j+1)%f.length]);if(!soft.has(k))sh.set(k,c.k??1.6)}
  for(let l=0;l<lv;l++){const n=V.length,FP=F.map(f=>mean(f.map(i=>V[i]))),E=new Map();F.forEach((f,i)=>f.forEach((a,j)=>{const b=f[(j+1)%f.length],k=key(a,b);let e=E.get(k);if(!e)E.set(k,e={a,b,f:[],s:sh.get(k)||0});e.f.push(i)}));
    const NV=V.slice(),fi=FP.map(p=>NV.push(p)-1),ei=new Map(),ns=new Map(),ve=V.map(()=>[]),vf=V.map(()=>[]);F.forEach((f,i)=>f.forEach(a=>vf[a].push(i)));
    for(const[k,e]of E){if(e.f.length<2)e.s=99;const m=mean([V[e.a],V[e.b]]);let p=m;if(e.s<1){const q=mean([V[e.a],V[e.b],...e.f.map(i=>FP[i])]);p=mix(q,m,e.s)}ei.set(k,NV.push(p)-1);ve[e.a].push(e);ve[e.b].push(e);const s=e.s>90?99:Math.max(0,e.s-1);if(s>0)for(const v of[e.a,e.b])ns.set(key(v,ei.get(k)),s)}
    for(let v=0;v<n;v++){const es=ve[v],cr=es.filter(e=>e.s>0);if(!es.length)continue;const val=es.length,Fm=mean(vf[v].map(i=>FP[i])),Em=mean(es.map(e=>mean([V[e.a],V[e.b]]))),sm=V[v].map((x,i)=>(Fm[i]+2*Em[i]+(val-3)*x)/val);let p=sm;
      if(cr.length>=2){let q;if(cr.length===2){const o1=cr[0].a===v?cr[0].b:cr[0].a,o2=cr[1].a===v?cr[1].b:cr[1].a;q=V[v].map((x,i)=>.75*x+.125*(V[o1][i]+V[o2][i]));/* 邊界的轉角留住 */if(cr[0].s>90&&cr[1].s>90&&es.length===2)q=mix(q,V[v],c.cn??.85);else if(cr[0].s>90&&cr[1].s>90){const A=sub(V[o1],V[v]),B=sub(V[o2],V[v]),ca=-(A[0]*B[0]+A[1]*B[1]+A[2]*B[2])/(len(A)*len(B)||1);if(ca<.86)q=mix(q,V[v],.85)}}else q=V[v];const w=Math.min(1,cr.reduce((a,e)=>a+Math.min(e.s,2),0)/cr.length);p=mix(sm,q,w)}
      NV[v]=p}
    const NF=[];F.forEach((f,i)=>f.forEach((a,j)=>{const b=f[(j+1)%f.length],z=f[(j+f.length-1)%f.length];NF.push([a,ei.get(key(a,b)),fi[i],ei.get(key(z,a))])}));V=NV;F=NF;sh=ns}
  /* 三角化與法線；o.th 往內折一圈邊，讓板件看起來有厚度 */
  const P=[],I=[];for(const p of V)P.push(...p);for(const f of F)I.push(f[0],f[1],f[2],f[0],f[2],f[3]);const N=new Float32Array(P.length);for(let i=0;i<I.length;i+=3){const a=I[i],b=I[i+1],d=I[i+2],n=nrm([V[a],V[b],V[d]],1);for(const q of[a,b,d])for(let k=0;k<3;k++)N[q*3+k]+=n[k]}for(let i=0;i<N.length;i+=3){const l=Math.hypot(N[i],N[i+1],N[i+2])||1;N[i]/=l;N[i+1]/=l;N[i+2]/=l}
  let NN=[...N];if(o.th){const cnt=new Map();for(const f of F)for(let j=0;j<4;j++){const a=f[j],b=f[(j+1)%4],k=key(a,b);cnt.has(k)?cnt.set(k,null):cnt.set(k,[a,b])}const t=o.th;for(const e of cnt.values()){if(!e)continue;const[a,b]=e;if(c.mir&&Math.abs(V[a][0])<1e-5&&Math.abs(V[b][0])<1e-5&&o.open!==1){}const na=[N[a*3],N[a*3+1],N[a*3+2]],nb=[N[b*3],N[b*3+1],N[b*3+2]],d=sub(V[b],V[a]),sd=cross(d,na),L=len(sd)||1,s=sd.map(x=>x/L);const base=P.length/3;for(const[p,n]of[[V[a],na],[V[b],nb]]){P.push(...p);NN.push(...norm(n.map((x,i)=>x+s[i])));P.push(...p.map((x,i)=>x-n[i]*t));NN.push(...norm(s.map((x,i)=>x-n[i]*.2)))}I.push(base,base+1,base+2,base+2,base+1,base+3)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(NN,3));const uv=new Float32Array(P.length/3*2);for(let i=0;i<P.length/3;i++){uv[i*2]=P[i*3+2]*2;uv[i*2+1]=P[i*3+1]*2}g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(I);return g};
const mean=L=>{const o=[0,0,0];for(const p of L)for(let i=0;i<3;i++)o[i]+=p[i]/L.length;return o},mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t),sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(...a),norm=a=>{const l=len(a)||1;return a.map(x=>x/l)};
/* 多邊形法線（Newell）；raw=1 不正規化（面積加權） */
const nrm=(p,raw)=>{const o=[0,0,0];for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];o[0]+=(a[1]-b[1])*(a[2]+b[2]);o[1]+=(a[2]-b[2])*(a[0]+b[0]);o[2]+=(a[0]-b[0])*(a[1]+b[1])}return raw?o:norm(o)};
})();
