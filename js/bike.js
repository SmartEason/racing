/* 機車規格 + 模型 + 騎士姿態（物理在 physics.js） */
(function(){
const K=window.Bike={};const T=Track,{clamp,lerp,sstep}=T;const G=9.81;
// mu 抓地力（煞車、加速），lat 過彎抓地力倍率（調小會推頭），lean 極限傾角（最多壓到這裡，不會因此摔車）；brake 煞車力道，bk 前輪煞車抓地倍率
// eng 引擎階段（動力照 K.ENG 的曲線），cd 風阻，lift 直線加速超過多少 m/s² 前輪會離地
// sus 避震 [前靜沉, 後靜沉, 前行程, 後行程]（公尺）：靜沉是騎士坐上去就壓掉的量，越大越軟
/* 白牌動力：原廠與引擎 1～3 階，平路油門到底的目標（秒、km/h）；b、x 是推力曲線，由 tools/fit_scooter.py 求出，改目標要重跑；up：上坡時補回多少重力（平路沒有作用） */
K.ENG=[{t80:7,t100:16.5,top:125,b:1.1403,x:3.0358},{t80:5.9,t100:15.8,top:135,b:.9067,x:4.1071,up:.25},{t80:4.5,t100:14.5,top:142,b:.7966,x:5.9202,up:.55},{t80:3.6,t100:12.5,top:150,b:.8165,x:7.6767,up:.7}];
K.SPECS={
 // 白牌：158 c.c. 水冷、16.3 匹（另有 0.5 匹電驅）、車重 123 公斤＋騎士 72 公斤；imu 有慣性感測器，彎道 ABS、彎道 TCS 介入更細
 scooter:{name:'白牌速克達',cc:'158 c.c.',plate:['MKR-1360','#f4f4f0','#111'],mass:195,power:12.35e3,top:125,eng:0,cd:.27,lift:5.2,sus:[.050,.050,.125,.115],imu:1,mu:1.02,lat:1.3,wf:.42,hl:.41,agile:1.25,brake:8.9,absk:.92,bk:1.04,lean:45,gears:0,idle:1700,red:9500,cyl:1,desc:'158 水冷、16 匹，有彎道 ABS 和 TCS',bars:[.40,.95,.72],body:'#352b58',acc:'#d3233c'},
 street:{name:'黃牌街車',cc:'400 c.c.',plate:['LGA-136','#f0c21c','#111'],mass:245,power:31e3,top:172,sus:[.044,.040,.130,.120],mu:1.12,lat:1.3,wf:.48,hl:.43,agile:1.0,brake:9.6,lean:45,gears:[2.9,2.05,1.6,1.32,1.12,.98],idle:1400,red:10800,cyl:2,desc:'出力均衡，136 的萬用解',bars:[.66,.78,.82],body:'#1f5fa8',acc:'#f2f2ee'},
 sport:{name:'紅牌仿賽',cc:'600 c.c.',plate:['ZR-0136','#c8231d','#fff'],mass:262,power:80e3,top:240,sus:[.035,.032,.120,.120],mu:1.2,lat:1.3,wf:.5,hl:.43,agile:.86,brake:13.4,bk:1.16,lean:45,gears:[2.6,2.0,1.65,1.42,1.26,1.13],idle:1500,red:14500,cyl:4,desc:'直線猛、極限高，出彎要溫柔',bars:[1,.62,1],body:'#c81f25',acc:'#16181c'}};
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
const coil=(a,b,R,r,turns)=>{const A=V(...a),B=V(...b),d=B.clone().sub(A),w=d.clone().normalize(),u=V(1,0,0).cross(w).normalize(),v=w.clone().cross(u),p=[];for(let i=0;i<=turns*8;i++){const t=i/(turns*8),q=t*turns*2*PI;p.push(A.clone().addScaledVector(d,t).addScaledVector(u,Math.cos(q)*R).addScaledVector(v,Math.sin(q)*R))}return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p),Math.round(turns*12),r,6,false)};
/* 多邊形鏡座：O 外框點，c 中心 */
K.pod=(O,c)=>{const P=[],N=O.length,I=[],R=[[-.012,1],[.008,1.03],[.024,.86],[.036,.5]];for(const[z,k]of R)for(const q of O)P.push(c.x+q[0]*k,c.y+q[1]*k,c.z+z);const fl=O[0][0]>0?1:0;for(let r=0;r<R.length-1;r++)for(let i=0;i<N;i++){const a=r*N+i,b=r*N+(i+1)%N,d=a+N,e=b+N;fl?I.push(a,d,b,b,d,e):I.push(a,b,d,b,e,d)}P.push(c.x,c.y,c.z+.038);const m=P.length/3-1,l=(R.length-1)*N;for(let i=0;i<N;i++)fl?I.push(l+i,m,l+(i+1)%N):I.push(l+i,l+(i+1)%N,m);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();return g};
K.dash=(v,r)=>{const t=TX.dash;if(t)Tex.dashNum(t,v,r)};K.dashS=q=>TX.dashS&&K.cluster.update(TX.dashS,q); // 白牌有自己的儀表（cluster.js）
K.surf=surf;K.pipe=pipe;K.limb=limb;
/* 繞車輪軸（X 軸）旋轉的斷面 [半徑, 橫向位置] */
const spin=(pr,seg=36)=>{const g=new THREE.LatheGeometry(pr.map(p=>new THREE.Vector2(p[0],p[1])),seg);g.rotateZ(-PI/2);return g};
const discGeo=(R,r)=>{const s=new THREE.Shape();s.absarc(0,0,R,0,2*PI);const h=new THREE.Path();h.absarc(0,0,r,0,2*PI);s.holes.push(h);for(let i=0;i<12;i++)for(const q of[.36,.7]){const a=(i+q)/12*2*PI,c=new THREE.Path();c.absarc(Math.cos(a)*lerp(r,R,q),Math.sin(a)*lerp(r,R,q),.0065,0,2*PI);s.holes.push(c)}const g=new THREE.ExtrudeGeometry(s,{depth:.005,bevelEnabled:false,curveSegments:5});g.translate(0,0,-.0025);g.rotateY(PI/2);return g};
const TX={},tx=(k,f)=>TX[k]||(TX[k]=f());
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
/* ---------- 三台車 ---------- */
K.build=function(type,ghost,skin={}){const sp=K.SPECS[type],root=new THREE.Group(),lean=new THREE.Group(),body=new THREE.Group();root.add(lean);lean.add(body);root.rotation.order='YXZ';
  const PH=World.photo&&!ghost;const std=(o,f)=>{const q=World.fog(new THREE.MeshStandardMaterial({envMap:World.env,envMapIntensity:.8,vertexColors:!!PH,...o}),f);if(ghost){q.transparent=true;q.opacity=.32;q.depthWrite=false}return q},mk=(c,r=.4,m=.1,o={},f)=>std({color:c,roughness:r,metalness:m,...o},f),gr=(s,k)=>PH?{grain:s,grainK:k}:undefined;
  const sc=type==='scooter',sport=type==='sport',street=type==='street',pt=skin.paint,hm=skin.helm;
  const paint=sc&&PH&&!skin.lo?World.fog(new THREE.MeshPhysicalMaterial({envMap:World.env,envMapIntensity:1,vertexColors:true,color:pt?pt.color:sp.body,roughness:pt?pt.rough:.34,metalness:pt?pt.metal:.55,clearcoat:pt&&pt.rough>.6?0:.9,clearcoatRoughness:.07}),pt?undefined:{flip:'.62,1.5,1.5'}):mk(pt?pt.color:sp.body,pt?pt.rough:sc?.3:.24,pt?pt.metal:sc?.5:.15,{envMapIntensity:1},sc&&!pt?{flip:'.62,1.5,1.5'}:undefined),acc=mk(sp.acc,.32,.1),blk=mk('#17191c',.62,.05,{},gr('520.',.07)),eng=mk('#3b3f43',.55,.6,{},gr('300.',.2)),met=mk('#a4aab0',.32,.88,{},gr('700.',.05)),disc=mk('#c4c8cc',.28,.9),glass=mk('#22303a',.06,.3,{transparent:true,opacity:.5,side:THREE.DoubleSide}),seat=mk('#1c1c1f',.8,0,{},gr('240.',.13)),gold=mk(street?'#c79a3a':'#c9a64a',.3,.8),spring=mk(sc?'#c9ccd0':sport?'#e0b51e':'#c0261d',.4,.3),mir=ghost?mk('#dfe9ee',.05,1):World.Mirror.bikeMat(),amber=mk('#e8800c',.25,.05,{emissive:'#5a2a00'});
  const tire=std({map:tx('tread',Tex.tread),color:'#ffffff',roughness:.92,metalness:0}),decal=(t,c1,c2)=>std({map:tx('n'+t+c1+c2,()=>Tex.number(t,c1,c2)),transparent:true,side:THREE.DoubleSide,roughness:.35,metalness:.1,polygonOffset:true,polygonOffsetFactor:-1});
  const lampM=new THREE.MeshBasicMaterial({color:'#fff6df'}),tailM=new THREE.MeshBasicMaterial({color:'#7a0f0c'});if(ghost){lampM.transparent=tailM.transparent=true;lampM.opacity=tailM.opacity=.3}
  const small=new Set([eng,met,seat,disc,glass,lampM,tailM,amber,mir,gold,spring]);
  const wr=sc?.2294:.305,fz=sc?.645:.72,rz=sc?-.645:-.68,headP=sc?V(0,.90,.33):V(0,.88,.42),steer=new THREE.Group();steer.position.copy(headP);body.add(steer);
  let part='';const mark=q=>{part=q},add=(g,m,p=body,x=0,y=0,z=0)=>{const q=new THREE.Mesh(g,m);if(p===body)q.userData.part=part;q.position.set(x,y,z);if(p===steer)q.position.sub(headP);q.castShadow=!ghost&&!small.has(m)&&!m.map;p.add(q);return q}; // steer 的零件一律用整車座標
  const bar=(a,b,r0,r1,m,p=body)=>{const q=limb(V(...a),V(...b),r0,r1,m,p,8);if(p===body)q.userData.part=part;if(p===steer)q.position.sub(headP);q.castShadow=!ghost&&!small.has(m);return q},bx=(w,h,d,m,x,y,z,p=body)=>add(new THREE.BoxGeometry(w,h,d),m,p,x,y,z),cy=(r,l,m,x,y,z,p=body,seg=18)=>{const g=new THREE.CylinderGeometry(r,r,l,seg);g.rotateZ(PI/2);return add(g,m,p,x,y,z)};
  const LR=f=>{f(1);f(-1)},side=(S,m,u0,u1,a0,a1,off,p)=>{const fl=q=>Array.isArray(q)?q.map(x=>180-x):180-q;add(S.patch(u0,u1,a0,a1,off),m,p);add(S.patch(u0,u1,fl(a1),fl(a0),off),m,p)};
  const WC={M:{acc,tire:std({map:tx('sctire',Tex.scTire),color:'#ffffff',roughness:.88,metalness:0})},mk,tx,spin,ghost,lo:skin.lo||ghost};
  /* 車輪：胎紋胎、中空輪框、Y 形輻條、打洞碟盤 */
  const wheel=(z,p,tw,front)=>{const g=new THREE.Group();g.position.set(0,sc&&!front?.2364:wr,z);p.add(g);if(sc)K.scWheel(WC,g,front,front?.2294:.2364,front?.056:.061);else K.moWheel(WC,g,front,wr,tw,sport);return g};
  const fw=wheel(fz-headP.z,steer,sc?.052:.060,true);fw.position.y=wr-headP.y;const rw=wheel(rz,body,sc?.060:sport?.090:.079,false);
  const mAt=V(0,1,.3);let tailT=null;
  let J;const ic={},icf=q=>ic[q]||(ic[q]=new THREE.MeshBasicMaterial({color:q}));
    const dm=(k,f)=>std({map:tx(k,f),transparent:true,side:THREE.DoubleSide,roughness:.4,metalness:.05,polygonOffset:true,polygonOffsetFactor:-1}),bm=(k,f)=>new THREE.MeshBasicMaterial({map:tx(k,f),side:THREE.DoubleSide,alphaTest:k==='dash'?.5:0,transparent:!!ghost,opacity:ghost?.32:1});
  if(sc){
    J={hip:V(0,.885,-.23),chest:V(0,1.37,-.10),hand:V(.255,1.038,.165),foot:V(.12,.365,.04),knee:V(.17,.76,.13),head:V(0,1.65,-.01)};
    K.scooter({mark,lo:skin.lo||ghost,headP,add,bar,surf,pipe,spin,coil,mk,gr,steer,body,mAt,eye:V(0,1.55,-.195),pipeM:mk('#5a5450',.38,.75),ic:icf,dec:{side:dm('dside',()=>Tex.mark('ROUTE 136',sp.acc)),tail:dm('dtail',()=>Tex.mark('136','#0d0e10','R',sp.acc)),abs:dm('dabs',Tex.absTag),lens:std({map:tx('lens',Tex.lens),side:THREE.DoubleSide,roughness:.12,metalness:.4})},M:{paint,acc,blk,eng,met,glass,seat,amber,lampM,tailM,mir,lens:mk('#b9c6d0',.03,.35,{envMapIntensity:1.6}),refl:mk('#c01a12',.2,.1),dash:K.cluster.mat(tx('dashS',K.cluster.tex),ghost),tail:tailT=bm('tail',Tex.tail)}})}
else{
    J=sport?{hip:V(0,.9,-.36),chest:V(0,1.2,.04),hand:V(.27,.92,.38),foot:V(.17,.45,-.4),knee:V(.24,.72,.02),head:V(0,1.38,.24)}:{hip:V(0,.9,-.34),chest:V(0,1.32,-.08),hand:V(.34,1.08,.34),foot:V(.17,.43,-.24),knee:V(.23,.76,.08),head:V(0,1.56,.06)};
    K.motor({mark,lo:skin.lo||ghost,add,bar,surf,pipe,coil,mk,gr,steer,body,mAt,eye:sport?V(0,1.40,.04):V(0,1.58,-.14),ic:icf,dec:dm('num'+type,()=>Tex.number('136','#ffffff',sport?'#16181c':'rgba(0,0,0,0)')),M:{paint,acc,blk,seat,amber,lampM,tailM,mir,refl:mk('#c01a12',.2,.1),dash:bm('dash',Tex.dash)}},sport)}
  if(!ghost){const p=new THREE.Mesh(new THREE.PlaneGeometry(.23,.115),World.fog(new THREE.MeshLambertMaterial({map:Tex.plate(skin.plate||sp.plate[0],sp.plate[1],sp.plate[2]),emissive:'#222'})));p.position.set(0,sc?.532:.63,sc?-.906:-.995);p.rotation.set(sc?-.44:.25,PI,0,'YXZ');body.add(p)}
  /* ---------- 騎士 ---------- */
  const rider=new THREE.Group();body.add(rider);const jkt=skin.jacket,jTex=World.photo&&jkt&&K.jacketTex(jkt.color,jkt.ink,jkt.text),av=World.photo&&!skin.lo&&K.avatar(jTex||sport?'rider10':'rider18');let avBody=null,rig=null,cloth=null;const jac=mk(sc?'#2f3b4a':street?'#26292e':'#b71f24',.62,.05),jac2=mk(sport?'#efefec':'#d9a528',.55,.05),pant=mk(sport?'#191a1d':'#20242b',.78,0),glove=mk('#111215',.7,0),helm=mk(hm?hm.color:street?'#e0762a':'#f2f2ef',hm?hm.rough:.16,hm?hm.metal:.1,{envMapIntensity:1}),visor=mk('#232a33',.045,.86,{envMapIntensity:1.5},{flip:sport?'2.6,1.5,.7':'.8,1.5,2.6'}),M={jac,jac2,pant,glove,helm,visor,blk,hacc:mk(skin.hacc||(sport?'#c81f25':'#23262b'),.2,.1),liner:mk('#141518',.95,0)};Object.defineProperty(M,'hStock',{value:!hm});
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
  const head=new THREE.Group();const hp=L(J.head);head.position.copy(hp);up.add(head);K.helmet(head,M,0,0,!ghost,skin.shell||'round').userData.static=1;
  if(!av)limb(chest.clone().addScaledVector(cu,.05),hp.clone().add(V(0,-.09,-.01)),.06,.055,glove,up);
  else{ // 真人網格＋骨架（js/rider.js）
    up.position.set(0,0,0);rig=new K.Rig(av).solve(K.riderPose(type)).attach(rider);K.headAt(rig,head);cloth={value:new THREE.Vector4(0,0,1,0)};
    const mt=World.fog(new THREE.MeshStandardMaterial({envMap:World.env,map:jTex||av.map,vertexColors:true,roughness:jTex?.56:.82,metalness:0,envMapIntensity:jTex?.6:.45,...(av.nm?{normalMap:av.nm,normalScale:new THREE.Vector2(1,1)}:{}),...(ghost?{transparent:true,opacity:.32,depthWrite:false}:{})}),{cloth});
    for(const part of['body','arms']){const q=K.avSkin(av,part,jTex||sport?'#ffffff':street?'#8d8f98':'#c9ccd6',mt,rig);q.castShadow=!ghost;rider.add(q);if(part==='body')avBody=q}}
  /* 避震：前叉下半段（含前輪、土除、卡鉗）沿前叉滑動；後搖臂（白牌是整組引擎）繞轉軸擺動；彈簧跟著伸縮 */
  const fork=new THREE.Group(),swing=new THREE.Group(),shock=new THREE.Group(),pv=sc?V(0,.350,-.170):V(0,.43,-.22),sA=sc?V(0,.598,-.592):V(0,.73,-.255),sB=sc?V(0,.223,-.717):V(0,.45,-.343),box=new THREE.Box3(),low=sc?.585:.665,dn=V(0,-1,0),d0=sB.clone().sub(sA);
  steer.add(fork);for(const q of[...steer.children]){if(q===fork)continue;if(q!==fw){q.updateMatrix();q.geometry.computeBoundingBox();const w=q.userData.low;if(w===0||!w&&box.copy(q.geometry.boundingBox).applyMatrix4(q.matrix).max.y+headP.y>low)continue}fork.add(q)}
  swing.position.copy(pv);shock.position.copy(sA);shock.quaternion.setFromUnitVectors(dn,d0.clone().normalize());body.add(swing,shock);for(const g of[swing,shock])g.updateMatrix();const inv={sw:swing.matrix.clone().invert(),sk:shock.matrix.clone().invert()};
  for(const q of[...body.children]){const k=q===rw?'sw':q.userData.part;if(!k||q===swing||q===shock)continue;q.updateMatrix();q.matrix.premultiply(inv[k]);q.matrix.decompose(q.position,q.quaternion,q.scale);(k==='sw'?swing:shock).add(q)}
  const sus={fork,swing,shock,pv,sA,l0:d0.length(),b0:sB.clone().sub(pv),ax:sc?V(0,.913,-.408):V(0,.888,-.46),fz};
  for(const g of[steer,fork,swing,shock,fw,rw,body,rider,up,arms,head])merge(g);if(PH)K.bakeAO(root,type+(av?'a':'')+(skin.lo?'l':''));
  if(!ghost)root.add(World.contact(sc?1.75:1.95,.62,1));
  return{rig,cloth,loose:jTex?1:sport?.12:.6,av:av?{a:av,mat:avBody.material,jk:jTex||sport?'#ffffff':street?'#8d8f98':'#c9ccd6'}:null,avBody,mats:M,root,lean,body,steer,sus,fw,rw,wr,rz,rider,up,arms,head,lampM,tailM,tailT,J,spec:sp,type,mirrorAt:mAt,shell:skin.shell||'round',fpAt:sc?V(0,1.55,-.195):V(0,J.head.y+.02,J.head.z-.2),lampAt:sc?V(0,.693,.75):sport?V(0,.77,.80):V(0,.94,.64),eye:J.head.clone().add(V(0,.03,.1))}};
