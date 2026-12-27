"""把 OSM 路線 + Terrarium 高程轉成遊戲資料 js/data136.js
座標：x=東, z=南 (公尺)，原點為一江橋端。"""
import json,math,base64,zlib
import numpy as np
from PIL import Image
D='data/'
START=(24.133122,120.7361412); END=(24.0274037,120.8266363)
LA0,LO0=24.09,120.78
KY=110740.0; KX=111320*math.cos(math.radians(LA0))
def xz(la,lo): return ((lo-LO0)*KX, -(la-LA0)*KY)
W=[w for w in json.load(open(D+'osm136.json',encoding='utf8'))['elements']]
W=[w for w in W if w['geometry'][0]['lon']>120.735 and w['geometry'][-1]['lon']>120.735]
key=lambda p:(p['lat'],p['lon'])
adj={}
for w in W:
    g=w['geometry']
    adj.setdefault(key(g[0]),[]).append((w,1)); adj.setdefault(key(g[-1]),[]).append((w,-1))
cur=START; used=set(); pts=[]; tags=[]; bridges=[]; L=0
while cur!=END:
    c=[(w,d) for w,d in adj[cur] if w['id'] not in used and not(cur==START and '一江橋' not in w['tags'].get('name',''))]
    assert len(c)==1,(cur,[(w['id'],w['tags'].get('name')) for w,_ in c])
    w,d=c[0]; used.add(w['id']); g=w['geometry'][::d]
    a=len(pts)-1 if pts else 0
    for p in (g if not pts else g[1:]): pts.append(xz(p['lat'],p['lon']))
    if w['tags'].get('bridge'): bridges.append([w['tags']['name'],a,len(pts)-1])
    tags.append((w['tags']['name'],a)); cur=key(g[-1])
P=np.array(pts)
# --- 向心 Catmull-Rom 加密後等距重取樣 (3m)
def cr(P):
    out=[];idx=[]
    Q=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]])
    for i in range(1,len(Q)-2):
        p0,p1,p2,p3=Q[i-1:i+3]
        t=[0]
        for a,b in((p0,p1),(p1,p2),(p2,p3)): t.append(t[-1]+max(1e-3,np.linalg.norm(b-a))**.5)
        n=max(2,int(np.linalg.norm(p2-p1)/.75)); idx.append(len(out))
        for u in np.linspace(t[1],t[2],n,endpoint=False):
            A1=(t[1]-u)/(t[1]-t[0])*p0+(u-t[0])/(t[1]-t[0])*p1
            A2=(t[2]-u)/(t[2]-t[1])*p1+(u-t[1])/(t[2]-t[1])*p2
            A3=(t[3]-u)/(t[3]-t[2])*p2+(u-t[2])/(t[3]-t[2])*p3
            B1=(t[2]-u)/(t[2]-t[0])*A1+(u-t[0])/(t[2]-t[0])*A2
            B2=(t[3]-u)/(t[3]-t[1])*A2+(u-t[1])/(t[3]-t[1])*A3
            out.append((t[2]-u)/(t[2]-t[1])*B1+(u-t[1])/(t[2]-t[1])*B2)
    out.append(P[-1]); idx.append(len(out)-1)
    return np.array(out),idx
C,idx=cr(P)
cum=np.r_[0,np.cumsum(np.hypot(*np.diff(C,axis=0).T))]
STEP=3.0; n=int(cum[-1]/STEP)+1; S=np.arange(n)*STEP
R=np.c_[np.interp(S,cum,C[:,0]),np.interp(S,cum,C[:,1])]
def smooth(a,sig):
    r=int(sig*3)+1;k=np.exp(-.5*(np.arange(-r,r+1)/sig)**2);k/=k.sum()
    return np.convolve(np.pad(a,r,mode='edge'),k,'valid')
