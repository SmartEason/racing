/* 撞倒測試：await knockTest('cyclist',-1,16) 讓玩家以 16 m/s 撞上對向腳踏車（dir=1 為同向），回傳兩邊的軌跡並每隔幾格拍照。shots 為拍照秒數 */
window.knockTest=async(k='cyclist',dir=-1,v=16,{s=12700,off=.25,shots=[.1,.35,.8,1.8,2.9],cam=null,w=480,h=300}={})=>{
  if(G.state!=='ride'||!G.phys||G.phys.s<100){G.S.course='sprint';await G.start()}G.busy=0;G.setAuto(false);const p=G.phys;Traffic.clear();G.S.traffic=false;for(let i=0;i<260&&G.state==='count';i++)G.frame(1/60);
  p.reset(s);p.v=v;const L=Traffic.list,T=Track;const c=Traffic.spawn(k,s+(dir<0?14:9)*p.dir,dir*p.dir);c.d=p.d+off;c.v=dir<0?5:4;const log=[],pics=[];let t=0,hit=-1,ms=0;const R=G.R,cv=document.createElement('canvas');cv.width=w*shots.length;cv.height=h;const x=cv.getContext('2d');let n=0;
  for(let i=0;i<60*8&&(hit<0||t<hit+Math.max(3.4,shots.at(-1)+.1));i++){const a=performance.now();c.d=hit<0?p.d+off:c.d;G.frame(1/60);const e=performance.now()-a;t+=1/60;if(hit<0&&p.crash){hit=t;ms=e}
    if(hit>=0){const u=t-hit;if(i%12===0)log.push([+u.toFixed(2),'玩家',+(p.s-s).toFixed(1),+p.d.toFixed(1),'車',+(c.s-s).toFixed(1),+c.d.toFixed(1),+c.g.position.y.toFixed(2),'騎士',c.rider?[+(c.rider.s-s).toFixed(1),+c.rider.d.toFixed(1),+(c.rider.y-Track.pos(c.rider.s,c.rider.d,0,new THREE.Vector3()).y).toFixed(2)]:'在車上']);
      if(n<shots.length&&u>=shots[n]){const C=G.cam,q=cam&&cam(c,p);if(q){C.position.copy(q[0]);C.up.set(0,1,0);C.lookAt(q[1]);C.updateMatrixWorld();R.render(G.scene,C)}x.drawImage(R.domElement,n*w,0,w,h);n++}}}
  window._kn=cv;return{撞擊時間:+hit.toFixed(2),撞擊那格毫秒:+ms.toFixed(1),log}};