/* 套用姿態 */
const _d=V(0,0,0),_x=V(1,0,0),_n=V(0,-1,0);
K.pose=function(b,st,dt){b.root.position.set(st.x,st.y,st.z);b.root.rotation.set(-st.slope,st.h+(st.yaw||0),0);
  b.lean.rotation.z=st.lean;
  {const S=b.sus,zf=st.zf||0,zr=st.zr||0,ph=(zf-zr)/(S.fz-b.rz);b.body.rotation.x=ph;b.body.position.y=b.rz*ph-zr+(st.bump||0); // 車身依前後壓縮量下沉、點頭；輪子留在地上
    if(zf!==S.f||zr!==S.r){S.f=zf;S.r=zr;S.fork.position.copy(S.ax).multiplyScalar(zf/S.ax.y);const a=zr/(S.pv.z-b.rz);S.swing.rotation.x=a;_d.copy(S.b0).applyAxisAngle(_x,a).add(S.pv).sub(S.sA);S.shock.scale.y=_d.length()/S.l0;S.shock.quaternion.setFromUnitVectors(_n,_d.normalize())}}
  b.steer.rotation.y=clamp(-(st.lean)*.16-(st.steerVis||0)*.18,-.4,.4);const w=st.v/b.wr*dt;b.fw.rotation.x+=w;b.rw.rotation.x+=w;
  if(st.wh>.001){const c=Math.cos(st.wh),s=Math.sin(st.wh);b.body.rotation.x-=st.wh;b.body.position.y+=b.wr-(b.wr*c+b.rz*s);b.body.position.z=b.rz-(b.rz*c-b.wr*s)}else b.body.position.z=0; // 孤輪：繞後輪軸抬起
  if(b.rider.visible)K.poseRider(b,st,dt);
  b.tailM.color.set(st.brk>.05?'#ff2a1c':st.lit===false?'#3d0d0b':'#8a120e');if(b.tailT)b.tailT.color.setScalar(st.brk>.05?1.35:st.lit===false?.34:.78)};
