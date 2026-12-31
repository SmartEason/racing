/* 貼身碰撞：直接從模型量出外形，不用方框估。
   車輛＝8 公分格子的左右邊界；玩家＝填滿機車、腿、上半身的點，跟著壓車和重心側掛一起動 */
(function(){
const X=window.Hit={},V=()=>new THREE.Vector3();
const C=X.C=.08,NY=36,NZ=80,Z0=-NZ*C/2,PC=.09,SLIM=.05; // SLIM：玩家兩側往內縮，寧可稍微重疊也不要沒碰到就摔。 PC：玩家取樣點的間距
/* 把網格表面撒成間距約 5 公分的點；f(x,y,z,頂點編號) */
function scan(q,m4,f){const g=q.geometry,P=g.attributes.position,I=g.index,n=I?I.count:P.count,a=V(),b=V(),c=V();
  for(let i=0;i+2<n;i+=3){const p=I?I.getX(i):i,r=I?I.getX(i+1):i+1,s=I?I.getX(i+2):i+2;a.fromBufferAttribute(P,p).applyMatrix4(m4);b.fromBufferAttribute(P,r).applyMatrix4(m4);c.fromBufferAttribute(P,s).applyMatrix4(m4);
    const k=Math.min(120,Math.max(1,Math.ceil(Math.max(a.distanceTo(b),b.distanceTo(c),c.distanceTo(a))/.05)));
    for(let u=0;u<=k;u++)for(let v=0;v<=k-u;v++){const s_=u/k,t=v/k,w=1-s_-t;f(a.x*w+b.x*s_+c.x*t,a.y*w+b.y*s_+c.y*t,a.z*w+b.z*s_+c.z*t,p)}}}
const solid=q=>q.isMesh&&!q.userData.shared&&q.geometry.attributes.position&&!(q.material.transparent&&q.material.map);
/* 車輛外形（以車子自己的座標）；w：半車寬，突出去的後照鏡不算 */
X.vol=(root,w=9)=>{const lo=new Float32Array(NY*NZ).fill(9),hi=new Float32Array(NY*NZ).fill(-9);for(const q of root.children){if(!solid(q))continue;q.updateMatrix();scan(q,q.matrix,(x,y,z)=>{const i=Math.floor(y/C),j=Math.floor((z-Z0)/C);if(i<0||j<0||i>=NY||j>=NZ||Math.abs(x)>w)return;const k=i*NZ+j;if(x<lo[k])lo[k]=x;if(x>hi[k])hi[k]=x})}
  return{lo,hi}};
X.inside=(v,x,y,z)=>{const i=Math.floor(y/C),j=Math.floor((z-Z0)/C);if(i<0||j<0||i>=NY||j>=NZ)return false;const k=i*NZ+j;return x>=v.lo[k]&&x<=v.hi[k]};
/* 玩家外形：機車的點固定；騎士的點跟著各自的骨頭（或上半身群組）走，側掛、膝蓋打開都算。把手以上的後照鏡不算 */
const memo={};
X.body=(b,key)=>{const nodes=b.rig?[...b.rig.nodes,b.head]:[b.rider,b.up],hn=nodes.length-1;let S=memo[key];
  if(!S){b.root.updateMatrixWorld(true);const inv=b.root.matrixWorld.clone().invert(),ri=b.rider.matrixWorld.clone().invert(),m4=new THREE.Matrix4(),bk=new Map(),rd=nodes.map(()=>new Map()),v=V();
    const put=(g,x,y,z)=>{const k=Math.floor(y/PC)*1000+Math.floor(z/PC)+500,o=g.get(k);if(!o)g.set(k,[x,x,(Math.floor(y/PC)+.5)*PC,(Math.floor(z/PC)+.5)*PC]);else{if(x<o[0])o[0]=x;if(x>o[1])o[1]=x}};
    const flat=g=>{const a=[];for(let[l,h,y,z]of g.values()){const e=Math.min(SLIM,(h-l)/2);l+=e;h-=e;const n=Math.max(1,Math.ceil((h-l)/.12));for(let i=0;i<=n;i++)a.push(l+(h-l)*i/n,y,z)}return a};
    b.root.traverse(q=>{if(!solid(q))return;let t=-1;for(let p=q;p;p=p.parent){if(p===b.head&&b.rig){t=hn;break}if(p===b.up){t=1;break}if(p===b.rider){t=0;break}}
      if(q.isSkinnedMesh){const g=new THREE.BufferGeometry(),a=b.rig.a;g.setAttribute('position',new THREE.BufferAttribute(b.rig.skin(),3));g.setIndex(q.geometry.index);scan({geometry:g},m4.identity(),(x,y,z,i)=>{let m=0;for(let e=1;e<4;e++)if(a.sw[i*4+e]>a.sw[i*4+m])m=e;put(rd[a.si[i*4+m]],x,y,z)});return}
      m4.multiplyMatrices(t<0?inv:ri,q.matrixWorld);scan(q,m4,(x,y,z)=>{if(t<0){if(Math.abs(x)>.2&&y>b.J.hand.y+.06)return;put(bk,x,y,z)}else put(rd[t],x,y,z)})});
    const L=[],id=[];rd.forEach((g,i)=>{const n=nodes[i];n.updateMatrix();m4.copy(n.matrix).invert();const f=flat(g);for(let j=0;j<f.length;j+=3){v.set(f[j],f[j+1],f[j+2]).applyMatrix4(m4);L.push(v.x,v.y,v.z);id.push(i)}});
    S=memo[key]={bike:new Float32Array(flat(bk)),loc:new Float32Array(L),id:Uint8Array.from(id)}}
  const s={wr:b.wr,rz:b.rz,bike:S.bike,rd:new Float32Array(S.loc.length)};s.update=()=>{for(const n of nodes)n.updateMatrix();const L=S.loc,o=s.rd;for(let i=0,j=0;i<S.id.length;i++,j+=3){const e=nodes[S.id[i]].matrix.elements,x=L[j],y=L[j+1],z=L[j+2];o[j]=e[0]*x+e[4]*y+e[8]*z+e[12];o[j+1]=e[1]*x+e[5]*y+e[9]*z+e[13];o[j+2]=e[2]*x+e[6]*y+e[10]*z+e[14]}return s};return s.update()};
/* 逐點走過玩家外形，座標為「壓車之後、還沒轉車頭」：x 左、y 離地、z 前；f 回傳 true 就停 */
X.each=(p,f)=>{const S=p.shape;if(!S)return false;const l=p.lean||0,c=Math.cos(l),s=Math.sin(l),w=p.wh>.02?p.wh:0,wc=Math.cos(w),ws=Math.sin(w),run=A=>{for(let i=0;i<A.length;i+=3){let y=A[i+1],z=A[i+2];if(w){const a=y-S.wr,b=z-S.rz;y=S.wr+a*wc+b*ws;z=S.rz+b*wc-a*ws}if(f(A[i]*c-y*s,A[i]*s+y*c,z))return true}return false};
  return run(S.bike)||!p.crash&&run(S.rd)}; // 摔車後騎士已經飛出去，只剩車
/* 護欄、擋土牆的內側面在高度 y 處離中線多遠；沒擋到就回傳很大的數 */
const face=(t,h,y)=>t===1?(y<=h?5.05+.16*h*Math.max(0,y+.5)/(h+.5):99):t===2?(y<=.78?4.92:99):t===3?(y<=.46?4.62:y<=1.18?4.68:99):99;
/* 車身或騎士超出路側多少公尺（>0 表示碰到） */
X.over=(p,sg,t,wallH,hr)=>{let m=-9;const a=p.h+(p.yaw||0)-hr,c=Math.cos(a)*sg,s=Math.sin(a)*sg,d=Math.abs(p.d);X.each(p,(x,y,z)=>{const q=d-x*c+z*-s-face(t,wallH,y);if(q>m)m=q;return false});return m};
/* 是否碰到直立的桿子 q（世界座標 x,z、半徑 r） */
X.post=(p,q)=>{const a=p.h+(p.yaw||0),c=Math.cos(a),s=Math.sin(a),R=(q.r+.03)**2;return X.each(p,(x,y,z)=>{const u=p.x+x*c+z*s-q.x,w=p.z-x*s+z*c-q.z;return u*u+w*w<R})};
/* 玩家是否碰到車輛模型 g：回傳 {x,z}（接觸點在對方座標的平均位置）或 null */
const M=new THREE.Matrix4(),N=new THREE.Matrix4(),E=new THREE.Euler(0,0,0,'YXZ');
X.touch=(p,g,vol)=>{g.updateMatrixWorld(true);M.makeRotationFromEuler(E.set(-(p.slope||0),p.h+(p.yaw||0),0)).setPosition(p.x,p.y,p.z);N.copy(g.matrixWorld).invert().multiply(M);const e=N.elements;let n=0,sx=0,sz=0;
  X.each(p,(x,y,z)=>{const a=e[0]*x+e[4]*y+e[8]*z+e[12],b=e[1]*x+e[5]*y+e[9]*z+e[13],c=e[2]*x+e[6]*y+e[10]*z+e[14];if(X.inside(vol,a,b,c)){n++;sx+=a;sz+=c}return false});return n?{x:sx/n,z:sz/n,n}:null};
})();
