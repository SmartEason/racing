/* 機車規格 + 模型 + 騎士姿態（物理在 physics.js） */
(function(){
const K=window.Bike={};const T=Track,{clamp,lerp,sstep}=T;const G=9.81;
// mu 抓地力（煞車、加速），lat 過彎抓地力倍率（調小會推頭），lean 最大傾角；brake 煞車力道，bk 前輪煞車抓地倍率
K.SPECS={
 scooter:{name:'白牌速克達',cc:'125 c.c.',plate:['MKR-1360','#f4f4f0','#111'],mass:195,power:9.2e3,top:112,mu:1.02,lat:1.3,wf:.42,hl:.41,agile:1.25,brake:8.2,lean:54,gears:0,idle:1700,red:9000,cyl:1,desc:'好上手、轉向輕快，上坡要靠慣性',bars:[.32,.95,.7],body:'#e9ecef',acc:'#d8342b'},
 street:{name:'黃牌街車',cc:'400 c.c.',plate:['LGA-136','#f0c21c','#111'],mass:245,power:31e3,top:172,mu:1.12,lat:1.3,wf:.48,hl:.43,agile:1.0,brake:9.6,lean:57,gears:[2.9,2.05,1.6,1.32,1.12,.98],idle:1400,red:10800,cyl:2,desc:'出力均衡，136 的萬用解',bars:[.66,.78,.82],body:'#1f5fa8',acc:'#f2f2ee'},
 sport:{name:'紅牌仿賽',cc:'600 c.c.',plate:['ZR-0136','#c8231d','#fff'],mass:262,power:80e3,top:240,mu:1.2,lat:1.3,wf:.5,hl:.43,agile:.86,brake:13.4,bk:1.16,lean:60,gears:[2.6,2.0,1.65,1.42,1.26,1.13],idle:1500,red:14500,cyl:4,desc:'直線猛、極限高，出彎要溫柔',bars:[1,.62,1],body:'#c81f25',acc:'#16181c'}};
/* ---------- 模型工具 ---------- */
const V=(x,y,z)=>new THREE.Vector3(x,y,z),PI=Math.PI;
function limb(a,b,r0,r1,mat,p,seg=10){const d=b.clone().sub(a),L=d.length(),g=new THREE.CapsuleGeometry(1,1,4,seg);const P=g.attributes.position;for(let i=0;i<P.count;i++){let y=P.getY(i),t=y>0?1:0;const r=lerp(r0,r1,t);P.setXYZ(i,P.getX(i)*r,t?L+(y-.5)*r:(y+.5)*r,P.getZ(i)*r)}g.computeVertexNormals();const m=new THREE.Mesh(g,mat);m.position.copy(a);m.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());m.castShadow=true;p.add(m);return m}
/* 曲面放樣：沿著中心線排列斷面 [z, y, 半寬, 半高, 方圓度 2=橢圓 4=圓角方, 頂部寬度比, 底部寬度比]
   mesh() 產生整個曲面；patch() 產生貼著曲面的一塊（燈、飾條、貼紙；tx=±1 時貼圖的字沿車身方向）。角度 0=左側 90°=上 -90°=下 */
const DF=[0,0,0,0,2.4,1,1];
function surf(sec,o={}){const n=sec.length,cat=(a,b,c,d,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);
  const get=u=>{u=clamp(u,0,1)*(n-1);const i=Math.min(n-2,u|0),t=u-i,r=[];for(let k=0;k<7;k++){const q=j=>{const s=sec[clamp(j,0,n-1)];return s[k]??DF[k]};r[k]=cat(q(i-1),q(i),q(i+1),q(i+2),t)}r[2]=Math.max(.002,r[2]);r[3]=Math.max(.002,r[3]);return r};
  const sg=o.s??(Math.sign(sec[n-1][0]-sec[0][0])||1),ox=o.x||0;
  const at=(u,a,off=0)=>{const s=get(u),A=get(u-.02),B=get(u+.02);let ty=B[1]-A[1],tz=B[0]-A[0];const l=Math.hypot(ty,tz)||1;ty/=l;tz/=l;const c=Math.cos(a),q=Math.sin(a),e=2/s[4],ex=Math.sign(c)*Math.pow(Math.abs(c),e),ey=Math.sign(q)*Math.pow(Math.abs(q),e),tp=ey>0?lerp(1,s[5],ey):lerp(1,s[6],-ey),h=ey*(s[3]+off);return V(ox+ex*(s[2]*tp+off),s[1]+sg*tz*h,s[0]-sg*ty*h)};
  const grid=(nu,na,f,uv)=>{const P=[],U=[],I=[];for(let i=0;i<=nu;i++)for(let j=0;j<=na;j++){const p=f(i/nu,j/na);P.push(p.x,p.y,p.z);U.push(j/na,i/nu)}for(let i=0;i<nu;i++)for(let j=0;j<na;j++){const a=i*(na+1)+j,b=a+1,c=a+na+1,d=c+1;sg>0?I.push(a,b,c,b,d,c):I.push(a,c,b,b,c,d)}return{P,U,I}};
  const geo=q=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(q.P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(q.U,2));g.setIndex(q.I);g.computeVertexNormals();return g};
  return{at,mesh(nu,na=22){nu=nu||(n-1)*4;const q=grid(nu,na,(u,v)=>at(u,v*2*PI-PI/2)),g0=geo(q),N=g0.attributes.normal; // 接縫兩側法線取平均
      for(let i=0;i<=nu;i++){const a=i*(na+1),b=a+na,x=N.getX(a)+N.getX(b),y=N.getY(a)+N.getY(b),z=N.getZ(a)+N.getZ(b),l=Math.hypot(x,y,z)||1;N.setXYZ(a,x/l,y/l,z/l);N.setXYZ(b,x/l,y/l,z/l)}
      const P=[...g0.attributes.position.array],NN=[...N.array],I=[...q.I];for(const e of[0,1]){const c=P.length/3,row=e*nu*(na+1),s=get(e);P.push(ox,s[1],s[0]);const p1=at(e,0),p2=at(e?.97:.03,0),t=V(0,p1.y-p2.y,p1.z-p2.z).normalize();NN.push(t.x,t.y,t.z);const base=P.length/3;for(let j=0;j<=na;j++){const k=(row+j)*3;P.push(P[k],P[k+1],P[k+2]);NN.push(t.x,t.y,t.z)}for(let j=0;j<na;j++)(sg>0)===!!e?I.push(c,base+j,base+j+1):I.push(c,base+j+1,base+j)}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(NN,3));g.setIndex(I);return g},
    patch(u0,u1,a0,a1,off=.004,nu=8,na=8,tx=0){const L=(q,t)=>Array.isArray(q)?lerp(q[0],q[1],t):q,D=PI/180;const q=grid(nu,na,(u,v)=>at(lerp(u0,u1,u),lerp(L(a0,u),L(a1,u),v)*D,off));if(tx)for(let i=0;i<q.U.length;i+=2){const a=q.U[i],u=q.U[i+1];q.U[i]=tx>0?u:1-u;q.U[i+1]=a}return geo(q)}}}
