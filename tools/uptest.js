/* 起身測試：定速壓到 lean 度後放開（to=0）或反打（to=-1），回傳每 0.1 秒的傾角。upTest('scooter',36,0) */
window.upTest=(b,lean=36,to=0,v0=50,up)=>{const S=1/120,p=new Bike.Phys(b,S0,1,{});p.v=v0/3.6;p.locate=function(){this.s=S0;this.d=0;this.i=Math.round(S0/3)};const vt=p.v,o=[];let st=1,t=0,z=0;
 while(Math.abs(p.lean)*57.3<lean&&t<3){p.step({thr:0,brk:0,steer:1},S);p.v=vt;t+=S}
 for(let i=0;i<=180;i++){if(i%12===0)o.push((p.lean*57.3).toFixed(0));if(!z&&p.lean*57.3<2)z=i*S;st=st>0?Math.max(to,st-(to?8.8:6.4)*S):Math.max(to,st-4*S);p.step({thr:0,brk:0,steer:st,up},S);p.v=vt}
 return`${b} ${lean}°→${to} 回正${z.toFixed(2)}s｜${o.join(' ')}`};
