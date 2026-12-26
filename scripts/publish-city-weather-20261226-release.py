"""Publish the exact tested root (city-weather-20261226) while preserving every prior published file."""
from pathlib import Path,PurePosixPath
from hashlib import sha256
from urllib.parse import quote
import concurrent.futures as cf,json,sys,time,urllib.request,shutil
BASE="https://qookey109-pixel.github.io/car/"
ROOT="cbbba936f28b816bcb87a5361c72f228242349f0"
PRIOR_ROOT="22bc5d68084eeb1787b8d19b688d6946bc03703a"
ALLOWED={"index.html","RELEASE_SHA.txt","submission/index.html","sanchong/index.html","luzhou/index.html","sanlu/index.html"}
site=Path("site");backup=Path("rollback-site");receipt=Path("car-release-receipt.json")
def digest(b):return sha256(b).hexdigest()
def inventory(root):return {p.relative_to(root).as_posix():digest(p.read_bytes()) for p in root.rglob("*") if p.is_file()}
def get(p):
    q=PurePosixPath(p)
    assert not q.is_absolute() and ".." not in q.parts and p==q.as_posix()
    url=BASE+quote(p,safe="/")
    for n in range(3):
        try:
            req=urllib.request.Request(url,headers={"Cache-Control":"no-cache","User-Agent":"Car-Release"})
            with urllib.request.urlopen(req,timeout=25) as r:
                assert r.status==200 and r.geturl()==url
                return r.read()
        except OSError:
            if n==2:raise
            time.sleep(2)
def verify(item):
    p,h=item;b=get(p)
    if digest(b)!=h:raise RuntimeError("Published bytes mismatch: "+p)
    return p,b
if "--verify" in sys.argv:
    expected=json.loads(receipt.read_text())["published"]
    for n in range(8):
        try:
            with cf.ThreadPoolExecutor(max_workers=12) as e:list(e.map(verify,expected.items()))
            break
        except Exception:
            if n==7:raise
            time.sleep(15)
    assert get("RELEASE_SHA.txt").decode().strip()==ROOT
    print("Verified",len(expected),"published files and root marker",ROOT)
    sys.exit()
old=json.loads(Path("previous/car-release-receipt.json").read_text())["published"]
assert old["RELEASE_SHA.txt"]==digest((PRIOR_ROOT+"\n").encode()),"Prior receipt is not the expected root"
assert "sanchong/index.html" in old,"Prior receipt lacks the district"
assert not site.exists() and not backup.exists()
# Every prior file must still be live byte-for-byte before anything is replaced.
with cf.ThreadPoolExecutor(max_workers=12) as e:
    for p,b in e.map(verify,old.items()):
        for root in (site,backup):
            dest=root/p;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(b)
assert inventory(backup)==old
dist=Path("dist")
html=(dist/"index.html").read_bytes()
for marker in ("三蘆標仔".encode(),b'id="timeOfDaySelect"',b'id="startBridge"',"甩尾（集氮氣）".encode(),b'href="./sanchong/"'):
    assert marker in html,marker
assert any("煞車／甩尾".encode() in f.read_bytes() for f in (dist/"assets").glob("*.js"))
assert any(b"PopUps" in f.read_bytes() for f in (dist/"assets").glob("CarBody-*.js")),"new car missing"
assert (dist/"sanlu/index.html").exists()
assert any("颱風天".encode() in f.read_bytes() for f in (dist/"assets").glob("*.js")),"weather missing"
budget=json.loads(Path("test-results/asset-size.json").read_text())
assert budget["initialGzipBytes"]<=220000 and budget["totalBytes"]<=2000000
new=inventory(dist)
assert set(new)=={r["path"] for r in budget["initialFiles"]+budget["optionalFiles"]}
for p,h in new.items():
    if p in old and old[p]!=h and p not in ALLOWED:raise RuntimeError("Unexpected overwrite: "+p)
    dest=site/p;dest.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(dist/p,dest)
(site/"RELEASE_SHA.txt").write_text(ROOT+"\n")
after=inventory(site)
assert all(after[p]==h for p,h in old.items() if p not in ALLOWED)
assert all(after[p]==h for p,h in new.items())
assert all(p in new for p in after.keys()-old.keys())
receipt.write_text(json.dumps({"prior":old,"published":after,"root_source":ROOT,"prior_root":PRIOR_ROOT,"budget":budget},indent=2)+"\n")
print("Preserved",len(set(old)-ALLOWED),"prior files; added",len(after.keys()-old.keys()),"new files")