/* 沿曲線的管子（車架、排氣管、把手、拉桿） */
const pipe=(pts,r,seg=6,n)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>V(...p)),false,'catmullrom',.5),n||pts.length*5,r,seg,false);
const coil=(a,b,R,r,turns)=>{const A=V(...a),B=V(...b),d=B.clone().sub(A),w=d.clone().normalize(),u=V(1,0,0).cross(w).normalize(),v=w.clone().cross(u),p=[];for(let i=0;i<=turns*8;i++){const t=i/(turns*8),q=t*turns*2*PI;p.push(A.clone().addScaledVector(d,t).addScaledVector(u,Math.cos(q)*R).addScaledVector(v,Math.sin(q)*R))}return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p),turns*9,r,5,false)};
K.surf=surf;K.pipe=pipe;K.limb=limb;
/* 繞車輪軸（X 軸）旋轉的斷面 [半徑, 橫向位置] */
const spin=(pr,seg=36)=>{const g=new THREE.LatheGeometry(pr.map(p=>new THREE.Vector2(p[0],p[1])),seg);g.rotateZ(-PI/2);return g};
const discGeo=(R,r)=>{const s=new THREE.Shape();s.absarc(0,0,R,0,2*PI);const h=new THREE.Path();h.absarc(0,0,r,0,2*PI);s.holes.push(h);for(let i=0;i<12;i++)for(const q of[.36,.7]){const a=(i+q)/12*2*PI,c=new THREE.Path();c.absarc(Math.cos(a)*lerp(r,R,q),Math.sin(a)*lerp(r,R,q),.0065,0,2*PI);s.holes.push(c)}const g=new THREE.ExtrudeGeometry(s,{depth:.005,bevelEnabled:false,curveSegments:5});g.translate(0,0,-.0025);g.rotateY(PI/2);return g};
const TX={},tx=(k,f)=>TX[k]||(TX[k]=f());
/* 安全帽：外殼、下巴、鏡片、氣孔、尾翼；中心在 (0,y,z) */
function helmet(p,M,y=0,z=0,cast=true){const g=new THREE.Group();g.position.set(0,y,z);p.add(g);const a=(geo,m)=>{const q=new THREE.Mesh(geo,m);q.castShadow=cast&&m===M.helm;g.add(q);return q},S=(q)=>q.scale.set(.93,1.03,1.12),cap=(r,p0,pl,t0,tl,m,ns=18,nt=8)=>S(a(new THREE.SphereGeometry(r,ns,nt,p0,pl,t0,tl),m));
  cap(.145,0,2*PI,0,2.35,M.helm,28,16);
  a(surf([[-.02,-.085,.098,.034,2.6],[.05,-.092,.1,.04,2.6],[.115,-.088,.075,.042,2.6],[.15,-.08,.035,.03,2.4]]).mesh(10,16),M.helm);
  a(new THREE.CylinderGeometry(.1,.085,.05,20),M.blk).position.set(0,-.115,-.01);
  cap(.1466,PI/2-1.32,2.64,1.06,.86,M.blk,24,10);cap(.1487,PI/2-1.24,2.48,1.12,.72,M.visor,26,12);
  cap(.1464,PI/2-.2,.4,.12,.98,M.jac2,5,8);cap(.1464,1.5*PI-.2,.4,.12,1.75,M.jac2,5,12);
  for(const x of[-1,1]){const w=a(new THREE.BoxGeometry(.022,.006,.05),M.blk);w.position.set(x*.048,.1335,.052);w.rotation.x=.42;a(new THREE.BoxGeometry(.03,.007,.006),M.blk).position.set(x*.024,-.072,.158)}
  a(surf([[-.10,.075,.075,.012,3],[-.155,.055,.085,.012,3],[-.185,.03,.07,.006,3]]).mesh(8,12),M.blk);return g}
/* 同一個可動部位裡、同材質的零件合成一塊，減少繪圖指令 */
function flat(g){for(const q of[...g.children])if(!q.isMesh&&q.userData.static){q.updateMatrix();for(const c of[...q.children]){c.updateMatrix();c.matrix.premultiply(q.matrix);c.matrix.decompose(c.position,c.quaternion,c.scale);g.add(c)}g.remove(q)}}
function merge(g){flat(g);const by=new Map();for(const q of g.children)if(q.isMesh&&!q.material.map){let a=by.get(q.material);if(!a)by.set(q.material,a=[]);a.push(q)}
  for(const[mat,a]of by){if(a.length<2)continue;const P=[],N=[],I=[],v=V(0,0,0),n3=new THREE.Matrix3();for(const q of a){q.updateMatrix();n3.getNormalMatrix(q.matrix);const p=q.geometry.attributes.position,n=q.geometry.attributes.normal,b=P.length/3;for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(q.matrix);P.push(v.x,v.y,v.z);v.fromBufferAttribute(n,i).applyMatrix3(n3).normalize();N.push(v.x,v.y,v.z)}const x=q.geometry.index;if(x)for(let i=0;i<x.count;i++)I.push(b+x.getX(i));else for(let i=0;i<p.count;i++)I.push(b+i);g.remove(q);q.geometry.dispose()}
    const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(P,3));G.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));G.setIndex(I);const m=new THREE.Mesh(G,mat);m.castShadow=a.some(q=>q.castShadow);g.add(m)}}
/* 縫隙陰影：把整台車放進 2.5 公分的格子，從每個頂點往外看有多少方向被擋住，寫成頂點顏色 */
const AOC={},DIRS=Array.from({length:22},(_,i)=>{const y=1-2*(i+.5)/22,r=Math.sqrt(1-y*y),a=i*2.39996;return[Math.cos(a)*r,y,Math.sin(a)*r]});
K.bakeAO=function(root,key,gain=1){root.updateMatrixWorld(true);const inv=root.matrixWorld.clone().invert(),M=[],m4=new THREE.Matrix4(),v=V(0,0,0),n=V(0,0,0),n3=new THREE.Matrix3();root.traverse(q=>{if(q.isMesh&&!q.isSkinnedMesh&&q.geometry.attributes.normal)M.push(q)});
  let C=AOC[key];if(!C||C.length!==M.length){const S=.025,X=48,Y=64,Z=100,g=new Uint8Array(X*Y*Z),at=(x,y,z)=>{const i=x/S+X/2|0,j=y/S+2|0,k=z/S+Z/2|0;return i<0||j<0||k<0||i>=X||j>=Y||k>=Z?-1:i+X*(j+Y*k)};const L=M.map(q=>{m4.multiplyMatrices(inv,q.matrixWorld);n3.getNormalMatrix(m4);const p=q.geometry.attributes.position,o=q.geometry.attributes.normal,P=new Float32Array(p.count*3),N=new Float32Array(p.count*3);for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m4);n.fromBufferAttribute(o,i).applyMatrix3(n3).normalize();P.set([v.x,v.y,v.z],i*3);N.set([n.x,n.y,n.z],i*3);if(!q.material.transparent){const c=at(v.x,v.y,v.z);if(c>=0)g[c]=1}}return{P,N}});
    C=AOC[key]=L.map(({P,N})=>{const c=new Uint8Array(P.length/3);for(let i=0;i<c.length;i++){const a=i*3;let t=0,h=0;for(const d of DIRS){const w=d[0]*N[a]+d[1]*N[a+1]+d[2]*N[a+2];if(w<.15)continue;const u=w*(d[1]>-.2?1:.35);t+=w;if(d[1]<=-.2)h+=w*.4;for(let s=.055;s<.34;s+=.036){const k=at(P[a]+N[a]*.02+d[0]*s,P[a+1]+N[a+1]*.02+d[1]*s,P[a+2]+N[a+2]*.02+d[2]*s);if(k>=0&&g[k]){h+=u*(1-s*2.1);break}}}c[i]=255*Math.pow(Math.max(0,1-h/Math.max(t,.01)),1.35)}return c})}
  M.forEach((q,j)=>{const c=C[j],a=new Uint8Array(c.length*4);for(let i=0;i<c.length;i++){const b=Math.round(255*(1-gain*(1-c[i]/255)*.86));a[i*4]=a[i*4+1]=a[i*4+2]=b;a[i*4+3]=255}q.geometry.setAttribute('color',new THREE.BufferAttribute(a,4,true))})};
