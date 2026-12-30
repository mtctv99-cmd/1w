"""Verify actual delivered static assets via local isolated HTTP, no mock state."""
from pathlib import Path
import http.server, threading, urllib.request, hashlib, functools, json
root=Path(__file__).resolve().parents[1]/'web'
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root)))
threading.Thread(target=srv.serve_forever,daemon=True).start()
try:
    base=f'http://127.0.0.1:{srv.server_port}/'
    paths=['world-map.html','local-atlas.json','ground/index.json','ground-raster-stream.js','outdoor-ground.js','ground-render-revision.js','game.js']
    d=json.loads((root/'local-atlas.json').read_text());paths+=list(d['texture_sources'])
    m=json.loads((root/'ground/index.json').read_text());paths+=['ground/'+e['path'] for e in m['entries']]
    n=0
    for path in paths:
        actual=(root/path).read_bytes();digest=hashlib.sha256(actual).hexdigest()
        with urllib.request.urlopen(base+path+'?v='+digest) as r:
            data=r.read();assert r.status==200
        assert hashlib.sha256(data).hexdigest()==digest and data==actual,path
        n+=len(data)
    print('PASS actual static HTTP',len(paths),'paths',n,'bytes SHA exact')
finally:
    srv.shutdown();srv.server_close()
