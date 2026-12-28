"""把轉好的貼圖與模型包成 js/assets.js（直接開檔案也能用）。用法：python tools/build_assets.py <輸出資料夾>"""
import sys,os,base64,json
D=sys.argv[1];I={};B={};M={}
for f in sorted(os.listdir(D)):
    n,e=os.path.splitext(f);p=os.path.join(D,f)
    if e=='.webp':I[n]='data:image/webp;base64,'+base64.b64encode(open(p,'rb').read()).decode()
    elif e=='.bin':B[n]=base64.b64encode(open(p,'rb').read()).decode()
    elif e=='.json':M[n]=json.load(open(p,encoding='utf8'))
s='/* 自動產生：tools/build_assets.py。素材來源與授權見 CREDITS.md */\nwindow.ASSETS='+json.dumps({'img':I,'bin':B,'meta':M},separators=(',',':'),ensure_ascii=False)+';\n'
open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','js','assets.js'),'w',encoding='utf8',newline='').write(s);print(len(s)//1024,'KB',list(I),list(B))