/* ---------- 摔車時飛出去的騎士 ---------- */
K.dummy=function(b){const M=b.mats,root=new THREE.Group(),roll=new THREE.Group();root.rotation.order='YXZ';root.add(roll);
  if(b.av){const a=b.av.a,F=K.freeRigs(a),rig=new K.Rig(a).mix(F,[1,0,0]).attach(roll),m=K.avSkin(a,'all',b.av.jk,b.av.mat,rig);m.castShadow=true;roll.add(m);const hd=new THREE.Group();roll.add(hd);if(b.hat)hd.add(b.hat());else{K.helmet(hd,M,0,0,true,b.shell).userData.static=1;merge(hd)}return{root,roll,av:a,rig,F,hd,cloth:b.cloth,mix:[1,0,0],o:{i:0}}}
  const ball=(r,m,x,y,z,p,sx=1,sy=1,sz=1)=>{const q=new THREE.Mesh(new THREE.SphereGeometry(r,14,10),m);q.position.set(x,y,z);q.scale.set(sx,sy,sz);q.castShadow=true;p.add(q)};
  limb(V(0,0,0),V(0,.48,0),.15,.185,M.jac,roll).scale.set(1.1,1,.8);limb(V(0,.14,-.03),V(0,.44,-.045),.1,.135,M.jac2,roll).scale.set(.85,1,1.05);
  if(b.hat){const h=b.hat();h.position.set(0,.76,.01);roll.add(h)}else K.helmet(roll,M,.76,.01,true,b.shell);
  const joint=(x,y,l1,l2,r0,r1,r2,m,foot)=>{const a=new THREE.Group(),e=new THREE.Group();a.position.set(x,y,0);roll.add(a);limb(V(0,0,0),V(0,-l1,0),r0,r1,m,a);e.position.y=-l1;a.add(e);limb(V(0,0,0),V(0,-l2,0),r1,r2,m,e);foot?ball(.062,M.glove,0,-l2-.03,.05,e,.85,.8,1.8):ball(.05,M.glove,0,-l2-.03,0,e,1,1.3,1);return{a,e,x:Math.sign(x)}};
  return{root,roll,arms:[-1,1].map(x=>joint(x*.21,.45,.27,.25,.066,.052,.04,M.jac)),legs:[-1,1].map(x=>joint(x*.1,0,.42,.4,.095,.066,.046,M.pant,1)),o:{i:0}}};
