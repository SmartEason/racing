"""用已知立體點補算 B（右側面）、F（右後）、R（正後）三張照片的相機，寫回 cams.json"""
import json,os,numpy as np
H=os.path.dirname(os.path.abspath(__file__));J=json.load(open(H+'/cams.json'));el,D=J['sh'];X=J['X']
def proj(c,P):
    az,s,cx,cy=c;f=np.array([np.sin(az)*np.cos(el),np.sin(el),np.cos(az)*np.cos(el)]);r=np.array([np.cos(az),0,-np.sin(az)]);u=np.cross(f,r);q=np.asarray(P,float)-[0,.56,0];d=D-q@f
    return np.array([cx+s*(q@r)*D/d,cy-s*(q@u)*D/d])
O={'B':(-1.57,450,480,360,{"hoodRear'":(622,190),'tailTip':(73,216),"tailV'":(366,325),"silverR'":(252,348),"greyLowR'":(290,370),"boxV'":(440,411),"triR'":(322,369),'seatNose':(495,337),'R0':(192,600),'F0':(787,600),"tailTopR'":(122,236)}),
 'F':(-2.4,500,380,390,{"tailTopR'":(180,283),"tailLowR'":(190,326),'tailTip':(62,260),"silverR'":(324,418),"greyLowR'":(361,440),"lampLow'":(178,318),"tailV'":(420,388),'R0':(172,733),'F0':(645,677)}),
 'R':(3.14,420,232,330,{'tailTip':(232,227),"hoodRear'":(301,199),'hoodRear':(163,200),"gripEnd'":(347,163),'gripEnd':(124,167),"lever'":(352,173),'lever':(118,178),'cowlTop':(232,132),"lampLow'":(297,272),'lampLow':(178,272)})}
for k,(az,s,cx,cy,o) in O.items():
    P=[(np.array(X[n.rstrip("'")])*([-1,1,1] if n.endswith("'") else [1,1,1]),q) for n,q in o.items()];v=np.array([az,s,cx,cy],float)
    R=lambda v:np.concatenate([proj(v,p)-q for p,q in P])
    for _ in range(40):
        r=R(v);M=np.stack([(R(v+np.eye(4)[i]*1e-4)-r)/1e-4 for i in range(4)],1);v=v-np.linalg.lstsq(M,r,rcond=None)[0]
    print(k,np.degrees(v[0]).round(1),v[1:].round(1),'rms',np.sqrt((R(v)**2).mean()).round(1),{n:(proj(v,p)-q).round(0).tolist() for (n,q),(p,_) in zip(o.items(),P) if np.abs(proj(v,p)-q).max()>6});J['C'][k]=v.tolist()
json.dump(J,open(H+'/cams.json','w'))
