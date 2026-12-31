"""白牌車殼的控制網格：把照片上的像素位置三角定位成立體座標，輸出 js/scbody.js。
點的寫法 P(名稱, A=(x,y), C=…, x=左右位置)；A 左側面、C 左前、E 正面、G 左後（相機由 cams.json 給定）。
只有側面照時要給 x（公尺，騎士左側為正）；x=0 是中線。面用名稱列出，逆時針或順時針都可以。"""
import json,os,numpy as np
H=os.path.dirname(os.path.abspath(__file__));J=json.load(open(H+'/cams.json'));SH=J['sh'];CAM=J['C']
def proj(c,P):
    az,s,cx,cy=CAM[c];el,D=SH;f=np.array([np.sin(az)*np.cos(el),np.sin(el),np.cos(az)*np.cos(el)]);r=np.array([np.cos(az),0,-np.sin(az)]);u=np.cross(f,r);q=np.asarray(P,float)-[0,.56,0];d=D-q@f
    return np.array([cx+s*(q@r)*D/d,cy-s*(q@u)*D/d])
V={};ERR=[]
def P(n,x=None,**k):
    v=np.array([.15 if x is None else x,.6,0.]);k={c:q for c,q in k.items()};W={'A':1,'C':.8,'E':1,'G':.7,'B':1,'F':.8,'R':1}
    def res(v):
        o=[]
        for c,q in k.items():o+=list((proj(c,v*[-1,1,1] if c=='F' and (x is None or x>=0) else v)-q)*W[c])
        if x is not None:o.append((v[0]-x)*(1e4 if len(k)==1 or x==0 else 150))
        return np.array(o)
    for _ in range(30):
        r=res(v);M=np.stack([(res(v+np.eye(3)[i]*1e-5)-r)/1e-5 for i in range(3)],1);v=v-np.linalg.lstsq(M,r,rcond=None)[0]
    e=np.abs(res(v)).max()
    if e>7:ERR.append((n,round(float(e),1),list(k)))
    V[n]=[0. if x==0 else round(float(v[0]),4),round(float(v[1]),4),round(float(v[2]),4)];return V[n]
def Q(n,x,y,z):V[n]=[x,y,z]
PAN={}
def panel(name,mat,faces,soft='',sharp=None,mir=True,lv=3):
    """soft：不要銳邊的邊 'a-b c-d'；sharp：銳度（越大越利）"""
    F=[f.split() for f in faces.split('/')];us=sorted({v for f in F for v in f});
    PAN[name]=dict(m=mat,v=[V[u] for u in us],f=[[us.index(v) for v in f] for f in F],s=[[us.index(a) for a in e.split('-')] for e in soft.split()],k=sharp if sharp is not None else 1.6,mir=mir,lv=lv)
exec(open(H+'/points.py',encoding='utf8').read())
for e in ERR:print('誤差大',*e)
print(len(V),'點',len(PAN),'片',sum(len(p['f']) for p in PAN.values()),'面')
js=json.dumps(PAN,separators=(',',':'),ensure_ascii=False)
open(H+'/../../js/scbody.js','w',encoding='utf8',newline='\n').write('/* 白牌車殼控制網格（由 tools/scooter/cage.py 產生，不要手改） */\nwindow.SCBODY='+js+';\nwindow.SCPT='+json.dumps({n:V[n] for n in KEEP},separators=(',',':'))+';\nwindow.SCSEAT='+json.dumps(SEAT,separators=(',',':'))+';\n')
