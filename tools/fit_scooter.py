"""白牌動力校準：給定 0-80、0-100（秒）與極速（km/h），求推力曲線參數 b、x（physics.js 的 drive()）。用法：python tools/fit_scooter.py"""
M,G,CD=195,9.81,.27
ss=lambda a,b,v:(lambda t:t*t*(3-2*t))(max(0,min(1,(v-a)/(b-a))))
def acc(v,top,b,x):return (b*(1-(v*3.6/top)**2)+x*(1-ss(52,90,v*3.6)))*min(1,.6+v*.16)
def force(v,top,b,x):return max(0,M*acc(v,top,b,x)+CD*v*v+M*G*.014)
def run(top,b,x):
    v=t=thr=0;o={};dt=1/120
    while v*3.6<100 and t<60:
        thr=min(1,thr+2.8*dt);v=max(0,v+(thr*force(v,top,b,x)-CD*v*v-M*G*.014)/M*dt);t+=dt
        if v*3.6>=80 and 80 not in o:o[80]=t
    o[100]=t;return o
def bis(f,lo,hi):
    for _ in range(40):
        m=(lo+hi)/2
        if f(m)>0:lo=m
        else:hi=m
    return m
for n,(t80,t100,top) in enumerate([(7.0,16.5,125),(5.9,15.8,135),(4.5,14.5,142),(3.6,12.5,150)]):
    b,x=1,3
    for _ in range(12):
        x=bis(lambda q:run(top,b,q)[80]-t80,0,12);b=bis(lambda q:(lambda r:r[100]-r.get(80,0)-(t100-t80))(run(top,q,x)),.3,4)
    r=run(top,b,x);P=max(force(v/10,top,b,x)*v/10 for v in range(1,390));print(n,'top',top,'b %.4f x %.4f'%(b,x),r,'起步 %.2f m/s2'%acc(5,top,b,x),'最大馬力 %.1f 匹'%(P/735.5))