const _q=new THREE.Vector3();
/* 起飛：hard = 撞上東西（往前翻），否則是滑倒（跟著車滑出去） */
K.throwDummy=function(D,p,hard){const v=p.crash.v,s=p.crash.side,f=hard?.62:.88,sx=-Math.cos(p.h)*s,sz=Math.sin(p.h)*s;const out=hard?.6:1.6;
  Object.assign(D,{x:p.x,y:p.y+.95,z:p.z,vx:Math.sin(p.h)*v*f+sx*out,vz:Math.cos(p.h)*v*f+sz*out,vy:hard?Math.min(5.2,2.2+v*.14):1.1,yaw:p.h,phi:hard?.4:.15,w:hard?Math.min(6.5,3+v*.18):2.4,rho:0,lean:p.lean,t:0,gr:false,side:s});D.o.i=p.i;K.stepDummy(D,0)};
K.stepDummy=function(D,dt,top=0){D.t+=dt;D.vy-=G*dt;D.x+=D.vx*dt;D.y+=D.vy*dt;D.z+=D.vz*dt;let sp=Math.hypot(D.vx,D.vz);
  const o=T.project(D.x,D.z,D.o.i,D.o),dq=o.d>0?1:0,t=T.side[dq][T.sideI(o.s)],lim=t===3?4.2:t?4.45:Math.min(5.8,T.lim[dq][T.edgeI(o.s)]);
  if(Math.abs(o.d)>lim){o.x=D.x;o.z=D.z;T.shift(o,lim*Math.sign(o.d));D.x=o.x;D.z=o.z;const h=T.at(o.s,D.a||(D.a={})).h,al=D.vx*Math.sin(h)+D.vz*Math.cos(h);D.vx=Math.sin(h)*al*.8;D.vz=Math.cos(h)*al*.8} // 撞到護欄：只剩沿路方向的速度
  D.s=o.s;D.d=o.d;const road=T.pos(o.s,o.d,0,_q).y-Math.max(0,Math.abs(o.d)-4.7)*.3,gy=road+top,minH=.16+.66*Math.abs(Math.cos(D.phi));
  if(D.y<=gy+minH){if(D.vy<-1.6){D.vy*=-.24;D.w*=.6}else D.vy=0;D.y=gy+minH;D.gr=true}
  if(D.gr){const k=Math.max(0,1-(top?1:7+sp*.1)*dt/Math.max(sp,.01));D.vx*=k;D.vz*=k;sp*=k;const bk=D.bk||1,to=bk*(Math.max(0,Math.round((bk*D.phi-Math.PI/2)/Math.PI+.1))*Math.PI+Math.PI/2);D.phi=lerp(D.phi,to,1-Math.exp(-dt*7));
    if(sp>1.2)D.rho+=Math.min(5,sp*.55)*D.side*dt;else D.rho=lerp(D.rho,Math.round(D.rho/Math.PI)*Math.PI,1-Math.exp(-dt*6))}else D.phi+=D.w*dt;
  D.lean=lerp(D.lean,0,1-Math.exp(-dt*5));D.v=sp;D.root.position.set(D.x,D.y,D.z);D.root.rotation.set(D.phi,D.yaw,D.lean);D.roll.rotation.y=D.rho;
  const f=Math.min(1,sp/8),T_=D.t*9,q=1-Math.exp(-dt*(dt?10:0)||-9);
  if(D.av){ // 三個姿勢依翻滾狀態混合，落地後攤平
    const s=.5+.5*Math.sin(T_*.75),w=[s*f,(1-s)*f,1-f],_=0;for(let i=0;i<3;i++)D.mix[i]=lerp(D.mix[i],w[i],q);D.rig.mix(D.F,D.mix).push();K.headAt(D.rig,D.hd);if(D.cloth){const c=D.cloth.value;c.x=lerp(c.x,clamp(sp/20,0,1),q);c.y+=dt*(6+30*c.x)}return}
  D.arms.forEach((a,i)=>{const z=a.x*(1.25+.5*f*Math.sin(T_+i*2)),x=-.5*f+.7*f*Math.sin(T_*.8+i*2.4);a.a.rotation.z=lerp(a.a.rotation.z,z,q);a.a.rotation.x=lerp(a.a.rotation.x,x,q);a.e.rotation.x=-.35-.4*f*(1+Math.sin(T_+i))});
  D.legs.forEach((a,i)=>{a.a.rotation.z=lerp(a.a.rotation.z,a.x*(.2+.12*f),q);a.a.rotation.x=lerp(a.a.rotation.x,f*.6*Math.sin(T_*.7+i*2.6)-.12,q);a.e.rotation.x=.25+.5*f*(1+Math.sin(T_*.9+i*1.7))})};
})();