R=np.c_[smooth(R[:,0],1.6),smooth(R[:,1],1.6)]
s_at=lambda i:float(cum[idx[i]])
# --- DEM
z=13;X0,Y0=6842,3529
big=np.zeros((5*256,5*256))
for i in range(5):
    for j in range(5):
        a=np.asarray(Image.open(f'{D}dem/{X0+i}_{Y0+j}.png').convert('RGB')).astype(float)
        big[j*256:j*256+256,i*256:i*256+256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
def samp(x,zc):
    la=LA0-zc/KY;lo=LO0+x/KX;N=2**z*256
    px=(lo+180)/360*N-X0*256-.5; py=(1-np.arcsinh(np.tan(np.radians(la)))/math.pi)/2*N-Y0*256-.5
    px=np.clip(px,0,1278);py=np.clip(py,0,1278);i=px.astype(int);j=py.astype(int);u=px-i;v=py-j
    return (big[j,i]*(1-u)+big[j,i+1]*u)*(1-v)+(big[j+1,i]*(1-u)+big[j+1,i+1]*u)*v
CELL=30.0; gx0,gz0=-8700.0,-8100.0; nx,nz=572,564
gx=gx0+np.arange(nx)*CELL; gz=gz0+np.arange(nz)*CELL
G=samp(*np.meshgrid(gx,gz)); print('dem',G.min(),G.max())
# --- 道路高程：橋樑線性內插 → 平滑 → 限坡
H=samp(R[:,0],R[:,1]); H=smooth(H,12)
br=[]
for nm,a,b in bridges:
    s0,s1=s_at(a),s_at(b); br.append([nm,round(s0),round(s1)])
    if s1-s0>30:
        i,j=max(0,int(s0/STEP)-2),min(n-1,int(s1/STEP)+3); H[i:j+1]=np.linspace(H[i],H[j],j-i+1)
H=smooth(H,20)
for _ in range(8000):
    g=np.diff(H); m=.12*STEP; ex=np.where(np.abs(g)>m,g-np.sign(g)*m,0)*.25
    if np.abs(ex).max()<1e-3:break
    H[:-1]+=ex; H[1:]-=ex
H=smooth(H,8)
top=int(np.argmax(H)); print('len',S[-1],'top',S[top],H[top],'start',H[0],'end',H[-1],'maxgrade',np.abs(np.diff(H)).max()/STEP)
hd=np.unwrap(np.arctan2(np.diff(R[:,0]),np.diff(R[:,1]))); k=smooth(np.diff(hd)/STEP,1.5); print('min radius',1/np.abs(k).max(), 'n R<15',(np.abs(k)>1/15).sum())
def near(la,lo):
    x,zc=xz(la,lo);d=np.hypot(R[:,0]-x,R[:,1]-zc);i=int(d.argmin());return round(S[i]),round(float(d[i])),round(x),round(zc)
LM=[('一江橋',24.1323,120.7369),('聖和宮',24.1263,120.7506),('太平開基太白仙宮',24.1137,120.7618),('仲益商行',24.1099,120.765),('北極殿',24.1087,120.7669),('茄苳腳福德祠',24.1058,120.7759),('護國清涼寺',24.1062,120.7761),('蝙蝠洞',24.1083,120.78),('太平酒莊',24.1089,120.7806),('樹頭寮',24.0999,120.8106),('赤崁頂',24.086,120.8182),('福壽公、地理婆',24.0795,120.8169),('鹿食水',24.0666,120.8168),('乾溪灣',24.0566,120.8118),('半路店',24.0425,120.8113)]
lm=[]
for nm,a,b in LM:
    q=near(a,b);print(nm,q,round(H[int(q[0]/STEP)]));lm.append([nm,*q])
sec=[]
for nm,a in tags:
    if not sec or (sec[-1][0]!=nm and '橋' not in nm): 
        if '橋' in nm: continue
        sec.append([nm,round(s_at(a))])
print(sec);print(br)
for a in range(0,int(S[-1]),1000): print(a//1000,round(H[int(a/STEP)]),end=' | ')
def pack(a):
    a=np.round(a); return dict(b=[float(v) for v in a[:,0]] if a.shape[0]<9 else None, z=_pack(a-a[:,:1] if a.shape[0]<9 else a))
def _pack(a): # 差分 + deflate
    a=np.round(a).astype(np.int32);d=np.diff(a,axis=-1,prepend=0).astype('<i2').tobytes()
    return base64.b64encode(zlib.compress(d,9)).decode()
o=dict(step=STEP,n=n,road=pack(np.stack([R[:,0]*100,R[:,1]*100,H*100])),
 dem=dict(x0=gx0,z0=gz0,nx=nx,nz=nz,cell=CELL,scale=.25,d=pack(G*4)),bridges=br,landmarks=lm,sections=sec,top=round(S[top]))
open('js/data136.js','w',encoding='utf8').write('/* 路線 © OpenStreetMap contributors (ODbL)；高程 Terrain Tiles (AWS Open Data) */\nwindow.DATA136='+json.dumps(o,ensure_ascii=False,separators=(',',':'))+';\n')
import os;print('\nsize',os.path.getsize('js/data136.js'))
