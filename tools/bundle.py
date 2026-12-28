"""把遊戲打包成單一 HTML：dist/paoshan136.html"""
import re,os,hashlib
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
h=open('index.html',encoding='utf8',newline='').read()
# 依檔案內容加上 ?v=，更新網站後瀏覽器不會混用新舊檔案
def ver(m):
    return m[1]+m[2]+'?v='+hashlib.md5(open(m[2],'rb').read()).hexdigest()[:8]+'"'
h=re.sub(r'((?:src|href)=")((?:js|lib)/[^"?]+|style\.css)(?:\?v=\w+)?"',ver,h)
open('index.html','w',encoding='utf8',newline='').write(h)
h=re.sub(r'\?v=\w+"','"',h)
h=h.replace('<link rel="stylesheet" href="style.css">','<style>'+open('style.css',encoding='utf8').read()+'</style>')
def sub(m):
    s=open(m[1],encoding='utf8').read()
    return '<script>'+s.replace('</script','<\\/script')+'</script>'
h=re.sub(r'<script src="([^"]+)"></script>',sub,h)
os.makedirs('dist',exist_ok=True);open('dist/paoshan136.html','w',encoding='utf8').write(h);print(len(h.encode())//1024,'KB')