/* ---------- 真人比例騎士（Microsoft Rocketbox，MIT） ---------- */
const AV={};
/* 解開網格：共用 UV、索引、權重，加上各姿勢的位置與法線 */
function avatar(n){if(AV[n])return AV[n];const A=window.ASSETS,b=A&&A.bin[n],m=A&&A.meta[n],t=World.tx&&World.tx[n];if(!b||!m||!t)return null;const s=atob(b),u=new Uint8Array(s.length);for(let i=0;i<u.length;i++)u[i]=s.charCodeAt(i);const D=new DataView(u.buffer),N=m.n,uv=new Float32Array(N*2),w=new Float32Array(N),gl=new Uint8Array(N),ix=new Uint16Array(m.i),P={};
  for(let i=0;i<N;i++){uv[i*2]=D.getUint16(i*4,true)/65535;uv[i*2+1]=D.getUint16(i*4+2,true)/65535;w[i]=D.getUint8(N*4+i*2)/255;gl[i]=D.getUint8(N*4+i*2+1)}for(let i=0;i<m.i;i++)ix[i]=D.getUint16(N*6+i*2,true);
  m.kinds.forEach((k,q)=>{const o=N*6+m.i*2+q*N*9,p=new Float32Array(N*3),r=new Float32Array(N*3);for(let i=0;i<N*3;i++){p[i]=D.getInt16(o+i*2,true)/16000;r[i]=D.getInt8(o+N*6+i)/127}P[k]={p,n:r}});return AV[n]={N,uv,w,gl,ix,P,body:m.body,log:m.log,map:t}}
/* jk：外套染色；part：'body' 或 'arms' */
function avGeo(a,pose,part,jk,own){const g=new THREE.BufferGeometry(),P=a.P[pose],c=new Float32Array(a.N*3),C=new THREE.Color(jk);for(let i=0;i<a.N;i++){const u=a.gl[i]?0:a.w[i];c[i*3]=a.gl[i]?.055:1+(C.r-1)*u;c[i*3+1]=a.gl[i]?.055:1+(C.g-1)*u;c[i*3+2]=a.gl[i]?.06:1+(C.b-1)*u}
  g.setAttribute('position',new THREE.BufferAttribute(own?P.p.slice():P.p,3));g.setAttribute('normal',new THREE.BufferAttribute(own?P.n.slice():P.n,3));g.setAttribute('uv',new THREE.BufferAttribute(a.uv,2));g.setAttribute('color',new THREE.BufferAttribute(c,3));g.setIndex(new THREE.BufferAttribute(part==='body'?a.ix.subarray(0,a.body):part==='arms'?a.ix.subarray(a.body):a.ix,1));return g}
