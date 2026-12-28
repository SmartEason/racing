"""植物圖集：烘焙好的實拍植物 + 用實拍葉片拼成的竹、檳榔、香蕉。用法：python tools/make_plants.py <素材資料夾> <烘焙資料夾> <輸出資料夾>"""
import sys,os
import numpy as np
from PIL import Image,ImageFilter,ImageEnhance
S,B,O=sys.argv[1:4]
def bleed(im,n=7):
    """把顏色往透明處延伸，避免邊緣發黑"""
    a=np.asarray(im,np.float32)/255;c=a[...,:3]*a[...,3:];w=a[...,3:].copy();oc,ow=c.copy(),w.copy()
    for k in range(1,n):
        r=2**k
        p=lambda q:np.stack([np.asarray(Image.fromarray(q[...,i]).filter(ImageFilter.BoxBlur(1)) if False else Image.fromarray((np.clip(q[...,i],0,1)*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)),np.float32)/255 for i in range(q.shape[2])],-1)
        bc,bw=p(c),p(w);m=(ow<.02);oc=np.where(m,bc,oc);ow=np.where(m,bw,ow)
    col=oc/np.maximum(ow,1e-3);col=np.where(a[...,3:]>.5,a[...,:3],col);return Image.fromarray((np.clip(np.concatenate([col,a[...,3:]],-1),0,1)*255).astype(np.uint8),'RGBA')
def tone(im,g=1.,tint=(1,1,1),sat=1.):
    a=np.asarray(im,np.float32)/255;l=(a[...,:3]@np.array([.3,.59,.11],np.float32))[...,None];c=(l+(a[...,:3]-l)*sat)*np.array(tint,np.float32)*g;return Image.fromarray((np.clip(np.concatenate([c,a[...,3:]],-1),0,1)*255).astype(np.uint8),'RGBA')
def baked(n,w,h,**k):
    im=Image.open(f'{B}/{n}_cc.png').convert('RGBA');return tone(im.resize((w,h),Image.LANCZOS),**k)
src=Image.open(f'{S}/mod/island_tree_02/textures/island_tree_02_leaves_diff_1k.jpg').convert('RGB')
def leaf(x0,y0,x1,y1):
    c=src.crop((x0,y0,x1,y1));a=np.asarray(c,np.float32).max(2);m=Image.fromarray((np.clip((a-14)/14,0,1)*255).astype(np.uint8)).filter(ImageFilter.MinFilter(3));c.putalpha(m);return c.crop(m.getbbox())
LV=[leaf(10,10,150,420),leaf(160,10,345,400),leaf(520,10,660,370),leaf(215,580,365,1000),leaf(15,620,190,1000)] # 葉柄在下
RN=np.random.default_rng(4)
def put(cv,l,x,y,L,W,ang,g,tint,sat=.9):
    q=tone(l.resize((max(3,int(W)),max(6,int(L))),Image.LANCZOS),g,tint,sat);P=Image.new('RGBA',(q.width,q.height*2));P.paste(q,(0,0));P=P.rotate(-np.degrees(ang),Image.BICUBIC,expand=True);cv.alpha_composite(P,(int(x-P.width/2),int(y-P.height/2))) if 0<=int(x-P.width/2) and 0<=int(y-P.height/2) and int(x-P.width/2)+P.width<=cv.width and int(y-P.height/2)+P.height<=cv.height else None
