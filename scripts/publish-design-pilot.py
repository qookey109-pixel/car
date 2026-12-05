import concurrent.futures as cf
import hashlib, json, shutil, sys, time, urllib.request, urllib.error
from pathlib import Path, PurePosixPath
from urllib.parse import quote, urljoin
from html.parser import HTMLParser

BASE='https://qookey109-pixel.github.io/car/'
PREFIX='design-pilot-df1c9dc'
SHA='df1c9dc0a954c06024e30b29ecf4a6bf34d4163f'
OLD=Path('preserved-site')
SITE=Path('site')
manifest=json.loads(Path('docs/PAGES_ARCHIVE_37501942189.json').read_text())
previous=json.loads(Path('previous-evidence/preservation.json').read_text())
assert previous['candidate_sha']=='75560a29ccc34520e4f49f606f04f90605358397'
previous_hashes=previous['published']
paths=sorted(previous_hashes)
assert len(paths)==len(set(paths))==166
assert set(manifest['paths']).issubset(paths)
assert not any(p.startswith(PREFIX+'/') for p in paths)
assert all(p.startswith(('v0.9.7-30d485f/','v0.9.8-1099a9d/','v0.10.0-590093e/','v0.10.1-75560a2/')) for p in set(paths)-set(manifest['paths']))
assert all(len(h)==64 for h in previous_hashes.values())
def digest(b): return hashlib.sha256(b).hexdigest()
def get(rel, optional=False):
    url=urljoin(BASE,quote(rel,safe='/'))
    for attempt in range(3):
        try:
            req=urllib.request.Request(url,headers={'User-Agent':'car-immutable-preview-verifier','Cache-Control':'no-cache','Accept-Encoding':'identity'})
            with urllib.request.urlopen(req,timeout=25) as response:
                if response.status!=200 or response.geturl().split('?')[0]!=url:
                    raise RuntimeError(f'Unexpected response: {rel} {response.status} {response.geturl()}')
                return response.read()
        except urllib.error.HTTPError as e:
            if optional and e.code==404: return None
            if attempt==2: raise
        except OSError:
            if attempt==2: raise
        time.sleep(attempt+1)
def safe(rel):
    p=PurePosixPath(rel)
    assert not p.is_absolute() and '..' not in p.parts and rel==p.as_posix()
    return rel
def inventory(root):
    return {p.relative_to(root).as_posix():digest(p.read_bytes()) for p in root.rglob('*') if p.is_file()}
class Links(HTMLParser):
    def __init__(self): super().__init__(); self.links=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='script' and a.get('src'): self.links.append(a['src'])
        if tag=='link' and a.get('href') and a.get('rel') in ('stylesheet','modulepreload'): self.links.append(a['href'])
def verify_all(expected):
    def check(item):
        p,h=item
        actual=digest(get(p))
        if actual!=h: raise RuntimeError('Published bytes mismatch '+p)
    with cf.ThreadPoolExecutor(max_workers=8) as pool:
        list(pool.map(check,expected.items()))
if '--verify' in sys.argv:
    expected=json.loads(Path('preservation.json').read_text())['published']
    for attempt in range(5):
        try: verify_all(expected); break
        except Exception:
            if attempt==4: raise
            time.sleep(15)
    assert get(PREFIX+'/PREVIEW_SHA.txt').decode().strip()==SHA
    print('LIVE PASS: all',len(expected),'files match SHA256; exact candidate',SHA)
    sys.exit(0)

# Every prior archive file is mandatory. No silent skips.
def mirror(rel):
    safe(rel); data=get(rel); target=OLD/rel;target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(data)
with cf.ThreadPoolExecutor(max_workers=8) as pool: list(pool.map(mirror,paths))
assert inventory(OLD)==previous_hashes, 'Live prior file hash mismatch; deployment blocked'
for p in paths:
    if p.endswith('/PREVIEW_SHA.txt'):
        assert (OLD/p).read_text().strip().startswith(p.split('/')[0].rsplit('-',1)[-1])
    if p.endswith('index.html'):
        parser=Links();parser.feed((OLD/p).read_text())
        for link in parser.links:
            u=urljoin(BASE+p,link)
            if u.startswith(BASE): assert u[len(BASE):] in paths,(p,link)
# Other known previews must not be silently removed. Unexpected presence blocks deploy.
for extra in manifest['additionalKnownPreviewPrefixes']+[PREFIX]:
    if get(extra+'/index.html',optional=True) is not None or get(extra+'/PREVIEW_SHA.txt',optional=True) is not None:
        raise RuntimeError('Unaccounted or already-published preview '+extra)
# Verify every byte in the exact release artifact, including optional GLB and chunks.
pkg=Path('candidate-package')
receipt=json.loads((pkg/'SHA256_MANIFEST.json').read_text())
assert receipt['source_sha']==SHA
expected={safe(x['path']):x['sha256'] for x in receipt['files']}
assert inventory(pkg/'site')==expected
assert (pkg/'site/PREVIEW_SHA.txt').read_text().strip()==SHA
assert sum(p.stat().st_size for p in (pkg/'site').rglob('*') if p.is_file())<=1_000_100
shutil.copytree(OLD,SITE)
shutil.copytree(pkg/'site',SITE/PREFIX)
old=inventory(OLD); merged=inventory(SITE)
assert all(merged[k]==v for k,v in old.items())
assert set(merged)==set(old)|{PREFIX+'/'+p for p in expected}
Path('preservation.json').write_text(json.dumps({'previous_run':46621371939,'candidate_sha':SHA,'preserved':old,'published':merged},indent=2)+'\n')
print('PREFLIGHT PASS:',len(old),'preserved files;',len(expected),'new files; no root or historical overwrite')
