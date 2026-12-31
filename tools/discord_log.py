"""把 js/version.js 新增的更新紀錄貼到 Discord（由 .github/workflows/discord.yml 執行）。
只看內容、不發送：python tools/discord_log.py --print [幾個版本]"""
import json,os,re,subprocess,sys,time,urllib.error,urllib.request
LOG='js/version.js';SITE=os.environ.get('SITE') or 'https://smarteason.github.io/racing/'
UA='changelog-notifier/1.0'
WAIT=float(os.environ.get('WAIT') or 15)   # 每隔幾秒檢查一次網站
S=r"'(?:[^'\\]|\\.)*'"
un=lambda s:re.sub(r'\\(.)',r'\1',s[1:-1])

def parse(src):
    """回傳 [{v,d,t,c}]，新的在前"""
    out=[{'v':un(m[1]),'d':un(m[2]),'t':un(m[3]),'c':[un(x) for x in re.findall(S,m[4])]}
         for m in re.finditer(rf"\{{v:({S}),d:({S}),t:({S}),c:\[((?:{S}|[\s,])*)\]\}}",src)]
    n=len(re.findall(r"\{v:'",src))
    if not out or len(out)!=n:sys.exit(f'{LOG} 有 {n} 筆紀錄，但只讀懂 {len(out)} 筆，請檢查格式')
    return out

def pick(now):
    """手動執行：最新 COUNT 筆；推送觸發：和推送前相比多出來的版本"""
    before=os.environ.get('BEFORE','')
    if not before:return now[:max(1,min(10,int(os.environ.get('COUNT') or 1)))]
    old=subprocess.run(['git','show',f'{before}:{LOG}'],capture_output=True)
    if old.returncode:return now[:1]   # 找不到推送前的版本（例如歷史被改寫）：只發最新一筆
    seen={e['v'] for e in parse(old.stdout.decode('utf8'))}
    return [e for e in now if e['v'] not in seen][:10]

def embed(e):
    text='';left=0
    for i,c in enumerate(e['c']):
        line=f'• {c}\n'
        if len(text)+len(line)>3900:left=len(e['c'])-i;break
        text+=line
    if left:text+=f'…還有 {left} 項，請看遊戲內的更新紀錄'
    return {'title':f"v{e['v']}　{e['t']}"[:256],'url':SITE,'description':text,'color':0xF0B429,'footer':{'text':e['d']}}

def live(v):
    """等網站真的換成新版再通知，朋友點進去才不會看到舊的；最多檢查 48 次（約 12 分鐘）"""
    for _ in range(48):
        try:
            r=urllib.request.Request(f'{SITE}{LOG}?t={int(time.time())}',headers={'User-Agent':UA})
            if f"{{v:'{v}'" in urllib.request.urlopen(r,timeout=20).read().decode('utf8'):return True
        except OSError as e:print('網站暫時連不上：',e)
        time.sleep(WAIT)
    return False

def send(hook,body):
    for _ in range(5):
        r=urllib.request.Request(hook,json.dumps(body).encode(),{'Content-Type':'application/json','User-Agent':UA})
        try:urllib.request.urlopen(r,timeout=20).close();return
        except urllib.error.HTTPError as e:
            if e.code==429 or e.code>=500:time.sleep(min(30,float(e.headers.get('Retry-After') or 3)));continue
            sys.exit(f'Discord 拒絕這則訊息（HTTP {e.code}）。401 或 404 代表 Webhook 網址錯誤或已被刪除')
        except OSError:print('連不上 Discord，重試');time.sleep(3)
    sys.exit('試了 5 次都沒有送出')

def main():
    show='--print' in sys.argv
    if show:
        a=sys.argv[sys.argv.index('--print')+1:];os.environ.pop('BEFORE',None);os.environ['COUNT']=a[0] if a else '1'
    new=pick(parse(open(LOG,encoding='utf8').read()))[::-1]   # 舊的先貼，最新的在最下面
    if not new:print('沒有新版本，不發送');return
    msgs=[{'username':'跑山 136 更新','embeds':[embed(e)],'allowed_mentions':{'parse':[]}} for e in new]
    msgs[-1]['content']=f"🏍️ **跑山 136 更新到 v{new[-1]['v']}**，點這裡玩：{SITE}"
    if show:print(json.dumps(msgs,ensure_ascii=False,indent=1));return
    hook=os.environ.get('DISCORD_WEBHOOK','').strip()
    if not hook:sys.exit('還沒設定 DISCORD_WEBHOOK：到 GitHub 的 Settings → Secrets and variables → Actions 新增')
    if not re.match(r'https?://[^/\s]+/\S+$',hook):sys.exit('DISCORD_WEBHOOK 不是正確的網址，請重新複製整段 Webhook 網址')
    if not live(new[-1]['v']):print('::warning::等了很久網站還沒更新，先發通知')
    for m in msgs:send(hook,m);time.sleep(1)
    print('已發送：'+'、'.join('v'+e['v'] for e in new))
if __name__=='__main__':main()
