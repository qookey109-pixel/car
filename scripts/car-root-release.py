import concurrent.futures as cf
from hashlib import sha256
from pathlib import Path, PurePosixPath
import json, os, sys, time, urllib.request
from urllib.parse import quote
BASE="https://qookey109-pixel.github.io/car/"
site=Path("site")
def digest(b): return sha256(b).hexdigest()
def get(rel):
    p=PurePosixPath(rel)
    assert not p.is_absolute() and ".." not in p.parts and rel==p.as_posix()
    u=BASE+quote(rel,safe="/")
    for n in range(3):
        try:
            req=urllib.request.Request(u,headers={"Cache-Control":"no-cache","User-Agent":"Car-Root-Release"})
            with urllib.request.urlopen(req,timeout=25) as r:
                assert r.status==200 and r.geturl()==u
                return r.read()
        except OSError:
            if n==2: raise
            time.sleep(2)
def inventory(root):
    return {p.relative_to(root).as_posix():digest(p.read_bytes()) for p in root.rglob("*") if p.is_file()}
def verify(item):
    p,h=item
    b=get(p)
    if digest(b)!=h: raise RuntimeError("Published content mismatch: "+p)
    return p,b
if "--verify" in sys.argv:
    targets=json.loads(Path("root-release-receipt.json").read_text())["published"]
    for n in range(8):
        try:
            with cf.ThreadPoolExecutor(max_workers=12) as ex: list(ex.map(verify,targets.items()))
            break
        except Exception:
            if n==7: raise
            time.sleep(15)
    assert get("RELEASE_SHA.txt").decode().strip()==os.environ["GITHUB_SHA"]
    print("Verified original URL and all",len(targets),"files")
    sys.exit()
prior=json.loads(Path("previous/preservation.json").read_text())
assert prior["candidate_sha"]=="df1c9dc0a954c06024e30b29ecf4a6bf34d4163f"
old=prior["published"]
assert len(old)==177 and "index.html" in old
backup=Path("rollback-site")
with cf.ThreadPoolExecutor(max_workers=12) as ex:
    for p,b in ex.map(verify,old.items()):
        for tree in (site,backup):
            q=tree/p; q.parent.mkdir(parents=True,exist_ok=True); q.write_bytes(b)
new=inventory(Path("dist"))
assert sum((Path("dist")/p).stat().st_size for p in new)<=5_000_000
assert b'id="startBridge"' in Path("dist/index.html").read_bytes()
for p,h in new.items():
    if p in old and h!=old[p] and p!="index.html": raise RuntimeError("Non-index path collision: "+p)
    q=site/p; q.parent.mkdir(parents=True,exist_ok=True); q.write_bytes((Path("dist")/p).read_bytes())
assert not (site/"RELEASE_SHA.txt").exists()
(site/"RELEASE_SHA.txt").write_text(os.environ["GITHUB_SHA"]+"\n")
after=inventory(site)
assert all(after[k]==v for k,v in old.items() if k!="index.html")
assert all(after[k]==v for k,v in new.items() if k!="index.html")
assert inventory(backup)==old
Path("root-release-receipt.json").write_text(json.dumps({"prior":old,"published":after},indent=2)+"\n")