K.avatar=avatar;K.avGeo=avGeo;K.helmet=(...a)=>helmet(...a);
/* ---------- 三台車 ---------- */
K.build=function(type,ghost,skin={}){const sp=K.SPECS[type],root=new THREE.Group(),lean=new THREE.Group(),body=new THREE.Group();root.add(lean);lean.add(body);root.rotation.order='YXZ';
  const PH=World.photo&&!ghost;const std=(o,f)=>{const q=World.fog(new THREE.MeshStandardMaterial({envMap:World.env,envMapIntensity:.8,vertexColors:!!PH,...o}),f);if(ghost){q.transparent=true;q.opacity=.32;q.depthWrite=false}return q},mk=(c,r=.4,m=.1,o={},f)=>std({color:c,roughness:r,metalness:m,...o},f),gr=(s,k)=>PH?{grain:s,grainK:k}:undefined;
  const sc=type==='scooter',sport=type==='sport',street=type==='street',pt=skin.paint,hm=skin.helm;
  const paint=mk(pt?pt.color:sp.body,pt?pt.rough:.24,pt?pt.metal:.15,{envMapIntensity:1}),acc=mk(sp.acc,.32,.1),blk=mk('#17191c',.62,.05,{},gr('520.',.16)),eng=mk('#3b3f43',.55,.6,{},gr('300.',.2)),met=mk('#a4aab0',.32,.88,{},gr('700.',.05)),disc=mk('#c4c8cc',.28,.9),glass=mk('#22303a',.06,.3,{transparent:true,opacity:.5,side:THREE.DoubleSide}),seat=mk('#1c1c1f',.8,0,{},gr('240.',.3)),gold=mk(street?'#c79a3a':'#c9a64a',.3,.8),spring=mk(sc?'#c9ccd0':sport?'#e0b51e':'#c0261d',.4,.3),mir=ghost?mk('#dfe9ee',.05,1):World.Mirror.bikeMat(),amber=mk('#e8800c',.25,.05,{emissive:'#5a2a00'});
  const tire=std({map:tx('tread',Tex.tread),color:'#ffffff',roughness:.92,metalness:0}),decal=(t,c1,c2)=>std({map:tx('n'+t+c1+c2,()=>Tex.number(t,c1,c2)),transparent:true,side:THREE.DoubleSide,roughness:.35,metalness:.1,polygonOffset:true,polygonOffsetFactor:-1});
  const lampM=new THREE.MeshBasicMaterial({color:'#fff6df'}),tailM=new THREE.MeshBasicMaterial({color:'#7a0f0c'});if(ghost){lampM.transparent=tailM.transparent=true;lampM.opacity=tailM.opacity=.3}
  const small=new Set([eng,met,seat,disc,glass,lampM,tailM,amber,mir,gold,spring]);
  const wr=sc?.255:.305,fz=sc?.66:.72,rz=sc?-.62:-.68,headP=sc?V(0,.95,.42):V(0,.88,.42),steer=new THREE.Group();steer.position.copy(headP);body.add(steer);
  const add=(g,m,p=body,x=0,y=0,z=0)=>{const q=new THREE.Mesh(g,m);q.position.set(x,y,z);if(p===steer)q.position.sub(headP);q.castShadow=!ghost&&!small.has(m)&&!m.map;p.add(q);return q}; // steer 的零件一律用整車座標
  const bar=(a,b,r0,r1,m,p=body)=>{const q=limb(V(...a),V(...b),r0,r1,m,p,8);if(p===steer)q.position.sub(headP);q.castShadow=!ghost&&!small.has(m);return q},bx=(w,h,d,m,x,y,z,p=body)=>add(new THREE.BoxGeometry(w,h,d),m,p,x,y,z),cy=(r,l,m,x,y,z,p=body,seg=18)=>{const g=new THREE.CylinderGeometry(r,r,l,seg);g.rotateZ(PI/2);return add(g,m,p,x,y,z)};
  const LR=f=>{f(1);f(-1)},side=(S,m,u0,u1,a0,a1,off,p)=>{const fl=q=>Array.isArray(q)?q.map(x=>180-x):180-q;add(S.patch(u0,u1,a0,a1,off),m,p);add(S.patch(u0,u1,fl(a1),fl(a0),off),m,p)};
  /* 車輪：胎紋胎、中空輪框、Y 形輻條、打洞碟盤 */
  const wheel=(z,p,tw,front)=>{const g=new THREE.Group();g.position.set(0,wr,z);p.add(g);const th=Math.min(tw*1.05,.075),rc=wr-th,ri=rc-th*.72,A=(geo,m,x=0)=>{const q=new THREE.Mesh(geo,m);q.position.x=x;q.castShadow=!ghost&&m===tire;g.add(q);return q};
    A(spin(Array.from({length:15},(_,i)=>{const a=(i/14*2-1)*2.25;return[rc+th*Math.cos(a),tw*Math.sin(a)]})),tire);
    const rim=sport?acc:street?mk('#26282b',.35,.6):met;A(spin([[ri+.012,-tw*.8],[ri+.016,-tw*.72],[ri-.012,-tw*.55],[ri-.02,0],[ri-.012,tw*.55],[ri+.016,tw*.72],[ri+.012,tw*.8]],32),rim);A(spin([[ri-.004,tw*.5],[ri-.03,tw*.3],[ri-.032,-tw*.3],[ri-.004,-tw*.5]],32),rim);
    A(spin([[.0,-.075],[.03,-.075],[.034,-.04],[.045,-.03],[.045,.03],[.034,.04],[.03,.075],[0,.075]],14),met);
    for(let i=0;i<5;i++)for(const s of[-1,1]){const a=i/5*2*PI,L=ri-.055,bg=new THREE.BoxGeometry(.03,L,.02),P=bg.attributes.position;for(let k=0;k<P.count;k++)if(P.getY(k)>0){P.setX(k,P.getX(k)*.8);P.setZ(k,P.getZ(k)*.75)}bg.translate(0,L/2+.035,0);const q=A(bg,rim);q.rotation.x=a+s*.17}
    const dr=sc?.1:front?.15:.11;for(const x of front&&!sc?[-1,1]:[-1]){const X=x*(sc?.052:.066);A(discGeo(dr,dr*.66),disc,X);for(let i=0;i<5;i++){const b=new THREE.BoxGeometry(.006,dr*.72,.016);b.translate(0,dr*.38,0);A(b,blk,X).rotation.x=i/5*2*PI}}
    if(!front&&!sc)A(discGeo(.085,.05),eng,.075);return g};
  const fw=wheel(fz-headP.z,steer,sc?.05:.058,true);fw.position.y=wr-headP.y;const rw=wheel(rz,body,sc?.054:sport?.088:.075,false);
  /* 彎弧擋泥板：繞輪心、角度由後往前 */
  const fender=(cz,R,a0,a1,w,m,p,h=.01)=>add(surf(Array.from({length:7},(_,i)=>{const t=i/6,a=lerp(a0,a1,t)*PI/180,k=Math.sin(Math.min(1,Math.min(t,1-t)*4+.25)*PI/2);return[cz+R*Math.cos(a),wr+R*Math.sin(a),w*k,h*(.6+.4*k),2.2]}),{s:1}).mesh(18,14),m,p);
  const hand=(x,y,z)=>{ // 握把、拉桿、平衡端子、總泵
    bar([x*(Math.abs(x)-.1)/Math.abs(x),y,z],[x*1.12,y,z],.017,.017,blk,steer);cy(.02,.02,met,x*1.18,y,z,steer,12);add(pipe([[x*.72,y,z+.03],[x*.86,y-.005,z+.065],[x*1.1,y-.01,z+.055]],.006,5,8),met,steer);bx(.05,.03,.05,blk,x*.66,y+.005,z+.02,steer);
    const s=Math.sign(x),mx=sport?s*.31:x*.98,my=sport?1.08:y+.23,mz=sport?.52:z+.05;add(pipe(sport?[[s*.145,.875,.535],[s*.19,.97,.54],[s*.25,1.045,.54],[mx,my,mz]]:[[x*.66,y+.02,z+.03],[x*.78,y+.14,z+.06],[mx,my-.02,mz]],.007,5,8),blk,steer);const M=add(surf([[mz+.03,my,.03,.018,2.6],[mz+.012,my,.062,.036,2.8],[mz-.012,my,.066,.04,2.8]],{x:mx+s*.03}).mesh(6,14),blk,steer);const eye=sc?V(0,1.64,-.32):sport?V(0,1.40,.04):V(0,1.58,-.14);mAt.set(0,my,mz);add(World.Mirror.glass(V(mx+s*.03,my,mz-.0135),.06,.035,eye),mir,steer)},mAt=V(0,1,.3);
  const ind=(x,y,z,p=body,d=1)=>{bar([x*.55,y,z],[x*.9,y,z],.007,.007,blk,p);add(new THREE.SphereGeometry(.02,10,8),amber,p,x,y,z).scale.set(1.5,.8,.9)};
  let J;
  if(sc){
    fender(fz,.279,158,34,.07,paint,steer,.014);LR(x=>{bar([x*.068,.62,.5],[x*.068,.30,.645],.017,.02,met,steer);bar([x*.068,.34,.63],[x*.068,.255,.66],.024,.024,blk,steer)});bar([-.07,.62,.5],[.07,.62,.5],.02,.02,blk,steer);bx(.03,.07,.05,blk,-.075,.32,.58,steer);
    const ap=surf([[.385,.33,.1,.035,2.6,1,.8],[.41,.45,.15,.045,2.6,1,.7],[.455,.6,.182,.07,2.6,1,.62],[.465,.74,.182,.082,2.6,1,.6],[.42,.87,.158,.072,2.6,1,.6],[.375,.985,.12,.05,2.6,1,.7]],{s:1});add(ap.mesh(26,26),paint);
    side(ap,blk,.46,.78,[-86,-74],[-14,-34],.003);side(ap,lampM,.56,.67,[-80,-70],[-26,-34],.007);side(ap,lampM,.70,.72,[-74,-72],[-36,-38],.007);side(ap,amber,.33,.41,-62,-22,.005);side(ap,acc,.1,.33,[-84,-70],[-66,-40],.004);add(ap.patch(.16,.40,-97,-83,.006),blk);
    add(surf([[.335,.33,.12,.02,5],[.36,.55,.165,.022,5],[.36,.75,.165,.022,4],[.33,.9,.13,.02,4]],{s:1}).mesh(12,16),blk);bx(.13,.1,.012,eng,.0,.68,.335);bar([0,.8,.335],[0,.8,.325],.013,.013,met);
    const hb=surf([[.235,1.005,.07,.02,2.6],[.29,1.025,.125,.034,2.6],[.37,1.035,.14,.045,2.6,.8],[.45,1.02,.115,.045,2.6,.75],[.51,.985,.06,.022,2.4]],{s:1});add(hb.mesh(18,20),paint,steer);add(hb.patch(.08,.5,38,142,.003),blk,steer);add(hb.patch(.16,.42,55,125,.006),glass,steer);
    add(surf([[.42,.29,.1,.035,4],[.3,.285,.15,.038,5],[.05,.28,.155,.038,5],[-.14,.30,.13,.05,4]]).mesh(10,18),blk);LR(x=>{for(let i=0;i<6;i++)bx(.085,.006,.012,seat,x*.085,.324,.24-i*.05)});
    const rb=surf([[-.05,.43,.1,.12,3,.9],[-.17,.515,.15,.165,2.8,.85],[-.42,.575,.17,.15,2.6,.8],[-.64,.645,.145,.115,2.5,.8],[-.82,.715,.095,.066,2.4],[-.915,.75,.055,.03,2.4]]);add(rb.mesh(24,24),paint);
    side(rb,acc,.32,.93,[-26,4],[8,24],.004);side(rb,blk,.08,.6,[-62,-60],[-44,-34],.004);side(rb,amber,.93,.985,-20,35,.006);{const d=decal('136',sp.acc,'#ffffff');add(rb.patch(.36,.60,16,44,.005,8,8,1),d);add(rb.patch(.36,.60,164,136,.005,8,8,-1),d)}
    add(surf([[-.055,.685,.075,.02,2.6],[-.15,.735,.13,.042,2.8],[-.34,.752,.155,.05,2.8],[-.47,.775,.152,.052,2.8],[-.6,.815,.135,.047,2.8],[-.76,.835,.105,.04,2.6],[-.86,.83,.06,.02,2.4]]).mesh(26,20),seat);
    add(pipe([[.115,.765,-.62],[.118,.8,-.76],[.07,.815,-.9],[0,.82,-.94],[-.07,.815,-.9],[-.118,.8,-.76],[-.115,.765,-.62]],.013,7,30),blk);
    add(surf([[-.88,.725,.105,.028,3],[-.93,.735,.1,.034,3],[-.955,.735,.075,.022,3]]).mesh(8,16),blk);add(surf([[-.93,.735,.088,.022,3],[-.962,.735,.066,.012,3]]).mesh(6,14),tailM);
    add(surf([[-.8,.65,.075,.02,4],[-.9,.6,.07,.012,5],[-.945,.5,.07,.009,5],[-.965,.43,.05,.007,5]],{s:-1}).mesh(12,12),blk);bx(.05,.016,.012,tailM,0,.465,-.962);
    // 引擎、傳動箱、排氣管、避震
    add(surf([[.02,.33,.07,.06,3],[-.12,.32,.1,.1,3.4],[-.32,.3,.09,.09,3.4],[-.44,.28,.06,.06,3]]).mesh(12,16),eng);const cv=surf([[-.03,.29,.03,.06,3],[-.12,.29,.045,.088,3],[-.36,.27,.045,.072,3],[-.56,.258,.045,.078,3],[-.7,.255,.028,.05,3]],{x:.118});add(cv.mesh(16,18),eng);cy(.052,.012,met,.166,.288,-.14);cy(.045,.012,met,.166,.258,-.57);cy(.018,.02,blk,.17,.258,-.57);
    add(pipe([[-.05,.27,-.04],[-.1,.19,-.1],[-.135,.2,-.24],[-.155,.26,-.36]],.016,7,18),met);const mu=surf([[-.33,.262,.03,.03,2.2],[-.4,.28,.052,.058,2.4],[-.62,.325,.056,.064,2.4],[-.8,.37,.05,.056,2.4],[-.86,.388,.036,.04,2.2]],{x:-.172});add(mu.mesh(18,18),blk);add(mu.patch(.24,.74,138,222,.007),met);add(spin([[.03,-.0],[.032,.05],[.024,.05],[.022,0]],14).rotateY(PI/2),met,body,-.172,.396,-.875);
    LR(x=>{if(x>0||1){add(coil([x*.128,.3,-.63],[x*.12,.56,-.53],.026,.006,6),spring);bar([x*.128,.27,-.63],[x*.12,.6,-.52],.012,.012,blk)}});add(pipe([[.09,.22,-.2],[.13,.12,-.27],[.15,.06,-.36]],.01,5,8),blk);
    hand(.31,1.05,.3);hand(-.31,1.05,.3);bar([-.23,1.045,.31],[.23,1.045,.31],.013,.013,blk,steer);
    J={hip:V(0,.86,-.36),chest:V(0,1.34,-.2),hand:V(.31,1.05,.3),foot:V(.13,.35,.12),knee:V(.17,.74,.06),head:V(0,1.62,-.12)}}
  else{
    LR(x=>{bar([x*.095,.96,.385],[x*.095,.60,.565],.028,.028,gold,steer);bar([x*.095,.60,.565],[x*.095,.36,.695],.019,.019,met,steer);bar([x*.095,.38,.685],[x*.095,wr,fz],.028,.026,blk,steer);const c=bx(.032,.11,.06,sport?gold:blk,x*.084,.36,.585,steer);c.rotation.x=.5;add(pipe([[x*.09,.42,.56],[x*.11,.6,.52],[x*.05,.8,.44]],.005,5,10),blk,steer)});
    bx(.24,.035,.07,blk,0,.955,.385,steer);bx(.23,.035,.075,blk,0,.79,.47,steer);
    fender(fz,.332,sport?165:150,sport?42:58,.075,sport?paint:blk,steer,.018);LR(x=>bar([x*.07,.5,.62],[x*.075,.62,.68],.01,.01,blk,steer));fender(rz,.334,128,62,.08,blk,body,.018);
    // 引擎：曲軸箱、汽缸、散熱片、離合器蓋
    add(surf([[.17,.40,.09,.07,3.5],[.08,.385,.145,.115,3.6],[-.14,.4,.15,.125,3.6],[-.27,.44,.1,.09,3.4]]).mesh(14,20),eng);add(surf([[.05,.46,.135,.085,5],[.1,.6,.14,.09,5],[.135,.69,.13,.08,4.5],[.15,.73,.1,.05,3]],{s:1}).mesh(10,18),eng);
    if(!sport)for(let i=0;i<6;i++){const f=bx(.29,.007,.19,met,0,.5+i*.028,.07+i*.01);f.rotation.x=-.33}
    for(const[x,r,z]of[[-1,.085,-.03],[1,.075,-.02],[1,.05,-.19]]){cy(r,.03,eng,x*.158,.4,z);cy(r*.72,.012,met,x*.178,.4,z);cy(.012,.02,blk,x*.182,.4,z)}
    // 車架、搖臂、鏈條、後避震
    const fr=street?acc.clone?mk('#b3271c',.38,.35):acc:blk;LR(x=>{add(pipe([[x*.04,.84,.37],[x*.12,.74,.16],[x*.13,.62,-.08],[x*.115,.45,-.25]],.021,8,18),fr);if(street){add(pipe([[x*.05,.76,.39],[x*.125,.6,.2],[x*.13,.62,-.08]],.014,7,14),fr);bar([x*.12,.74,.16],[x*.125,.6,.2],.012,.012,fr)}
      add(surf([[-.22,.43,.018,.05,3],[-.42,.39,.02,.04,3],[-.62,.325,.02,.032,3],[-.74,.302,.018,.028,3]],{x:x*.115}).mesh(12,12),sport?met:blk);bx(.016,.05,.07,met,x*.128,wr,rz);add(pipe([[x*.09,.6,-.2],[x*.08,.76,-.42],[x*.05,.86,-.74]],.013,6,12),blk);
      bar([x*.13,.42,-.22],[x*.2,.41,-.24],.012,.014,met);add(pipe([[x*.13,.56,-.28],[x*.13,.45,-.3],[x*.15,.4,-.24]],.01,5,8),met)});
    add(pipe([[.092,.475,-.2],[.09,.39,-.68]],.007,5,2),eng);add(pipe([[.092,.36,-.2],[.09,.222,-.68]],.007,5,2),eng);cy(.045,.012,met,.1,.42,-.2);add(coil([0,.46,-.34],[0,.72,-.26],.034,.008,6),spring);bar([0,.44,-.35],[0,.74,-.25],.014,.014,met);
    // 水箱與排氣管
    {const q=bx(.27,.25,.028,blk,0,.585,.315);q.rotation.x=-.28;for(let i=0;i<11;i++){const f=bx(.25,.004,.006,met,0,.485+i*.02,.303+i*.0056);f.rotation.x=-.28}}
    for(const x of sport?[-.09,-.03,.03,.09]:[-.05,.05])add(pipe([[x,.66,.2],[x*1.1,.6,.275],[x*1.1,.42,.27],[x*.8,.26,.14],[x*.3-.02,.215,-.04]],.018,7,22),street?gold:met);
    add(surf([[.0,.215,.06,.04,3],[-.14,.215,.09,.055,3],[-.26,.23,.05,.04,3]]).mesh(8,14),met);add(pipe([[-.04,.225,-.22],[-.11,.27,-.32],[-.16,.33,-.42]],.02,7,12),met);
    const mu=surf(sport?[[-.4,.34,.026,.03,2.2],[-.46,.375,.05,.058,2.6],[-.7,.5,.052,.064,2.8],[-.8,.55,.042,.048,2.6]]:[[-.36,.31,.026,.03,2.2],[-.42,.335,.05,.056,2.4],[-.62,.4,.055,.062,2.4],[-.72,.435,.042,.046,2.3]],{x:-.175});add(mu.mesh(16,18),sport?met:blk);add(mu.patch(.3,.72,130,215,.006),sport?blk:met);add(spin([[.028,0],[.03,.045],[.022,.045],[.02,0]],14).rotateY(PI/2),blk,body,-.175,sport?.555:.44,sport?-.81:-.73);
    add(pipe([[.1,.33,-.05],[.15,.2,-.02],[.2,.09,.02]],.011,5,8),blk);
    const plateY=.63,ph=surf([[-.74,.80,.03,.014,3],[-.88,.76,.028,.012,3],[-.95,.70,.03,.008,3],[-.97,.645,.03,.006,3]],{s:-1});add(ph.mesh(12,10),blk);{const q=bx(.24,.125,.004,blk,0,plateY,-.989);q.rotation.x=-.25}ind(.17,.73,-.945);ind(-.17,.73,-.945);bx(.05,.014,.02,lampM,0,.705,-.985);
    if(sport){
      const no=surf([[.865,.70,.018,.01,2.4],[.80,.725,.085,.036,2.8,.8],[.69,.765,.15,.07,3,.7],[.54,.80,.198,.105,3.1,.64],[.38,.815,.208,.115,3.1,.62],[.22,.80,.165,.075,2.8,.7]]);add(no.mesh(26,26),paint);side(no,blk,.16,.48,[-20,-6],[24,30],.003);side(no,lampM,.20,.42,[0,10],[14,22],.007);side(no,acc,.42,.98,[34,30],[52,56],.004);add(no.patch(.08,.24,-125,-55,.004),blk);
      const hu=surf([[.60,.735,.14,.03,3,1,.9],[.5,.68,.188,.09,3.2,1,.85],[.40,.60,.214,.18,3.6,.96,.8],[.26,.53,.222,.245,3.8,.94,.62],[.08,.46,.212,.24,3.8,.92,.5],[-.1,.375,.165,.165,3.4,.9,.55],[-.27,.31,.085,.07,2.8]]);add(hu.mesh(28,28),paint);
      side(hu,blk,.40,.62,[14,2],[40,24],.004);side(hu,acc,.12,.97,[-34,-60],[-22,-44],.004);side(hu,acc,.16,.8,[-52,-72],[-46,-64],.004);{const d=decal('136','#ffffff',sp.acc);add(hu.patch(.26,.56,-22,8,.007,8,8,1),d);add(hu.patch(.26,.56,202,172,.007,8,8,-1),d)}
      const ws=surf([[.31,.93,.115,.185,2.3,.8],[.45,.925,.135,.165,2.3,.8],[.6,.875,.115,.115,2.3,.8],[.7,.83,.07,.065,2.3,.8]]);add(ws.patch(0,1,28,152,0,14,14),glass,body);LR(x=>{const g=surf([[.7,.72,.03,.004,3],[.6,.72,.045,.005,3]],{x:x*.21});add(g.mesh(4,10),acc)});
      bx(.13,.06,.02,blk,0,.965,.44,steer).rotation.x=-.7;bx(.1,.045,.004,glass,0,.972,.432,steer).rotation.x=-.7;
      const tk=surf([[.27,.85,.11,.06,2.6,.8],[.17,.9,.16,.1,2.7,.75],[.03,.905,.165,.108,2.7,.72],[-.08,.86,.125,.085,2.6,.75],[-.15,.80,.08,.04,2.5]]);add(tk.mesh(22,22),paint);add(tk.patch(.45,1,62,118,.004),blk);side(tk,acc,.1,.62,[14,22],[30,34],.004);cy(.035,.012,met,0,1.012,.12).rotation.z=PI/2;
      add(surf([[-.1,.795,.09,.022,3],[-.22,.80,.135,.032,3],[-.36,.825,.12,.03,3],[-.42,.85,.08,.02,3]]).mesh(14,16),seat);
      const tl=surf([[-.28,.79,.115,.04,2.8],[-.42,.84,.12,.062,2.8,.8],[-.6,.905,.105,.062,2.7,.75],[-.78,.955,.075,.042,2.6,.75],[-.92,.985,.035,.014,2.4]]);add(tl.mesh(22,20),paint);add(tl.patch(.3,.9,58,122,.004),acc);side(tl,acc,.2,.9,[-16,-8],[4,10],.004);add(tl.patch(.8,.985,-140,-40,.006),blk);add(surf([[-.86,.945,.06,.012,3],[-.925,.965,.045,.012,3]]).mesh(6,12),tailM);
      bar([.115,.93,.4],[.27,.915,.38],.014,.014,blk,steer);bar([-.115,.93,.4],[-.27,.915,.38],.014,.014,blk,steer);hand(.27,.92,.38);hand(-.27,.92,.38);
      J={hip:V(0,.9,-.36),chest:V(0,1.2,.04),hand:V(.27,.92,.38),foot:V(.17,.45,-.4),knee:V(.24,.72,.02),head:V(0,1.38,.24)}}
    else{
      const hl=surf([[.485,.80,.05,.02,2.6,1,.8],[.55,.86,.1,.045,2.8,1,.75],[.575,.94,.108,.05,2.8,1,.72],[.54,1.02,.09,.035,2.6,1,.75],[.49,1.09,.05,.012,2.5]],{s:1});add(hl.mesh(20,22),paint,steer);add(hl.patch(.16,.62,-152,-28,.004),blk,steer);side(hl,lampM,.40,.50,[-84,-78],[-38,-46],.008,steer);add(hl.patch(.27,.31,-128,-52,.008),lampM,steer);
      bx(.12,.07,.02,blk,0,1.06,.42,steer).rotation.x=-.8;bx(.1,.055,.004,glass,0,1.068,.411,steer).rotation.x=-.8;ind(.17,.86,.47,steer);ind(-.17,.86,.47,steer);
      const tk=surf([[.36,.80,.07,.05,2.6,.8],[.27,.865,.155,.098,2.8,.72],[.12,.905,.172,.118,2.8,.7],[-.02,.87,.135,.1,2.7,.75],[-.14,.79,.08,.045,2.5]]);add(tk.mesh(24,24),paint);side(tk,acc,.18,.72,[4,20],[18,30],.004);{const d=decal('136','#ffffff','rgba(0,0,0,0)');add(tk.patch(.24,.56,-26,2,.006,8,8,1),d);add(tk.patch(.24,.56,206,178,.006,8,8,-1),d)}add(tk.patch(.72,1,55,125,.004),blk);cy(.035,.014,met,0,1.025,.14).rotation.z=PI/2;
      LR(x=>{const s=surf([[.47,.60,.006,.02,3],[.4,.67,.026,.075,3],[.24,.725,.034,.082,3],[.06,.755,.012,.035,3]],{x:x*.15});add(s.mesh(14,14),acc);add(s.patch(.2,.62,x>0?-20:160,x>0?20:200,.004),blk)});
      add(surf([[-.08,.795,.08,.025,3],[-.2,.80,.135,.04,3],[-.38,.812,.135,.042,3],[-.48,.85,.115,.04,3],[-.64,.885,.095,.034,3],[-.74,.89,.055,.018,2.6]]).mesh(22,18),seat);
      const tl=surf([[-.2,.735,.1,.04,2.8],[-.4,.765,.115,.05,2.8],[-.6,.82,.095,.05,2.7],[-.78,.87,.065,.036,2.6],[-.88,.895,.035,.014,2.4]]);add(tl.mesh(20,18),paint);side(tl,acc,.25,.85,[-10,2],[8,16],.004);add(surf([[-.83,.878,.055,.018,3],[-.89,.89,.045,.014,3]]).mesh(6,12),tailM);LR(x=>add(pipe([[x*.1,.85,-.5],[x*.12,.88,-.62],[x*.08,.91,-.8]],.01,6,10),blk));
      add(pipe([[-.33,1.085,.33],[-.2,1.09,.35],[-.09,1.02,.4],[.09,1.02,.4],[.2,1.09,.35],[.33,1.085,.33]],.013,7,26),met,steer);hand(.34,1.08,.34);hand(-.34,1.08,.34);
      J={hip:V(0,.9,-.34),chest:V(0,1.32,-.08),hand:V(.34,1.08,.34),foot:V(.17,.43,-.24),knee:V(.23,.76,.08),head:V(0,1.56,.06)}}}
  if(!ghost){const p=new THREE.Mesh(new THREE.PlaneGeometry(.23,.115),World.fog(new THREE.MeshLambertMaterial({map:Tex.plate(skin.plate||sp.plate[0],sp.plate[1],sp.plate[2]),emissive:'#222'})));p.position.set(0,sc?.565:.63,sc?-.95:-.995);p.rotation.set(sc?.38:.25,PI,0,'YXZ');body.add(p)}
  /* ---------- 騎士 ---------- */
  const rider=new THREE.Group();body.add(rider);const av=World.photo&&avatar(sport?'rider10':'rider18');let avBody=null;const jac=mk(sc?'#2f3b4a':street?'#26292e':'#b71f24',.62,.05),jac2=mk(sport?'#efefec':'#d9a528',.55,.05),pant=mk(sport?'#191a1d':'#20242b',.78,0),glove=mk('#111215',.7,0),helm=mk(hm?hm.color:street?'#e0762a':'#f2f2ef',hm?hm.rough:.16,hm?hm.metal:.1,{envMapIntensity:1}),visor=mk('#0a0d12',.05,.6,{envMapIntensity:1.2}),M={jac,jac2,pant,glove,helm,visor,blk};
  const up=new THREE.Group();up.position.copy(J.hip);rider.add(up);const L=p=>p.clone().sub(J.hip),chest=L(J.chest),cl=chest.length(),cu=chest.clone().normalize(),at=t=>[cu.z*cl*t,cu.y*cl*t]; // 沿脊椎的位置
  const put=(g,m,p)=>{const q=new THREE.Mesh(g,m);q.castShadow=!ghost&&!m.map&&m!==glove&&m!==jac2;p.add(q);return q},ball=(r,m,x,y,z,p,a=1,b=1,c=1)=>{const q=put(new THREE.SphereGeometry(r,14,10),m,p);q.position.set(x,y,z);q.scale.set(a,b,c);return q};
  if(!av){const to=surf([[...at(-.14),.135,.1,2.4],[...at(.08),.155,.115,2.5],[...at(.36),.152,.112,2.5],[...at(.68),.178,.122,2.6],[...at(.95),.2,.118,2.6],[...at(1.1),.165,.092,2.5],[...at(1.22),.075,.062,2.2]],{s:1});
  put(to.mesh(30,26),jac,up);put(to.patch(sport?.34:.40,sport?.72:.80,40,140,.005,10,12),std({map:tx('back'+type,()=>Tex.back(sport?'#efefec':'#d9a528')),transparent:true,roughness:.6}),up);
  for(const a of[[-8,14],[166,188]])put(to.patch(.05,.8,a[0],a[1],.004,14,3),jac2,up);put(to.patch(.02,.13,0,360,.006,3,26),blk,up);put(to.patch(.88,.98,0,360,.01,3,22),blk,up);if(sport)ball(.075,jac,0,chest.y+.075,chest.z-.085,up,.9,.6,1.3)}
  const arms=new THREE.Group();up.add(arms);
  if(!av)for(const x of[-1,1]){const sh=chest.clone().add(V(x*.185,.0,.0)),ha=L(V(x*J.hand.x,J.hand.y+.03,J.hand.z-.01)),el=sh.clone().lerp(ha,.5).add(V(x*.09,-.07,-.05)),wri=el.clone().lerp(ha,.8);
    ball(.085,jac,sh.x,sh.y,sh.z,arms,1,1,1);ball(.07,jac2,sh.x+x*.035,sh.y+.03,sh.z,arms,.75,.75,1);limb(sh,el,.072,.056,jac,arms);limb(el,wri,.056,.042,jac,arms);ball(.05,blk,el.x+x*.012,el.y-.012,el.z-.02,arms,.9,1,.9);limb(el.clone().lerp(ha,.68),el.clone().lerp(ha,.84),.046,.043,blk,arms);
    ball(.043,glove,ha.x,ha.y-.004,ha.z,arms,1.15,.75,1.15);for(let i=0;i<4;i++){const fx=ha.x+(i-1.5)*.021;limb(V(fx,ha.y+.008,ha.z+.025),V(fx,ha.y-.03,ha.z+.045),.0115,.0105,glove,arms,6);limb(V(fx,ha.y-.03,ha.z+.045),V(fx,ha.y-.05,ha.z+.018),.0105,.01,glove,arms,6)}limb(V(ha.x-x*.03,ha.y-.01,ha.z-.012),V(ha.x-x*.045,ha.y-.045,ha.z+.02),.013,.011,glove,arms,6);
    const hp=V(x*.095,J.hip.y-.005,J.hip.z+.02),kn=V(x*J.knee.x,J.knee.y,J.knee.z),ft=V(x*J.foot.x,J.foot.y,J.foot.z);limb(hp,kn,.102,.07,pant,rider,12);limb(kn,ft,.068,.048,pant,rider,12);ball(.058,blk,kn.x,kn.y+.004,kn.z+.026,rider,.92,1.2,.9);const sm=kn.clone().lerp(ft,.4);limb(kn.clone().lerp(ft,.52),ft,.072,.06,glove,rider,12);
    const bt=surf([[ft.z-.085,ft.y-.03,.03,.035,2.6],[ft.z-.03,ft.y-.03,.042,.048,2.6],[ft.z+.05,ft.y-.042,.044,.036,2.8],[ft.z+.125,ft.y-.052,.04,.026,2.8],[ft.z+.165,ft.y-.056,.02,.014,2.4]],{x:ft.x});put(bt.mesh(14,14),glove,rider);const so=surf([[ft.z-.09,ft.y-.072,.032,.009,4],[ft.z+.05,ft.y-.08,.045,.009,4],[ft.z+.165,ft.y-.074,.025,.007,3]],{x:ft.x});put(so.mesh(6,10),blk,rider)}
  if(!av)put(surf([[J.hip.z-.09,J.hip.y-.02,.12,.07,2.4],[J.hip.z+.02,J.hip.y,.155,.095,2.4],[J.hip.z+.12,J.hip.y-.005,.12,.07,2.4]]).mesh(10,18),pant,rider);
  const head=new THREE.Group();const hp=L(J.head);head.position.copy(hp);up.add(head);helmet(head,M,0,0,!ghost).userData.static=1;
  if(!av)limb(chest.clone().addScaledVector(cu,.05),hp.clone().add(V(0,-.09,-.01)),.06,.055,glove,up);
  else{const h=av.log[type].head;head.position.copy(L(V(h[0],h[1]+(sport?.065:.085),h[2]+(sport?.065:.03))));const mt=std({map:av.map,vertexColors:true,color:'#ffffff',roughness:.82,metalness:0,envMapIntensity:.45}),sk=new THREE.Skeleton([rider,up],[new THREE.Matrix4(),new THREE.Matrix4().makeTranslation(-J.hip.x,-J.hip.y,-J.hip.z)]);
    for(const part of['body','arms']){const g=avGeo(av,type,part,skin.jacket||(sport?'#ffffff':street?'#8d8f98':'#c9ccd6')),si=new Uint16Array(av.N*4),sw=new Float32Array(av.N*4);for(let i=0;i<av.N;i++){si[i*4+1]=1;sw[i*4]=1-av.w[i];sw[i*4+1]=av.w[i]}g.setAttribute('skinIndex',new THREE.BufferAttribute(si,4));g.setAttribute('skinWeight',new THREE.BufferAttribute(sw,4));const q=new THREE.SkinnedMesh(g,mt);q.bind(sk,new THREE.Matrix4());q.frustumCulled=false;q.castShadow=!ghost;rider.add(q);if(part==='body')avBody=q}}
  for(const g of[steer,fw,rw,body,rider,up,arms,head])merge(g);if(PH)K.bakeAO(root,type+(av?'a':''));
  return{av:av?{a:av,mat:avBody.material,jk:skin.jacket||(sport?'#ffffff':street?'#8d8f98':'#c9ccd6')}:null,avBody,mats:M,root,lean,body,steer,fw,rw,wr,rider,up,arms,head,lampM,tailM,J,spec:sp,type,mirrorAt:mAt,lampAt:sc?V(0,.70,.58):sport?V(0,.77,.80):V(0,.94,.64),eye:J.head.clone().add(V(0,.03,.1))}};
