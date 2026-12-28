"""路面坑洞、落葉、牆上藤蔓、芒草花穗的貼圖。用法：python tools/make_road.py <素材資料夾> <輸出資料夾>
坑洞取用 Poly Haven（CC0）的柏油與碎石照片，其餘為程式繪製"""
import sys,os,math
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
sys.argv[1:]=sys.argv[1:3]
from make_materials import L,G,noise,fbm,smooth,lerp,tile,OUT
R=np.random.default_rng(7)
def out(n,a,q=84):
    p=f'{OUT}/{n}.webp';Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).save(p,quality=q,method=6,alpha_quality=90);print(n,a.shape,os.path.getsize(p)//1024,'KB')
def blur(a,r):return np.asarray(Image.fromarray(a.astype(np.float32),'F').filter(ImageFilter.GaussianBlur(r)),np.float32) if False else gauss(a,r)
def gauss(a,r):
    k=np.exp(-np.arange(-int(r*3)-1,int(r*3)+2)**2/(2*r*r));k/=k.sum()
    a=np.apply_along_axis(lambda v:np.convolve(np.pad(v,len(k)//2,'edge'),k,'valid'),0,a);return np.apply_along_axis(lambda v:np.convolve(np.pad(v,len(k)//2,'edge'),k,'valid'),1,a)
def holes():
    S=512;asp=L('asphalt_04_Diffuse',1024);gr=L('asphalt_02_Diffuse',700);D=np.zeros((S*2,S*2,4),np.float32);N=np.zeros((S*2,S*2,3),np.float32)
    y,x=np.mgrid[0:S,0:S]/S*2-1
    for c in range(4):
        n1=fbm(S,S,4,20+c,5)-.5;n2=fbm(S,S,18,40+c,3)-.5;A=tile(asp,S,S,c*200,c*130);B=tile(gr,S,S,c*90,c*310);g=G(B);B=(.35+.65*(B-B.mean())*2.2/.65+.0)*np.array([1.04,.97,.86]);H=np.zeros((S,S),np.float32)
        if c<2:
            if c==0:d=np.sqrt((x/.62)**2+(y/.55)**2)+n1*.95+n2*.22
            else:d=np.minimum(np.sqrt(((x+.28)/.40)**2+((y+.12)/.46)**2),np.sqrt(((x-.36)/.30)**2+((y-.30)/.26)**2))+n1*.8+n2*.25
            inn=smooth(1.02,.93,d);deep=smooth(1.0,.35,d);H=-(.55*inn+.45*deep*inn)*(1. if c==0 else .75)+ (g-g.mean())*.35*inn+n2*.10*inn
            ring=smooth(1.36,1.02,d)*(1-inn);loose=(fbm(S,S,60,60+c,2)>.63)*smooth(1.7,1.0,d)*(1-inn);H+=loose*.12-ring*.05;sp=R.random((420,2))*2-1;d0=np.full((S,S),9.,np.float32)
            for q in sp[:260]:d0=np.minimum(d0,np.sqrt((x-q[0])**2+(y-q[1])**2)/(.018+.030*abs(q[0]*7%1)))
            st=smooth(1.,.75,d0)*inn;stone=st*.16;H+=np.sqrt(np.clip(1-d0*d0,0,1))*.22*inn
            ao=1-gauss(np.clip(gauss(H,14)-H,0,1),2)*1.25;col=lerp(A*.62,np.clip(B,.05,1)*.95+stone[...,None],inn*(.55+.45*smooth(.9,.4,d)));col=col*np.clip(ao,.22,1.1)[...,None]*(1-.42*deep*inn)[...,None]
            lip=np.clip(gauss(inn,1.6)-gauss(inn,4),0,1)*(1-inn);col=col+lip[...,None]*.25;col=lerp(col,A*.95+.05,loose*.7);a=np.clip(inn+ring*.75+loose,0,1)
        elif c==2: # 龜裂
            pts=R.random((150,2))*2-1;d1=np.full((S,S),9.,np.float32);d2=d1.copy();xx=x+n2*.10;yy=y+n2[::-1]*.10
            for p in pts:
                q=np.sqrt((xx-p[0])**2+(yy-p[1])**2);m=q<d1;d2=np.where(m,d1,np.minimum(d2,q));d1=np.where(m,q,d1)
            ck=smooth(.026,.006,d2-d1);fade=smooth(1.0,.55,np.sqrt((x/.95)**2+(y/.95)**2)+n1*.9);H=-ck*.5+n1*.12;col=A*.72*(1-.72*ck)[...,None];a=fade*np.clip(.42+ck,0,1)
        else: # 補丁
            e=np.maximum(np.abs(x+n2*.03)/.86,np.abs(y+n2.T*.03)/.80);inn=smooth(1.0,.985,e);seal=smooth(.026,.008,np.abs(e-.985+n2*.01));H=inn*.10+seal*.10+n2*.06;col=lerp(A*.68,np.full((S,S,3),.055,np.float32),seal*.6);col=col*(1+.35*n1[...,None]);a=np.clip(inn*.93+seal,0,1)
        gy,gx=np.gradient(gauss(H,.9));k=26.;nx,ny=-gx*k,gy*k;l=np.sqrt(nx*nx+ny*ny+1);nor=np.stack([nx/l*.5+.5,ny/l*.5+.5],-1);j,i=divmod(c,2);det=.5+np.clip(G(col)-gauss(G(col),3),-.25,.25)*1.0
        edge=np.minimum(np.minimum(x+1,1-x),np.minimum(y+1,1-y));a=a*smooth(0,.05,edge)
        D[j*S:(j+1)*S,i*S:(i+1)*S,:3]=col;D[j*S:(j+1)*S,i*S:(i+1)*S,3]=a;N[j*S:(j+1)*S,i*S:(i+1)*S,:2]=nor;N[j*S:(j+1)*S,i*S:(i+1)*S,2]=det
    out('hole_d',D);out('hole_n',N,80)
def leaf(d,x,y,l,w,a,col,vein=None):
    ca,sa=math.cos(a),math.sin(a);P=[]
    for t in(0,.15,.35,.6,.82,1.):P.append((t*l,w*math.sin(math.pi*min(1,t*1.05))**.8))
    q=[(x+u*ca-v*sa,y+u*sa+v*ca) for u,v in P]+[(x+u*ca+v*sa,y+u*sa-v*ca) for u,v in P[::-1]];d.polygon(q,fill=col)
    if vein:d.line([(x,y),(x+l*.95*ca,y+l*.95*sa)],fill=vein,width=2)
def rgb(c,k=1.,a=255):return tuple(int(max(0,min(255,v*k))) for v in c)+(a,)
def wrap(f,W,H,x,y,m,xw=1,yw=1):
    for i in((-1,0,1) if xw else(0,)):
        for j in((-1,0,1) if yw else(0,)):
            if -m<x+i*W<W+m and -m<y+j*H<H+m:f(x+i*W,y+j*H)
def bg(im,col):
    """把透明處的顏色填成鄰近色，縮小時邊緣才不會發黑"""
    a=np.asarray(im,np.float32)/255;al=a[...,3:];p=a[...,:3]*al;r=np.asarray(col,np.float32)/255
    w=np.stack([gauss(p[...,k],6) for k in range(3)],-1);s=gauss(al[...,0],6)[...,None];f=(w+r*.02)/(s+.02);return np.concatenate([a[...,:3]*al+f*(1-al),al],-1)
def litter():
    """寬 1.3 公尺（右側靠牆）、長 5.2 公尺；上下可接"""
    W,H=512,2048;im=Image.new('RGBA',(W,H),(0,0,0,0));d=ImageDraw.Draw(im);C=[(122,84,46),(146,104,54),(96,66,40),(148,120,70),(108,96,62),(84,62,42),(128,82,50)]
    for k in range(1500):
        u=1-abs(R.normal(0,.30));
        if u<.03:continue
        x=u*W;y=R.random()*H;l=R.uniform(13,34);a=R.random()*6.28;c=C[R.integers(7)];b=R.uniform(.6,1.15);w=l*R.uniform(.16,.27)
        def f(X,Y):leaf(d,X+2,Y+3,l,w,a,(20,16,12,150));leaf(d,X,Y,l,w,a,rgb(c,b),rgb(c,b*.7))
        wrap(f,W,H,x,y,60,0,1)
    for k in range(260):
        x=(1-abs(R.normal(0,.34)))*W;y=R.random()*H;l=R.uniform(20,70);a=R.random()*6.28;wrap(lambda X,Y:d.line([(X,Y),(X+l*math.cos(a),Y+l*math.sin(a))],fill=(74,58,42,230),width=2),W,H,x,y,80,0,1)
    a=bg(im,(96,76,50));u=np.linspace(0,1,W)[None,:];n=fbm(H,W,3,5,5,4);dirt=np.clip(smooth(.35,1.0,u+(n-.5)*.7)*.62,0,1);al=a[...,3];A=al+dirt*(1-al);col=(a[...,:3]*al[...,None]+np.array([.40,.34,.26])*(.7+.6*n[...,None])*(dirt*(1-al))[...,None])/np.maximum(A,.02)[...,None];o=np.concatenate([col,A[...,None]],-1)
    im=Image.fromarray((np.clip(o,0,1)*255).astype(np.uint8)).resize((256,1024),Image.LANCZOS);out('litter',np.asarray(im,np.float32)/255,80)
def vine():
    """牆頂往下垂的藤蔓，寬 4 公尺可左右接、高 1.5 公尺"""
    W,H=2048,768;im=Image.new('RGBA',(W,H),(0,0,0,0));d=ImageDraw.Draw(im);C=[(74,104,44),(92,122,52),(58,86,40),(110,132,58),(70,96,60)]
    for k in range(120):
        x=R.random()*W;L_=H*(.16+.80*R.random()**2.2);y=-10.;a=math.pi/2;s=0;pts=[]
        while s<L_:pts.append((x,y));a+=R.normal(0,.16);a=math.pi/2+(a-math.pi/2)*.93;x+=9*math.cos(a);y+=9*math.sin(a);s+=9
        for j,(px,py) in enumerate(pts):
            wrap(lambda X,Y:d.ellipse([X-2,Y-2,X+2,Y+2],fill=(66,58,36,255)),W,H,px,py,30,1,0)
            if j%2==0 or py<H*.2:
                c=C[R.integers(5)];b=R.uniform(.55,1.2)*(.75+.3*py/H);l=R.uniform(17,34);q=math.pi/2+R.normal(0,.95);wrap(lambda X,Y:leaf(d,X,Y,l,l*.36,q,rgb(c,b),rgb(c,b*1.25)),W,H,px+R.normal(0,7),py,50,1,0)
    for k in range(900):
        x=R.random()*W;y=abs(R.normal(0,H*.07));c=C[R.integers(5)];b=R.uniform(.45,1.15);l=R.uniform(18,36);q=math.pi/2+R.normal(0,1.1);wrap(lambda X,Y:leaf(d,X,Y,l,l*.36,q,rgb(c,b),rgb(c,b*1.25)),W,H,x,y,50,1,0)
    o=bg(im,(70,92,44));im=Image.fromarray((np.clip(o,0,1)*255).astype(np.uint8)).resize((1024,384),Image.LANCZOS);out('vine',np.asarray(im,np.float32)/255,80)
def plume():
    """芒草叢：細葉加上淺粉褐色花穗，寬 1.6、高 2.4 公尺"""
    W,H=1024,1536;im=Image.new('RGBA',(W,H),(0,0,0,0));d=ImageDraw.Draw(im);GC=[(124,136,66),(98,118,54),(150,146,80),(88,104,48),(166,152,92)]
    def arc(x0,ang,l,dr,w,c,y0=H):
        x,y,a=x0,y0,ang;P=[(x,y)];n=26
        for i in range(n):x+=l/n*math.cos(a);y-=l/n*math.sin(a);a-=dr*(1 if math.cos(ang)>=0 else -1)*(i/n)*2/n;P.append((x,y))
        for i in range(n):d.line([P[i],P[i+1]],fill=c,width=max(1,int(w*(1-i/n)**.7+.8)))
        return P[-1],a
    for k in range(190):
        t=np.clip(R.normal(0,.21),-.45,.45);arc(W/2+R.normal(0,80),math.pi/2-t,H*R.uniform(.30,.60),R.uniform(.4,1.4),R.uniform(4,8),rgb(GC[R.integers(5)],R.uniform(.55,1.12)))
    PC=[(214,190,170),(196,166,146),(226,208,188),(182,150,132)]
    for k in range(17):
        t=np.clip(R.normal(0,.12),-.20,.20);sd=1 if t>=0 else -1;(x,y),a=arc(W/2+R.normal(0,50),math.pi/2-t,H*R.uniform(.60,.78),R.uniform(.05,.35),4,rgb((150,140,84),.95));c=PC[R.integers(4)];L_=H*R.uniform(.13,.20);sg=1 if R.random()<.5+.45*sd else -1
        for j in range(170):
            u=R.random();b=a-sg*.55*u;X=x+L_*u*math.cos(b);Y=y-L_*u*math.sin(b)-R.random()*2;l=L_*R.uniform(.16,.36)*(1-.45*u);q=b+R.normal(0,.20)+sg*-R.uniform(.05,.55);k2=R.uniform(.72,1.12);d.line([(X,Y),(X+l*math.cos(q),Y-l*math.sin(q)+l*.18)],fill=rgb(c,k2,235),width=2)
    o=bg(im,(140,136,86));im=Image.fromarray((np.clip(o,0,1)*255).astype(np.uint8)).resize((512,768),Image.LANCZOS);out('card_plume',np.asarray(im,np.float32)/255,80)
if __name__=='__main__':holes();litter();vine();plume()
