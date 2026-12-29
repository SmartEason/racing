"""只更新 js/assets.js 裡的騎士模型，其他素材不動。用法：python tools/put_rider.py <rider.html 的輸出資料夾>"""
import sys,os,base64,json
D=sys.argv[1];F=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','js','assets.js')
s=open(F,encoding='utf8',newline='').read();a=s.index('window.ASSETS=')+14;b=s.rindex(';');j=json.loads(s[a:b])
for n in('rider10','rider18'):
    j['bin'][n]=base64.b64encode(open(os.path.join(D,n+'.bin'),'rb').read()).decode();j['meta'][n]=json.load(open(os.path.join(D,n+'.json'),encoding='utf8'))
o=s[:a]+json.dumps(j,separators=(',',':'),ensure_ascii=False)+s[b:]
open(F,'w',encoding='utf8',newline='').write(o);print(len(s)//1024,'->',len(o)//1024,'KB')