def bark(cv,name,box,tint=(1,1,1),g=1.):
    b=Image.open(f'{S}/mod/{name}.jpg').convert('RGB').crop(box).rotate(90,expand=True).resize((cv.width,cv.height//8-4),Image.LANCZOS).convert('RGBA');cv.paste(tone(b,g,tint,.8),(0,cv.height-cv.height//8+4))
def done(n,im,q=80):im=bleed(im);im.save(f'{O}/{n}.webp',quality=q,alpha_quality=80,method=6);print(n,im.size,os.path.getsize(f'{O}/{n}.webp')//1024,'KB')
TR='tree_small_02/textures/tree_small_02_diff_1k';BX=(120,100,420,900)
def spray(cv,cx,cy,R,n,k,asp=1.,seed=0):
    """一叢竹葉：從中心長出數根下垂細枝，葉子成簇長在枝上"""
    r=np.random.default_rng(seed)
    for f in np.linspace(0,1,n):
        a=r.uniform(-np.pi,np.pi);l=R*(.35+.65*r.random()**.5);u=r.random()**.7;dx=np.sin(a)*l*u*asp;dy=-np.cos(a)*l*u*.8+(l*u)**2/R*.55
        for q in range(r.integers(3,6)):
            put(cv,LV[r.integers(0,5)],cx+dx+r.normal(0,R*.045),cy+dy+r.normal(0,R*.045),r.uniform(.8,1.35)*k,r.uniform(.13,.19)*k,np.pi+r.normal(0,.62)+np.sin(a)*.55,.42+.8*f+.18*(1-(cy+dy)/cv.height),(1.0,1.08,.70),.9)
def bamboo():
    N=1024;cv=Image.new('RGBA',(N,N));from PIL import ImageDraw as D;g=D.Draw(cv);r=np.random.default_rng(3) # 左 5/8：整叢竹子；右上：單一枝葉；下方 1/8：竹皮
    C=[]
    for i in range(13):
        x0=320+r.normal(0,34);top=r.uniform(40,250);b=r.normal(0,1)*95+(x0-320)*2.2;P=[(x0+b*u**2.2,890-(890-top)*u+max(0,u-.72)**2*abs(b)*2.4) for u in np.linspace(0,1,40)];C.append((P,b))
        for a,bb,u in zip(P,P[1:],np.linspace(0,1,39)):
            s=r.uniform(.75,1.1);c=np.array([128,142,62])*s*(.62+.45*u);g.line([a,bb],fill=tuple(int(v) for v in c)+(255,),width=max(2,int(8*(1-u*.72))))
        for q in range(4,38,3):x,y=P[q];g.line([(x-4,y),(x+4,y)],fill=(70,74,40,255),width=1)
    for i,(P,b) in enumerate(C):
        for u in(13,18,23,28,32,36,39):
            x,y=P[u];x=min(560,max(80,x+r.normal(0,20)));y=max(74,y)
            spray(cv,x,y,r.uniform(52,84),20,24,1.15,seed=i*50+u)
    spray(cv,832,215,190,120,46,1.05,seed=5);spray(cv,832,655,190,95,44,1.05,seed=8)
    bark(cv,TR,BX,(.95,1.12,.62),1.25);done('card_bamboo',cv,78)
def palm():
    N=1024;cv=Image.new('RGBA',(N,512));M=218
    for i,x in enumerate(np.arange(10,1000,6.5)):
        L=min(1,(x+110)/420)*(1-max(0,(x-560)/470)**2*.72)*200
        for s in(-1,1):
            l=L*RN.uniform(.84,1.05);put(cv,LV[i%5],x+RN.uniform(-3,3),M,l,RN.uniform(13,19),np.pi/2-s*(1.12+RN.normal(0,.09))+(0 if s>0 else 0) if False else (np.pi/2-s*1.08+RN.normal(0,.09)),RN.uniform(.72,1.2),(.92,1.08,.72),.9)
    a=np.asarray(cv).copy();a[M-3:M+4,2:1000]=[132,138,70,255];cv=Image.fromarray(a,'RGBA');bark(cv,TR,BX,(1.02,1.02,.98),1.35);done('card_palm',cv)
def banana():
    cv=Image.new('RGBA',(1024,512));q=tone(LV[1].rotate(-90,expand=True).resize((1000,400),Image.LANCZOS),1.25,(1,1.12,.72),1.);a=np.asarray(q).copy()
    for _ in range(16):
        x=RN.integers(120,900);s=RN.choice([-1,1]);y=np.arange(40,200);xs=(x+(y-40)*.5).astype(int);w=RN.integers(3,9)
        for k in range(w):a[np.clip(200+s*y,0,399),np.clip(xs+k,0,999),3]=0
    cv.alpha_composite(Image.fromarray(a,'RGBA'),(8,16));bark(cv,TR,BX,(.95,1.05,.7),1.2);done('card_banana',cv)
def small():
    cv=Image.new('RGBA',(1024,1024));cv.paste(baked('grass2',1024,560,g=1.55,sat=.95,tint=(1.05,1.02,.85)),(0,0));cv.paste(baked('grass',1024,425,g=1.5,sat=.95,tint=(1.02,1.02,.85)),(0,592));done('card_grass',cv,78)
    cv=Image.new('RGBA',(1024,1024));cv.paste(baked('bushA',1024,440,g=1.12,tint=(.9,1.06,.8)),(0,0));cv.paste(baked('bushB',1024,300,g=1.0,tint=(.92,1.0,.82),sat=.85),(0,460));cv.paste(baked('fernS',1024,240,g=1.05,sat=.85),(0,780));done('card_bush',cv,78)
def tree(n,v1,v2,cl,bk,box,g,tint,sat):
    """整棵樹兩個角度 + 枝葉特寫 + 樹皮；各區位置寫進 plants.json"""
    import json
    N=1536;cv=Image.new('RGBA',(N,N));M={}
    for k,(f,x0) in enumerate(((v1,0),(v2,768))):
        im=Image.open(f'{B}/{f}_cc.png').convert('RGBA');s=min(764/im.width,740/im.height);w,h=int(im.width*s),int(im.height*s);M['ab'[k]]=[(x0+2)/N,1-(h+2)/N,(x0+2+w)/N,1-2/N];M['ar'+'ab'[k]]=im.width/im.height;cv.paste(tone(im.resize((w,h),Image.LANCZOS),g,tint,sat),(x0+2,2))
    im=Image.open(f'{B}/{cl}_cc.png').convert('RGBA');bb=im.getbbox();im=im.crop(bb);s=min(764/im.width,764/im.height);w,h=int(im.width*s),int(im.height*s);cv.paste(tone(im.resize((w,h),Image.LANCZOS),g,tint,sat),(2,768));M['c']=[2/N,1-(768+h)/N,(2+w)/N,1-768/N];M['car']=w/h
    b=Image.open(f'{S}/mod/{bk}.jpg').convert('RGB').crop(box).resize((740,740)).convert('RGBA');cv.paste(b,(790,790));M['k']=[792/N,1-1528/N,1528/N,1-792/N]
    done(n,cv,78);f=f'{O}/plants.json';J=json.load(open(f)) if os.path.exists(f) else {};J[n]=M;json.dump(J,open(f,'w'))
def treeB():tree('card_tree2','treeB','treeB2','clB','island_tree_02/textures/island_tree_02_diff_1k',(560,300,800,900),1.5,(.98,1.06,.82),.95)
def treeA():tree('card_tree1','treeA','treeA2','clA',TR,BX,1.5,(1.02,1.04,.84),.9)
def canopy():
    """遠山：把俯拍的樹冠一棵棵疊成可重複的森林"""
    N=1024;r=np.random.default_rng(12);T=[Image.open(f'{B}/{n}_cc.png').convert('RGBA') for n in('topB','topA') if os.path.exists(f'{B}/{n}_cc.png')];cv=Image.new('RGBA',(N,N),(34,44,20,255));n=900
    for i in range(n):
        im=T[r.integers(0,len(T))];s=int(r.uniform(46,92));q=im.resize((s,s),Image.LANCZOS).rotate(r.uniform(0,360),Image.BICUBIC,expand=True);sh=Image.new('RGBA',q.size,(8,14,6,0));sh.putalpha(q.getchannel('A').point(lambda v:int(v*.6)));h=r.uniform(.75,1.35);q=tone(q,1.45*h,(r.uniform(.86,1.1),1.05,r.uniform(.68,.86)),.95);x,y=r.integers(0,N),r.integers(0,N)
        for ox in(-N,0,N):
            for oy in(-N,0,N):
                a,b=x+ox,y+oy
                if -140<a<N and -140<b<N:
                    for l,d in((sh,6),(q,0)):
                        X,Y=a+d,b+d
                        if X>=N or Y>=N or X+l.width<=0 or Y+l.height<=0:continue
                        c=l.crop((max(0,-X),max(0,-Y),min(l.width,N-X),min(l.height,N-Y)))
                        if c.width>0 and c.height>0:cv.alpha_composite(c,(max(0,X),max(0,Y)))
    cv.convert('RGB').save(f'{O}/far_d.webp',quality=74,method=6);print('far_d',os.path.getsize(f'{O}/far_d.webp')//1024,'KB')
if __name__=='__main__':
    for f in(sys.argv[4].split(',') if len(sys.argv)>4 else['bamboo','palm','banana','small']):globals()[f]()
