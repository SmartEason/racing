"""HDR 實拍天空 → 上半球全景 webp + 太陽位置與地平線顏色。用法：python tools/make_sky.py <素材資料夾> <輸出資料夾>"""
import sys,json
import numpy as np
from PIL import Image,ImageFilter
S,O=sys.argv[1:3]
def rgbe(p):
    b=open(p,'rb').read();i=b.index(b'\n\n')+2;j=b.index(b'\n',i);h,w=int(b[i:j].split()[1]),int(b[i:j].split()[3]);d=np.frombuffer(b,np.uint8);p=j+1;out=np.empty((h,w,4),np.uint8)
    for y in range(h):
        p+=4
        for c in range(4):
            x=0
            while x<w:
                n=int(d[p]);p+=1
                if n>128:n-=128;out[y,x:x+n,c]=d[p];p+=1
                else:out[y,x:x+n,c]=d[p:p+n];p+=n
                x+=n
    e=out[...,3].astype(np.int32)-136;return out[...,:3].astype(np.float32)*np.ldexp(np.float32(1),e)[...,None]
def aces(x):return np.clip(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0,1)
M={}
for k,f,ev,warm in(('noon','kloofendal_48d_partly_cloudy_puresky',.62,(1.02,1,.97)),('dusk','kloppenheim_06_puresky',.62,(1.07,1,.92)),('dawn','wasteland_clouds_puresky',.60,(1.02,1,.96))):
    a=rgbe(f'{S}/sky/{f}.hdr');h,w,_=a.shape;L=a@np.array([.3,.59,.11],np.float32);u=L[:h//2];y,x=np.unravel_index(np.argmax(np.asarray(Image.fromarray(u).filter(ImageFilter.BoxBlur(3)) if False else u)),u.shape);el=90-180*(y+.5)/h
    a=np.roll(a,w//2-x,1);top=a[:int(h*.52)];ref=np.percentile(L[int(h*.1):int(h*.45)],60);c=aces(top/ref*ev*.62*np.array(warm,np.float32))**(1/2.2)
    im=Image.fromarray((c*255+.5).astype(np.uint8));im.save(f'{O}/sky_{k}.webp',quality=84,method=6)
    row=lambda e0,e1:c[int(h*(90-e1)/180):int(h*(90-e0)/180)]
    hx=lambda v:'#%02x%02x%02x'%tuple(int(q*255) for q in v);H=row(1,6);ww=w//8
    M[k]={'el':round(float(el),1),'hor':hx(np.concatenate([H[:,:w//2-ww],H[:,w//2+ww:]],1).mean((0,1))),'glow':hx(H[:,w//2-ww//2:w//2+ww//2].mean((0,1))),'top':hx(row(60,85).mean((0,1))),'frac':round(top.shape[0]/h,4)}
json.dump(M,open(f'{O}/sky.json','w'));print(M)
