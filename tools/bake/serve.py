"""轉檔用本機伺服器：python tools/bake/serve.py <素材資料夾> <輸出資料夾> [port]。只接受本機連線"""
import http.server,os,sys,re
A,O=sys.argv[1],sys.argv[2];H=os.path.dirname(os.path.abspath(__file__))
class S(http.server.SimpleHTTPRequestHandler):
    def translate_path(self,p):
        p=p.split('?')[0].lstrip('/')
        base=H if p.startswith('bake/') else A
        q=os.path.normpath(os.path.join(base,p[5:] if p.startswith('bake/') else p))
        return q if q.startswith(os.path.normpath(base)) else base
    def end_headers(self):self.send_header('Cache-Control','no-store');super().end_headers()
    def do_POST(self):
        n=os.path.basename(self.path)
        if not re.fullmatch(r'[\w.-]+',n):self.send_error(400);return
        open(os.path.join(O,n),'wb').write(self.rfile.read(int(self.headers['Content-Length'])));self.send_response(200);self.end_headers()
    def log_message(self,*a):pass
http.server.ThreadingHTTPServer(('127.0.0.1',int(sys.argv[3]) if len(sys.argv)>3 else 8140),S).serve_forever()