/* 套用姿態 */
K.pose=function(b,st,dt){b.root.position.set(st.x,st.y,st.z);b.root.rotation.set(-st.slope,st.h+(st.yaw||0),0);
  b.lean.rotation.z=st.lean;b.body.rotation.x=st.pitch||0;b.body.position.y=-(Math.abs(st.pitch||0))*.12+(st.bump||0);
  b.steer.rotation.y=clamp(-(st.lean)*.16-(st.steerVis||0)*.18,-.4,.4);const w=st.v/b.wr*dt;b.fw.rotation.x+=w;b.rw.rotation.x+=w;
  const hang=b.type==='sport'?.4:b.type==='street'?.28:.16;b.up.rotation.z=lerp(b.up.rotation.z,st.lean*hang,Math.min(1,dt*7));b.up.position.x=lerp(b.up.position.x,b.J.hip.x-st.lean*(b.type==='sport'?.13:.05),Math.min(1,dt*7));b.head.rotation.z=-st.lean*.55;b.head.rotation.y=-st.lean*.35;
  b.up.rotation.x=lerp(b.up.rotation.x,b.type==='scooter'?0:clamp(st.v/60,0,.35)*.5-(st.brk||0)*.12,Math.min(1,dt*4));
  b.tailM.color.set(st.brk>.05?'#ff2a1c':st.lit===false?'#3d0d0b':'#8a120e')};
