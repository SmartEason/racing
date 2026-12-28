"""把下載的 CC0 實拍材質合成遊戲用貼圖。用法：python tools/make_materials.py <素材資料夾> <輸出資料夾>
輸出 *_d.webp（顏色）與 *_n.webp（R、G＝凹凸方向，B＝細部明暗）"""
import sys,os
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
SRC,OUT=sys.argv[1],sys.argv[2]
def L(n,s=None):
    im=Image.open(f'{SRC}/tex/{n}.jpg').convert('RGB')
    return np.asarray(im.resize((s,s),Image.LANCZOS) if s else im,np.float32)/255
def G(a):return a@np.array([.3,.59,.11],np.float32)
def save(n,a,q=80):Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).save(f'{OUT}/{n}.webp',quality=q,method=6)
def noise(h,w,ch,cw,seed):
    """上下左右都能無縫接的雲狀雜訊 0–1"""
    r=np.random.default_rng(seed).random((ch,cw),np.float32);im=Image.fromarray(np.tile(r,(3,3)));im=im.resize((w*3,h*3),Image.BICUBIC);return np.clip(np.asarray(im)[h:2*h,w:2*w],0,1)
def fbm(h,w,c,seed,n=4,asp=1):
    s=0;t=0
    for i in range(n):a=.5**i;s=s+a*noise(h,w,int(c*asp)*2**i,c*2**i,seed+i);t+=a
    return s/t
def smooth(a,b,x):x=np.clip((x-a)/(b-a),0,1);return x*x*(3-2*x)
def tile(a,h,w,oy=0,ox=0):
    y=(np.arange(h)+oy)%a.shape[0];x=(np.arange(w)+ox)%a.shape[1];return a[y][:,x]
def lerp(a,b,t):
    if t.ndim<a.ndim:t=t[...,None]
    return a+(b-a)*t
def sat(a,k):g=G(a)[...,None];return g+(a-g)*k
def pack(nor,det,k=1.):
    o=np.empty(nor.shape,np.float32);o[...,:2]=.5+(nor[...,:2]-.5)*k;o[...,2]=det;return o
