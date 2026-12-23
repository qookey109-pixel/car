"""Add the Sanchong district preview beside the published site without changing any published file."""
from pathlib import Path,PurePosixPath
from hashlib import sha256
from urllib.parse import quote
import concurrent.futures as cf,json,os,sys,time,urllib.request,shutil
BASE="https://qookey109-pixel.github.io/car/"
ROOT="398b17bc1170d0cd40792c269c8b9a3465f06713"
SOURCE="d0aaaf6cf52d723bdda53d1a5fb061576619bf8e"
PREFIX=os.environ["PREFIX"]
site=Path("site");receipt=Path("sanchong-preview-receipt.json")
def digest(b):return sha256(b).hexdigest()
def inventory(root):return {p.relative_to(root).as_posix():digest(p.read_bytes()) for p in root.rglob("*") if p.is_file()}
def get(p):
    q=PurePosixPath(p)
    assert not q.is_absolute() and ".." not in q.parts and p==q.as_posix()
    url=BASE+quote(p,safe="/")
    for n in range(3):
        try:
            req=urllib.request.Request(url,headers={"Cache-Control":"no-cache","User-Agent":"Car-Preview-Release"})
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
    print("Verified",len(expected),"published files; root marker unchanged",ROOT)
    sys.exit()
old=json.loads(Path("previous/sanchong-preview-receipt.json").read_text())["published"]
assert any(p.startswith("sanchong-preview-ddc5715/") for p in old),"Prior receipt is not the previous district preview"
assert old["RELEASE_SHA.txt"]==digest((ROOT+"\n").encode()),"Prior receipt is not on the kart root"
assert not site.exists()
assert not any(p.startswith(PREFIX+"/") for p in old),"Preview path already published"
# Every published file must still be live byte-for-byte before anything is deployed.
with cf.ThreadPoolExecutor(max_workers=12) as e:
    for p,b in e.map(verify,old.items()):
        dest=site/p;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(b)
assert inventory(site)==old
dist=Path("dist/sanchong")
html=(dist/"index.html").read_bytes()
for marker in ("三重街區".encode(),b'id="courseSelect"',b"OpenStreetMap"):
    assert marker in html,marker
shutil.copytree(dist,site/PREFIX)
after=inventory(site)
assert all(after[p]==h for p,h in old.items()),"A published file would change"
assert all(p.startswith(PREFIX+"/") for p in after.keys()-old.keys())
receipt.write_text(json.dumps({"prior":old,"published":after,"root_source":ROOT,"preview_source":SOURCE,"preview_path":PREFIX},indent=2)+"\n")
print("Preserved",len(old),"published files; added",len(after)-len(old),"preview files under",PREFIX)
