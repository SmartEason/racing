/* 外觀檢查：把多個角度拼成一張圖。
   sheet([{bike:'sport',a:.6,h:.9,L:2.6,lean:.4}, {s:12700,d:1.8,look:20,h:1.6}], 欄數)；close() 關閉 */
(()=>{let ov;const R=()=>G.R,cam=new THREE.PerspectiveCamera(42,1,.05,16000);
window.closeSheet=()=>{ov&&ov.remove();ov=null};
window.sheet=async(list,cols=2,w=1280,h=800)=>{G.busy=1;closeSheet();ov=document.createElement('canvas');ov.width=w;ov.height=h;ov.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:99999;background:#222';document.body.append(ov);const g=ov.getContext('2d'),rows=Math.ceil(list.length/cols),cw=w/cols|0,ch=h/rows|0,pr=R().getPixelRatio(),sz=R().getSize(new THREE.Vector2());
 R().setPixelRatio(1.6);R().setSize(cw,ch,false);cam.aspect=cw/ch;let i=0;const own=G.scene.children.filter(o=>o.userData.isBike);own.forEach(o=>o.visible=false);
 for(const q of list){let b=null;const f=new THREE.Vector3();cam.up.set(0,1,0);
  if(q.bike){const S=q.at||12712,p=Track.pos(S,q.d??1.6,0,new THREE.Vector3()),H=Track.at(S,{}).h;while(World.stream(p.x,p.z,30,p.x,p.z)>0);b=Bike.build(q.bike,false,q.skin||{});b.root.userData.isBike=1;if(q.norider)b.rider.visible=false;G.scene.add(b.root);Bike.pose(b,{x:p.x,y:p.y,z:p.z,h:H,yaw:0,lean:q.lean||0,slope:Math.atan(Track.at(S,{}).g),pitch:0,v:q.v||0,steerVis:q.steer||0,brk:q.brk||0,bump:0,hang:q.hang??Bike.hangOf(q.lean||0,q.lean||0,q.v??15)},3);const a=H+(q.a??.6),L=q.L||2.7;cam.fov=q.fov||42;cam.position.set(p.x+Math.sin(a)*L,p.y+(q.h??.9),p.z+Math.cos(a)*L);cam.lookAt(p.x,p.y+(q.ty??.72),p.z);f.copy(p)}
  else if(q.car){const S=q.at||12712,p=Track.pos(S,1.9,0,new THREE.Vector3()),H=Track.at(S,{}).h;while(World.stream(p.x,p.z,30,p.x,p.z)>0);b={root:Traffic.model(q.car,q.r??.3)};b.root.rotation.order='YXZ';b.root.position.copy(p);b.root.rotation.set(-Math.atan(Track.at(S,{}).g),H,0);G.scene.add(b.root);const a=H+(q.a??.6),L=q.L||5.5;cam.fov=q.fov||42;cam.position.set(p.x+Math.sin(a)*L,p.y+(q.h??1.5),p.z+Math.cos(a)*L);cam.lookAt(p.x,p.y+(q.ty??.8),p.z);f.copy(p)}
  else{const p=Track.pos(q.s,q.d??1.8,q.h??1.7,new THREE.Vector3());while(World.stream(p.x,p.z,30,p.x,p.z)>0);const t=Track.pos(q.s+(q.look??22),q.ld??q.d??1.8,q.th??1.2,new THREE.Vector3());cam.fov=q.fov||62;cam.position.copy(p);cam.lookAt(t);f.copy(p).lerp(t,.8)}
  cam.updateProjectionMatrix();World.update(cam,f,0);R().render(G.scene,cam);g.drawImage(R().domElement,(i%cols)*cw,(i/cols|0)*ch,cw-3,ch-3);i++;if(b){G.scene.remove(b.root)}}
 own.forEach(o=>o.visible=true);R().setPixelRatio(pr);R().setSize(sz.x,sz.y);return R().info.render};
})();
