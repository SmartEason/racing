/* 全部貼圖皆以 canvas 程式產生 */
(function(){
const X=window.Tex={};const rng=Track.rng;
const FONT='"Noto Sans TC","PingFang TC","Microsoft JhengHei","Heiti TC",sans-serif';X.FONT=FONT;
function cv(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d')]}
function tex(c,o={}){const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=o.an||4;if(o.rep)t.wrapS=t.wrapT=THREE.RepeatWrapping;return t}
X.cv=cv;X.tex=tex;
function speckle(g,w,h,amt,seed){const im=g.getImageData(0,0,w,h),d=im.data,r=rng(seed);for(let i=0;i<d.length;i+=4){const n=(r()-.5)*amt;d[i]+=n;d[i+1]+=n;d[i+2]+=n}g.putImageData(im,0,0)}
function blobs(g,w,h,n,seed,rad,col){const r=rng(seed);for(let i=0;i<n;i++){const x=r()*w,y=r()*h,q=rad*(.4+r());for(const ox of[-w,0,w])for(const oy of[-h,0,h]){if(x+ox<-q||x+ox>w+q||y+oy<-q||y+oy>h+q)continue;const G=g.createRadialGradient(x+ox,y+oy,0,x+ox,y+oy,q);const c=typeof col==='function'?col(r):col;G.addColorStop(0,c);G.addColorStop(1,c.replace(/[\d.]+\)$/,'0)'));g.fillStyle=G;g.fillRect(x+ox-q,y+oy-q,2*q,2*q)}}}
X.road=()=>{const W=512,H=1024,[c,g]=cv(W,H),m=W/9.4,r=rng(5);
  g.fillStyle='#5b5c5e';g.fillRect(0,0,W,H);
  blobs(g,W,H,60,3,90,()=>'rgba(40,41,44,.16)');blobs(g,W,H,40,4,70,()=>'rgba(150,148,140,.09)');
  // 輪跡帶
  for(const d of[-2.7,-1.1,1.1,2.7]){const x=(d+4.7)*m,G=g.createLinearGradient(x-26,0,x+26,0);G.addColorStop(0,'rgba(30,30,33,0)');G.addColorStop(.5,'rgba(30,30,33,.22)');G.addColorStop(1,'rgba(30,30,33,0)');g.fillStyle=G;g.fillRect(x-26,0,52,H)}
  // 補丁與裂縫
  for(let i=0;i<5;i++){g.fillStyle=`rgba(${r()>.5?'38,39,42':'108,107,103'},.32)`;g.fillRect(60+r()*300,r()*850,30+r()*90,50+r()*120)}
  g.lineCap='round';for(let i=0;i<9;i++){let x=60+r()*390,y=r()*H;g.strokeStyle='rgba(24,24,26,.6)';g.lineWidth=1+r()*1.6;g.beginPath();g.moveTo(x,y);for(let j=0;j<12;j++){x+=(r()-.5)*24;y+=r()*20;g.lineTo(x,y)}g.stroke()}
  // 混凝土路肩/水溝蓋
  for(const x0 of[0,W-.62*m]){g.fillStyle='#8d8b83';g.fillRect(x0,0,.62*m,H);for(let y=0;y<H;y+=64){g.fillStyle='rgba(40,40,36,.55)';g.fillRect(x0,y,.62*m,2)}}
  blobs(g,W,H,30,8,26,()=>'rgba(62,70,42,.18)');
  speckle(g,W,H,34,9);
  const line=(d,w,col)=>{g.fillStyle=col;g.fillRect((d+4.7)*m-w*m/2,0,w*m,H)};
  line(-3.82,.13,'rgba(232,232,226,.92)');line(3.82,.13,'rgba(232,232,226,.92)');line(-.13,.11,'rgba(236,178,32,.96)');line(.13,.11,'rgba(236,178,32,.96)');
  g.globalCompositeOperation='source-atop';for(let i=0;i<900;i++){g.fillStyle='rgba(84,84,86,.5)';g.fillRect(r()*W,r()*H,1+r()*3,1+r()*3)}
  return tex(c,{rep:1,an:12})};
X.ground=()=>{const[c,g]=cv(512,512);g.fillStyle='#9a9a8c';g.fillRect(0,0,512,512);blobs(g,512,512,160,11,46,r=>r()>.5?'rgba(60,66,38,.3)':'rgba(206,204,170,.22)');const r=rng(2);
  for(let i=0;i<5200;i++){const x=r()*512,y=r()*512;g.strokeStyle=r()>.5?'rgba(50,60,30,.35)':'rgba(222,222,180,.3)';g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*7,y-3-r()*7);g.stroke()}speckle(g,512,512,24,7);return tex(c,{rep:1})};
X.canopy=()=>{const[c,g]=cv(512,512);g.fillStyle='#55584a';g.fillRect(0,0,512,512);const r=rng(21);for(let i=0;i<1500;i++){const x=r()*512,y=r()*512,q=8+r()*14,l=80+r()*130|0;for(const ox of[-512,0,512])for(const oy of[-512,0,512]){const G=g.createRadialGradient(x+ox-q*.3,y+oy-q*.35,0,x+ox,y+oy,q);G.addColorStop(0,`rgba(${l+20},${l+24},${l},.95)`);G.addColorStop(.7,`rgba(${l*.6|0},${l*.63|0},${l*.5|0},.8)`);G.addColorStop(1,'rgba(20,24,16,0)');g.fillStyle=G;if(x+ox>-q&&x+ox<512+q&&y+oy>-q&&y+oy<512+q)g.fillRect(x+ox-q,y+oy-q,2*q,2*q)}}return tex(c,{rep:1})};
X.wall=kind=>{const[c,g]=cv(512,256),r=rng(kind+31);
  if(kind){g.fillStyle='#4b4a43';g.fillRect(0,0,512,256);for(let y=0;y<256;y+=32)for(let x=-20;x<512;x+=38){const l=105+r()*70|0,ox=(y/32%2)*19;for(const w of[0,512]){g.fillStyle=`rgb(${l},${l-3},${l-14})`;g.beginPath();g.ellipse(x+ox+w,y+16,17+r()*3,13+r()*3,r()*.6,0,7);g.fill()}}}
  else{g.fillStyle='#97958c';g.fillRect(0,0,512,256);for(let x=0;x<512;x+=128){g.fillStyle='rgba(50,50,46,.6)';g.fillRect(x,0,3,256)}for(let x=64;x<512;x+=128)for(const y of[90,180]){g.fillStyle='#2b2b28';g.beginPath();g.arc(x,y,5,0,7);g.fill();const G=g.createLinearGradient(0,y,0,y+80);G.addColorStop(0,'rgba(40,42,34,.7)');G.addColorStop(1,'rgba(40,42,34,0)');g.fillStyle=G;g.fillRect(x-6,y,12,80)}}
  for(let i=0;i<70;i++){const x=r()*512,h=30+r()*150,G=g.createLinearGradient(0,0,0,h);G.addColorStop(0,'rgba(38,46,24,.42)');G.addColorStop(1,'rgba(38,46,24,0)');g.fillStyle=G;g.fillRect(x,0,8+r()*26,h)}
  blobs(g,512,256,46,kind+50,34,()=>'rgba(74,92,42,.26)');speckle(g,512,256,26,kind+3);return tex(c,{rep:1})};
/* 樹葉圖集：上 7/8 為葉叢，下 1/8 為樹皮 */
function atlas(draw,bark,seed){const[c,g]=cv(256,256);g.clearRect(0,0,256,256);draw(g,rng(seed));g.clearRect(0,224,256,32);g.fillStyle=bark;g.fillRect(0,226,256,30);const r=rng(seed+1);for(let i=0;i<260;i++){g.fillStyle=r()>.5?'rgba(20,16,10,.35)':'rgba(230,220,190,.18)';g.fillRect(r()*256,226+r()*30,2+r()*14,1)}const t=tex(c);t.premultiplyAlpha=false;return t}
const leaf=(g,x,y,l,w,a,col)=>{g.save();g.translate(x,y);g.rotate(a);g.fillStyle=col;g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(l*.5,-w,l,0);g.quadraticCurveTo(l*.5,w,0,0);g.fill();g.restore()};
X.broad=()=>atlas((g,r)=>{for(let i=0;i<620;i++){const a=r()*6.28,q=Math.pow(r(),.6)*96,x=128+Math.cos(a)*q*1.12,y=112+Math.sin(a)*q*.96,l=.35+.65*(i/620);leaf(g,x,y,13+r()*13,4+r()*3,r()*6.28,`rgb(${70+l*96+r()*28|0},${84+l*106+r()*30|0},${34+l*48|0})`)}},'#6b5b47',41);
X.bamboo=()=>atlas((g,r)=>{for(let i=0;i<340;i++){const a=r()*6.28,q=Math.pow(r(),.65)*92,x=128+Math.cos(a)*q,y=106+Math.sin(a)*q*.9,l=.4+.6*i/340;leaf(g,x,y,22+r()*22,2.4+r()*1.6,.6+r()*2,`rgb(${104+l*82|0},${122+l*88+r()*18|0},${40+l*42|0})`)}},'#8f9a4a',43);
X.palm=()=>atlas((g,r)=>{ // 橫向羽狀葉
  g.strokeStyle='#8a9a45';g.lineWidth=4;g.beginPath();g.moveTo(0,112);g.lineTo(250,112);g.stroke();
  for(let x=8;x<248;x+=4.6){const l=88*Math.sin(Math.min(1,(x+24)/120)*1.57)*(1-Math.pow(x/262,3)*.7);for(const s of[-1,1])leaf(g,x,112,l*(.85+r()*.2),5,s*(1.05+r()*.18),`rgb(${72+r()*50|0},${108+r()*56|0},${44+r()*22|0})`)}},'#9b968a',45);
X.banana=()=>atlas((g,r)=>{leaf(g,2,112,250,96,0,'#86a548');g.strokeStyle='#cbd489';g.lineWidth=5;g.beginPath();g.moveTo(0,112);g.lineTo(240,112);g.stroke();for(let x=14;x<236;x+=7){for(const s of[-1,1]){g.strokeStyle='rgba(50,80,24,.45)';g.lineWidth=1.3;g.beginPath();g.moveTo(x,112);g.lineTo(x+20,112+s*70);g.stroke();if(r()>.82){g.save();g.globalCompositeOperation='destination-out';g.lineWidth=4;g.strokeStyle='#000';g.beginPath();g.moveTo(x+6,112+s*20);g.lineTo(x+26,112+s*100);g.stroke();g.restore()}}}},'#8c8a4c',47);
X.grass=()=>{const[c,g]=cv(256,256),r=rng(61);for(let i=0;i<150;i++){const x=128+(r()-.5)*150,h=90+r()*140,b=(x-128)*.9+(r()-.5)*60;const l=r();g.strokeStyle=`rgb(${96+l*90|0},${112+l*84|0},${44+l*46|0})`;g.lineWidth=2+r()*2.6;g.beginPath();g.moveTo(x*.6+51,256);g.quadraticCurveTo(x*.8+26,256-h*.7,x+b*.5,256-h);g.stroke()}
  for(let i=0;i<11;i++){const x=60+r()*136,h=200+r()*40;g.strokeStyle='rgba(190,180,130,.9)';g.lineWidth=1.6;g.beginPath();g.moveTo(128+(x-128)*.4,256);g.lineTo(x,256-h);g.stroke();for(let j=0;j<16;j++)leaf(g,x+(r()-.5)*4,256-h+j*3.4,14,2,1.2+r()*.8,'rgba(226,214,186,.75)')}return tex(c)};
/* 民宅立面 */
X.facade=v=>{const[c,g]=cv(256,512),r=rng(v+71);const base=['#c9c2b2','#b9a08a','#cfcac2','#a9b0ad','#bf8f7c'][v%5];g.fillStyle=base;g.fillRect(0,0,256,512);
  if(v%2)for(let y=0;y<512;y+=8){g.fillStyle='rgba(60,40,30,.14)';g.fillRect(0,y,256,1);}
  for(let f=0;f<3;f++){const y=40+f*128;g.fillStyle='rgba(50,45,40,.35)';g.fillRect(0,y+104,256,6);if(f<3){for(let i=0;i<2;i++){const x=24+i*116;g.fillStyle='#d7d9d6';g.fillRect(x-4,y-4,100,84);g.fillStyle=['#33434a','#2c3a40','#46565a'][r()*3|0];g.fillRect(x,y,92,76);g.fillStyle='rgba(190,214,220,.3)';g.fillRect(x+4,y+4,38,68);g.strokeStyle='rgba(225,228,226,.85)';g.lineWidth=2;for(let q=0;q<9;q++){g.beginPath();g.moveTo(x+q*11.5,y);g.lineTo(x+q*11.5,y+76);g.stroke()}g.beginPath();g.moveTo(x,y+38);g.lineTo(x+92,y+38);g.stroke()}
    if(r()>.4){g.fillStyle='#cfd1cd';g.fillRect(104,y+44,30,24);g.fillStyle='#777';g.beginPath();g.arc(118,y+56,9,0,7);g.fill()}}}
  // 一樓鐵捲門
  g.fillStyle='#8a8f90';g.fillRect(14,412,150,100);for(let y=412;y<512;y+=7){g.fillStyle='rgba(30,34,36,.35)';g.fillRect(14,y,150,2)}g.fillStyle='#4c3426';g.fillRect(184,420,54,92);
  for(let i=0;i<30;i++){const x=r()*256,h=60+r()*200,y=r()*200,G=g.createLinearGradient(0,y,0,y+h);G.addColorStop(0,'rgba(48,44,38,.22)');G.addColorStop(1,'rgba(48,44,38,0)');g.fillStyle=G;g.fillRect(x,y,3+r()*9,h)}speckle(g,256,512,14,v);return tex(c)};
X.tin=()=>{const[c,g]=cv(256,256);g.fillStyle='#b9bcba';g.fillRect(0,0,256,256);for(let x=0;x<256;x+=16){const G=g.createLinearGradient(x,0,x+16,0);G.addColorStop(0,'rgba(20,24,26,.35)');G.addColorStop(.5,'rgba(255,255,255,.25)');G.addColorStop(1,'rgba(20,24,26,.3)');g.fillStyle=G;g.fillRect(x,0,16,256)}const r=rng(5);for(let i=0;i<40;i++){g.fillStyle='rgba(120,62,30,.18)';g.fillRect(r()*256,r()*200,4+r()*14,20+r()*60)}return tex(c,{rep:1})};
/* 標誌 */
const box=(g,x,y,w,h,q)=>{g.beginPath();g.roundRect(x,y,w,h,q)};
X.chevron=()=>{const[c,g]=cv(128,128);g.fillStyle='#f4f3ee';g.fillRect(0,0,128,128);g.fillStyle='#c5201d';g.beginPath();g.moveTo(20,8);g.lineTo(62,8);g.lineTo(108,64);g.lineTo(62,120);g.lineTo(20,120);g.lineTo(66,64);g.fill();return tex(c)};
X.warn=kind=>{const[c,g]=cv(256,256);g.lineJoin='round';g.fillStyle='#f6f5ef';g.strokeStyle='#c5201d';g.lineWidth=26;g.beginPath();g.moveTo(128,28);g.lineTo(238,220);g.lineTo(18,220);g.closePath();g.stroke();g.fill();g.strokeStyle=g.fillStyle='#111';g.lineWidth=15;g.lineCap='butt';g.save();if(kind[0]==='L'){g.translate(256,0);g.scale(-1,1)}
  g.beginPath();if(kind[1]==='h'){g.moveTo(104,204);g.lineTo(104,134);g.bezierCurveTo(104,96,158,96,158,134);g.lineTo(158,158);g.stroke();g.beginPath();g.moveTo(158,190);g.lineTo(136,154);g.lineTo(180,154);g.fill()}
  else if(kind[1]==='s'){g.moveTo(108,206);g.bezierCurveTo(108,160,150,172,146,140);g.bezierCurveTo(142,116,120,122,122,98);g.stroke();g.beginPath();g.moveTo(124,72);g.lineTo(104,102);g.lineTo(144,102);g.fill()}
  else{g.moveTo(108,204);g.lineTo(108,160);g.quadraticCurveTo(110,132,140,122);g.stroke();g.beginPath();g.moveTo(172,112);g.lineTo(134,104);g.lineTo(146,142);g.fill()}g.restore();return tex(c)};
X.km=km=>{const[c,g]=cv(128,192);g.fillStyle='#f5f4ee';box(g,2,2,124,188,10);g.fill();g.strokeStyle='#161616';g.lineWidth=5;box(g,8,8,112,176,7);g.stroke();g.fillStyle='#161616';g.textAlign='center';g.font='900 52px '+FONT;g.fillText('136',64,68);g.fillRect(16,84,96,4);g.font='900 66px '+FONT;g.fillText(km,64,154);g.font='700 20px '+FONT;g.fillText('公里',64,178);return tex(c)};
X.brown=(t,sub)=>{const[c,g]=cv(512,200);g.fillStyle='#6b3f1f';box(g,2,2,508,196,18);g.fill();g.strokeStyle='#fff';g.lineWidth=6;box(g,12,12,488,176,12);g.stroke();g.fillStyle='#fff';g.textAlign='center';let f=78;g.font=`800 ${f}px ${FONT}`;while(g.measureText(t).width>440)g.font=`800 ${f-=4}px ${FONT}`;g.fillText(t,256,sub?104:128);if(sub){g.font='600 38px '+FONT;g.fillText(sub,256,160)}return tex(c)};
X.bridge=t=>{const[c,g]=cv(96,320);g.fillStyle='#3a3b3a';g.fillRect(0,0,96,320);g.strokeStyle='#caa64c';g.lineWidth=4;g.strokeRect(8,8,80,304);g.fillStyle='#e3c469';g.textAlign='center';const a=[...t],q=Math.min(62,280/a.length);g.font=`900 ${q*.92}px ${FONT}`;a.forEach((ch,i)=>g.fillText(ch,48,24+(296-a.length*q)/2+q*(i+.78)));return tex(c)};
X.slow=()=>{const[c,g]=cv(128,256);g.clearRect(0,0,128,256);g.save();g.scale(1,2);g.fillStyle='#eceae2';g.textAlign='center';g.font='900 112px '+FONT;g.fillText('慢',64,104);g.restore();const r=rng(8);g.globalCompositeOperation='destination-out';for(let i=0;i<700;i++){g.fillStyle='rgba(0,0,0,.5)';g.fillRect(r()*128,r()*256,2,2)}return tex(c)};
X.banner=(t,sub,bg)=>{const[c,g]=cv(1024,192);g.fillStyle=bg||'#0f6b4a';g.fillRect(0,0,1024,192);g.fillStyle='#fff';g.fillRect(0,168,1024,8);g.textAlign='center';g.font='900 104px '+FONT;g.fillText(t,512,110);g.font='700 34px '+FONT;g.fillText(sub,512,154);return tex(c)};
X.glow=()=>{const[c,g]=cv(64,64);const G=g.createRadialGradient(32,32,0,32,32,32);G.addColorStop(0,'rgba(255,255,255,1)');G.addColorStop(.25,'rgba(255,255,255,.45)');G.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=G;g.fillRect(0,0,64,64);return tex(c)};
X.plate=(t,bg,fg)=>{const[c,g]=cv(256,128);g.fillStyle=bg;box(g,0,0,256,128,14);g.fill();g.strokeStyle=fg;g.lineWidth=5;box(g,6,6,244,116,10);g.stroke();g.fillStyle=fg;g.textAlign='center';let f=60;do g.font=`900 ${f}px "Arial Narrow",Arial,sans-serif`;while(g.measureText(t).width>222&&(f-=3)>20);g.fillText(t,128,86);return tex(c)};
})();
