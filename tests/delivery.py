"""Verify transfer encodings without relying on the browser's decompression."""
from hashlib import sha256
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError
import gzip, re, subprocess, sys

base = sys.argv[1].rstrip("/") + "/"
page = base + "playground/"
def get(url, coding="identity"):
    with urlopen(Request(url, headers={"Accept-Encoding":coding}),timeout=30) as r:
        return r.read(), r.headers

homepage,h = get(base)
assert b'href="/playground/"' in homepage and 'wasm-unsafe-eval' not in h['Content-Security-Policy']
index,h = get(page)
assert 'wasm-unsafe-eval' in h['Content-Security-Policy'] and b'Proof playground' in index
assert b'/playground/api.json' in get(base+'llms.txt')[0]
assert b'property="og:image" content="https://rattleshed.dev/playground/playground-card.png"' in index
card,headers = get(page+'playground-card.png')
assert headers['Content-Type'].split(';')[0]=='image/png' and card.startswith(b'\x89PNG\r\n\x1a\n')
js,h = get(page+'check.mjs')
assert 'javascript' in h['Content-Type']
name=re.search(rb'antt-[a-f0-9]{16}\.wasm',js)[0].decode()
expected=Path('build/antt.wasm').read_bytes()
assert name=='antt-'+sha256(expected).hexdigest()[:16]+'.wasm'
for coding in ('br','gzip','identity','br;q=0, gzip'):
    data,h=get(page+name,coding)
    encoding = h.get('Content-Encoding','identity')
    assert encoding==('gzip' if ',' in coding else coding), h
    assert h['Content-Type']=='application/wasm'
    assert 'immutable' in h['Cache-Control'] and 'Accept-Encoding' in h['Vary']
    print(name,coding,len(data))
    if encoding=='br':
        data=subprocess.run(['node','-e','process.stdout.write(require("zlib").brotliDecompressSync(require("fs").readFileSync(0)))'],input=data,stdout=subprocess.PIPE,check=True).stdout
    elif encoding=='gzip':
        data=gzip.decompress(data)
    assert data==expected
for path in ('server.mjs','adapter/lib.rs','build/package/agent.py','playground/'+name+'.br'):
    try:
        get(base+path)
    except HTTPError as e:
        assert e.code==404
    else:
        raise AssertionError(path)
