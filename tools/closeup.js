/* 機車近照：closeup(['street','sport'],視角組)；bikeSize() 列出三角形與網格數 */
window.CU={all:[{a:1.57,L:3.2,h:.8,ty:.62},{a:.6,L:3.0,h:.95,ty:.62},{a:2.55,L:3.0,h:.95,ty:.62},{a:-1.57,L:3.2,h:.8,ty:.62}],near:[{a:1.15,L:1.7,h:.72,ty:.58,tz:.42},{a:1.75,L:1.6,h:.6,ty:.48,tz:.0},{a:2.1,L:1.7,h:.7,ty:.55,tz:-.5},{a:-1.75,L:1.7,h:.6,ty:.48,tz:-.15}],cock:[{a:3.14,L:1.0,h:1.45,ty:.98,tz:.35,fov:50},{a:.0,L:1.9,h:.95,ty:.75,tz:.5},{a:3.14,L:1.9,h:.95,ty:.72,tz:-.6},{a:.9,L:1.2,h:1.2,ty:.95,tz:.35}]};
window.closeup=(B,set='all',o={},cols)=>{const L=[];for(const b of B)for(const q of CU[set])L.push({bike:b,hang:0,...q,...o});studio(L,cols||4);if(o.norider)return;};
window.bikeSize=()=>['scooter','street','sport'].map(k=>{let t=0,m=0;const b=Bike.build(k,false,{});b.root.traverse(q=>{if(q.isMesh){m++;t+=(q.geometry.index?q.geometry.index.count:q.geometry.attributes.position.count)/3}});return k+' '+Math.round(t)+'三角形 '+m+'網格'}).join('、');
/* 安全帽近照：helm() */
window.helm=(o={})=>{const q=(b,a,s,h)=>({bike:b,hang:0,a,L:1.0,h:(b==='sport'?1.52:1.70)+(h||0),ty:b==='sport'?1.50:1.655,tz:b==='sport'?.12:-.10,skin:{...(o.skin||{}),shell:s}});studio([q('scooter',.6,'round'),q('scooter',1.57,'round'),q('scooter',2.6,'round',.1),q('sport',.6,'aero'),q('sport',1.57,'aero'),q('sport',2.6,'aero',.1)],3)};
/* 新安全帽各角度：helmR({color,acc}) */
window.helmR=(o={})=>{const q=(a,h,x={})=>({bike:'scooter',hang:0,a,L:.95,h:1.68+h,ty:1.655,tz:-.06,skin:{...Garage.skin('scooter'),shell:'round',...o},...x});studio([q(0,.02),q(.7,.1),q(1.57,.02),q(2.5,.15),q(3.14,.1),q(.35,.62)],3)};