/* ---------- 摔車時飛出去的騎士 ---------- */
K.dummy=function(b){const M=b.mats,root=new THREE.Group(),roll=new THREE.Group();root.rotation.order='YXZ';root.add(roll);
  if(b.av){const a=b.av.a,g=avGeo(a,'air1','all',b.av.jk,true),m=new THREE.Mesh(g,b.av.mat);m.castShadow=true;m.frustumCulled=false;roll.add(m);const hd=new THREE.Group();roll.add(hd);helmet(hd,M,0,0).userData.static=1;merge(hd);return{root,roll,av:a,g,hd,mix:[1,0,0],o:{i:0}}}
  const ball=(r,m,x,y,z,p,sx=1,sy=1,sz=1)=>{const q=new THREE.Mesh(new THREE.SphereGeometry(r,14,10),m);q.position.set(x,y,z);q.scale.set(sx,sy,sz);q.castShadow=true;p.add(q)};
  limb(V(0,0,0),V(0,.48,0),.15,.185,M.jac,roll).scale.set(1.1,1,.8);limb(V(0,.14,-.03),V(0,.44,-.045),.1,.135,M.jac2,roll).scale.set(.85,1,1.05);
  helmet(roll,M,.76,.01);
  const joint=(x,y,l1,l2,r0,r1,r2,m,foot)=>{const a=new THREE.Group(),e=new THREE.Group();a.position.set(x,y,0);roll.add(a);limb(V(0,0,0),V(0,-l1,0),r0,r1,m,a);e.position.y=-l1;a.add(e);limb(V(0,0,0),V(0,-l2,0),r1,r2,m,e);foot?ball(.062,M.glove,0,-l2-.03,.05,e,.85,.8,1.8):ball(.05,M.glove,0,-l2-.03,0,e,1,1.3,1);return{a,e,x:Math.sign(x)}};
  return{root,roll,arms:[-1,1].map(x=>joint(x*.21,.45,.27,.25,.066,.052,.04,M.jac)),legs:[-1,1].map(x=>joint(x*.1,0,.42,.4,.095,.066,.046,M.pant,1)),o:{i:0}}};
