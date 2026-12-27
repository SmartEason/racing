"""把遊戲打包成單一 HTML：dist/paoshan136.html"""
import re,os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
h=open('index.html',encoding='utf8').read()
h=h.replace('<link rel="stylesheet" href="style.css">','<style>'+open('style.css',encoding='utf8').read()+'</style>')
def sub(m):
    s=open(m[1],encoding='utf8').read()
    return '<script>'+s.replace('</script','<\\/script')+'</script>'
h=re.sub(r'<script src="([^"]+)"></script>',sub,h)
os.makedirs('dist',exist_ok=True);open('dist/paoshan136.html','w',encoding='utf8').write(h);print(len(h.encode())//1024,'KB')