def detail(d,amp=1.):
    """去掉大面積明暗，只留細節，平均 0.5"""
    g=G(d);n=g.shape[0];q=64;b=np.asarray(Image.fromarray(np.tile(g.reshape(q,n//q,q,n//q).mean((1,3)).astype(np.float32),(3,3))).resize((3*n,3*n),Image.BICUBIC))[n:2*n,n:2*n];return np.clip(.5+(g/np.maximum(b,.02)-1)*.5*amp,0,1)
def road():
    W,H=1024,2048;m=W/9.4;x=((np.arange(W)+.5)/m-4.7)[None,:].repeat(H,0);y=(np.arange(H)/m)[:,None].repeat(W,1);R=np.random.default_rng(7)
    s4=int(round(4.04*m));s2=int(round(3*m));a=sat(L('asphalt_04_Diffuse',s4),.35);b=sat(L('asphalt_02_Diffuse',s2),.35)
    a=a/a.mean()*.235;b=b/b.mean()*.215
    A=lerp(tile(a,H,W),tile(np.rot90(a),H,W,97,211),smooth(.42,.58,fbm(H,W,3,1,3,2)));B=tile(b,H,W,40,60);k=smooth(.56,.66,fbm(H,W,3,20,4,2));d=lerp(A,B,k*.85)
    d*=(.86+.28*fbm(H,W,4,30,4,2))[...,None] # 大面積深淺
    for c in(-2.75,-1.05,1.05,2.75):d*=(1+.13*np.exp(-((x-c)/.27)**2))[...,None] # 輪跡磨亮
    for c in(-1.9,1.9):d*=(1-.17*np.exp(-((x-c)/.22)**2)*(.6+.8*fbm(H,W,6,41,3,2)))[...,None] # 車道中央滴油
    im=Image.new('L',(W,H),0);g=ImageDraw.Draw(im);tar=Image.new('L',(W,H),0);tg=ImageDraw.Draw(tar)
    for _ in range(3): # 修補過的方塊
        w,h=R.uniform(.9,2.2)*m,R.uniform(1,2.6)*m;px,py=R.uniform(.9*m,W-.9*m-w),R.uniform(.05*H,.92*H-h);p=[(px,py),(px+w,py+R.uniform(-4,4)),(px+w+R.uniform(-5,5),py+h),(px+R.uniform(-5,5),py+h)];g.polygon(p,fill=255);tg.line(p+[p[0]],fill=150,width=4)
    for _ in range(4): # 瀝青封縫
        px,py=R.uniform(1.1*m,W-1.1*m),R.uniform(0,H*.75);pts=[(px,py)]
        for _ in range(14):px+=R.normal(0,6);py+=R.uniform(14,34);pts.append((px,py))
        tg.line(pts,fill=190,width=int(R.integers(4,7)),joint='curve')
    pm=np.asarray(im.filter(ImageFilter.GaussianBlur(1.2)),np.float32)/255;tm=np.asarray(tar.filter(ImageFilter.GaussianBlur(1.1)),np.float32)/255
    d=lerp(d,tile(a,H,W,300,40)*.74,pm*.85);d=lerp(d,np.full_like(d,.075),tm*.8)
    # 標線：骨材凸起處先磨掉
    worn=G(tile(b,H,W,11,7));worn=(worn-worn.mean())/worn.std();wn=fbm(H,W,10,60,4,2)
    def line(c,w,col,wear):
        nonlocal d
        e=smooth(w/2+.012,w/2-.012,np.abs(x-c));cov=smooth(wear+.9,wear-.5,-worn*.55+wn*2.4);d=lerp(d,np.array(col,np.float32)*(.82+.3*G(d)[...,None]/.23),e*np.clip(cov,0,1)*.95)
    for s in(-1,1):line(s*3.82,.15,(.63,.62,.58),1.75);line(s*.135,.11,(.66,.42,.055),1.9)
    # 混凝土溝蓋
    sw=.62;gu=sat(L('concrete_wall_008_Diffuse',int(2.71*m)),.6);gu=gu/gu.mean()*.36;gx=np.abs(x)>4.7-sw;bl=(y/1.175).astype(int);rnd=np.random.default_rng(3).uniform(.84,1.1,64)[bl%64];C=tile(gu,H,W,9,33)*rnd[...,None]
    fy=(y/1.175)%1;joint=np.minimum(fy,1-fy)*1.175;C*=(.3+.7*smooth(.006,.022,joint))[...,None];inx=(4.7-np.abs(x))/sw;C*=(.55+.45*smooth(0,.45,inx))[...,None]
    slot=(bl%5==2)&(inx>.24)&(inx<.76)&(fy>.18)&(fy<.82)&((fy*17)%1<.5);C[slot]*=.14
    moss=smooth(.5,.72,fbm(H,W,9,80,4,2)+.28*(1-inx));C=lerp(C,np.array([.13,.15,.06],np.float32)*(.7+1.2*G(C)[...,None]),np.clip(moss,0,1)*.75);d=np.where(gx[...,None],C,d);e=np.abs(np.abs(x)-(4.7-sw));d*=(.45+.55*smooth(0,.03,e))[...,None]
    # 路緣積土落葉
    gr=L('forrest_ground_01_Diffuse',int(2*m));gr=tile(gr,H,W)**1.9*1.0;edge=smooth(.75,0,np.abs(np.abs(x)-4.08));d=lerp(d,gr,smooth(.62,.8,edge*.55+fbm(H,W,12,90,4,2)*.55)*.85)
    d=np.clip(d,0,1)**(1/2.2);save('road_d',d,82)
    n=L('asphalt_04_nor_gl',1024);n2=L('asphalt_02_nor_gl',1024);save('road_n',pack(n*.45+n2*.55,detail(L('asphalt_04_Diffuse',1024)*.5+L('asphalt_02_Diffuse',1024)*.5,1.15),1.5),78)
def ground():
    S=1024;g=L('forrest_ground_01_Diffuse',S);save('ground_d',np.clip(sat(g,.85),0,1),72);save('ground_n',pack(L('forrest_ground_01_nor_gl',S),detail(g,.6),1.25),70)
def walls():
    W,H=1536,768;m=W/6;c=L('concrete_wall_008_Diffuse',int(2.71*m))**2.2;c=sat(c,.8);n=L('concrete_wall_008_nor_gl',int(2.71*m));x=(np.arange(W)/m)[None,:].repeat(H,0);y=(3.0-np.arange(H)/m)[:,None].repeat(W,1)
    d=tile(c,H,W);d=d/d.mean()*.30;N=tile(n,H,W).copy();fx=(x/2)%1*2;j=np.minimum(fx,2-fx);d*=(.25+.75*smooth(.008,.03,j))[...,None];N[...,0]+=np.where(j<.03,np.where(fx<1,.22,-.22),0)
    d*=(.72+.56*fbm(H,W,8,3,5,.5))[...,None]
    st=np.asarray(Image.fromarray(np.random.default_rng(5).random((6,190),np.float32)).resize((W,H),Image.BICUBIC));run=smooth(.55,.95,st)*smooth(.0,1.6,y)*(.18+.5*fbm(H,W,5,33,3,.5));d=lerp(d,np.array([.045,.05,.032],np.float32)+d*.25,np.clip(run,0,1)) # 雨水黑痕
    for cx in(1,3,5):
        for cy in(.85,1.95):
            r=np.hypot(x-cx,y-cy);h=smooth(.062,.05,r);d=lerp(d,np.full_like(d,.012),h);N[...,1]+=np.where((r<.075)&(r>.05),(y-cy)*3,0);s=np.exp(-((x-cx)/.05)**2)*smooth(cy-.9,cy,y)*(y<cy);d=lerp(d,np.array([.03,.032,.02],np.float32),np.clip(s,0,1)*.8)
    ms=smooth(.5,.7,fbm(H,W,14,8,5,.5)*.75+.45*smooth(.8,0,y)+.1*run);gt=(np.array([.10,.125,.035],np.float32)*(.5+1.1*fbm(H,W,60,9,2,.5))[...,None]);d=lerp(d,gt,np.clip(ms,0,1)*.85);d*=(.55+.45*smooth(0,.35,y))[...,None]
    save('wall_d',np.clip(d,0,1)**(1/2.2),76);save('wall_n',pack(np.clip(N,0,1),detail(L('concrete_wall_008_Diffuse',768),1)[:,np.arange(W)%768],1.6),66)
    s=L('mossy_stone_wall_Diffuse',1024);save('stone_d',np.clip(s*1.12,0,1),70);save('stone_n',pack(L('mossy_stone_wall_nor_gl',1024),detail(s,.4),1.2),66)
def misc():
    c=sat(L('concrete_wall_008_Diffuse',512),.5);c=c/c.mean()*.72;c*=(.8+.4*fbm(512,512,4,2,4))[...,None];save('conc_d',np.clip(c,0,1),74)
    t=G(L('corrugated_iron_02_Diffuse',512))[...,None].repeat(3,2);t=t/t.mean()*.7;save('tin_d',np.clip(t,0,1),76);save('tin_n',pack(L('corrugated_iron_02_nor_gl',512),np.full((512,512),.5,np.float32),1),74)
    p=G(L('painted_plaster_wall_Diffuse',512))[...,None].repeat(3,2);p=p/p.mean()*.86;save('plaster',np.clip(p,0,1),74)
if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True)
    with ProcessPoolExecutor(4) as ex:
        for f in[ex.submit(q) for q in(road,ground,walls,misc)]:f.result()
    print({f:os.path.getsize(f'{OUT}/{f}')//1024 for f in sorted(os.listdir(OUT))})