const _q=new THREE.Vector3();
/* 起飛：hard = 撞上東西（往前翻），否則是滑倒（跟著車滑出去） */
K.throwDummy=function(D,p,hard){const v=p.crash.v,s=p.crash.side,f=hard?.62:.88,sx=-Math.cos(p.h)*s,sz=Math.sin(p.h)*s;const out=hard?.6:1.6;
  Object.assign(D,{x:p.x,y:p.y+.95,z:p.z,vx:Math.sin(p.h)*v*f+sx*out,vz:Math.cos(p.h)*v*f+sz*out,vy:hard?Math.min(5.2,2.2+v*.14):1.1,yaw:p.h,phi:hard?.4:.15,w:hard?Math.min(6.5,3+v*.18):2.4,rho:0,lean:p.lean,t:0,gr:false,side:s});D.o.i=p.i;K.stepDummy(D,0)};
K.stepDummy=function(D,dt,top=0){D.t+=dt;D.vy-=G*dt;D.x+=D.vx*dt;D.y+=D.vy*dt;D.z+=D.vz*dt;let sp=Math.hypot(D.vx,D.vz);
  const o=T.project(D.x,D.z,D.o.i,D.o),t=T.side[o.d>0?1:0][clamp(o.i,0,T.n-1)],lim=t===3?4.2:t?4.45:5.8;
  if(Math.abs(o.d)>lim){T.pos(o.s,lim*Math.sign(o.d),0,_q);o.d=lim*Math.sign(o.d);D.x=_q.x;D.z=_q.z;const h=T.at(o.s,D.a||(D.a={})).h,al=D.vx*Math.sin(h)+D.vz*Math.cos(h);D.vx=Math.sin(h)*al*.8;D.vz=Math.cos(h)*al*.8} // 撞到護欄：只剩沿路方向的速度
  D.s=o.s;D.d=o.d;const road=T.pos(o.s,o.d,0,_q).y-Math.max(0,Math.abs(o.d)-4.7)*.3,gy=road+top,minH=.16+.66*Math.abs(Math.cos(D.phi));
  if(D.y<=gy+minH){if(D.vy<-1.6){D.vy*=-.24;D.w*=.6}else D.vy=0;D.y=gy+minH;D.gr=true}
  if(D.gr){const k=Math.max(0,1-(top?1:7+sp*.1)*dt/Math.max(sp,.01));D.vx*=k;D.vz*=k;sp*=k;const to=Math.max(0,Math.round((D.phi-Math.PI/2)/Math.PI+.1))*Math.PI+Math.PI/2;D.phi=lerp(D.phi,to,1-Math.exp(-dt*7));
    if(sp>1.2)D.rho+=Math.min(5,sp*.55)*D.side*dt;else D.rho=lerp(D.rho,Math.round(D.rho/Math.PI)*Math.PI,1-Math.exp(-dt*6))}else D.phi+=D.w*dt;
  D.lean=lerp(D.lean,0,1-Math.exp(-dt*5));D.v=sp;D.root.position.set(D.x,D.y,D.z);D.root.rotation.set(D.phi,D.yaw,D.lean);D.roll.rotation.y=D.rho;
  const f=Math.min(1,sp/8),T_=D.t*9,q=1-Math.exp(-dt*(dt?10:0)||-9);
  if(D.av){ // 三個姿勢依翻滾狀態混合，落地後攤平
    const s=.5+.5*Math.sin(T_*.75),w=[s*f,(1-s)*f,1-f],P=['air1','air2','lie'].map(k=>D.av.P[k]);for(let i=0;i<3;i++)D.mix[i]=lerp(D.mix[i],w[i],q);const[a,b,c]=D.mix,p=D.g.attributes.position.array,n=D.g.attributes.normal.array;for(let i=0;i<p.length;i++){p[i]=P[0].p[i]*a+P[1].p[i]*b+P[2].p[i]*c;n[i]=P[0].n[i]*a+P[1].n[i]*b+P[2].n[i]*c}D.g.attributes.position.needsUpdate=D.g.attributes.normal.needsUpdate=true;const L=['air1','air2','lie'].map(k=>D.av.log[k].head);D.hd.position.set(0,L[0][1]*a+L[1][1]*b+L[2][1]*c+.085,L[0][2]*a+L[1][2]*b+L[2][2]*c+.03);return}
  D.arms.forEach((a,i)=>{const z=a.x*(1.25+.5*f*Math.sin(T_+i*2)),x=-.5*f+.7*f*Math.sin(T_*.8+i*2.4);a.a.rotation.z=lerp(a.a.rotation.z,z,q);a.a.rotation.x=lerp(a.a.rotation.x,x,q);a.e.rotation.x=-.35-.4*f*(1+Math.sin(T_+i))});
  D.legs.forEach((a,i)=>{a.a.rotation.z=lerp(a.a.rotation.z,a.x*(.2+.12*f),q);a.a.rotation.x=lerp(a.a.rotation.x,f*.6*Math.sin(T_*.7+i*2.6)-.12,q);a.e.rotation.x=.25+.5*f*(1+Math.sin(T_*.9+i*1.7))})};
})();
