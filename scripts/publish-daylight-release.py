"""Publish the exact tested root and append the accepted Sanlu daylight preview."""
from pathlib import Path,PurePosixPath
from hashlib import sha256
from urllib.parse import quote
import concurrent.futures as cf,json,sys,time,urllib.request,shutil
BASE="https://qookey109-pixel.github.io/car/"
ROOT="c3e79710336008602172f62619d9fc4f9399817d"
SANLU="bbc723397e97a2a4f345af51fd1ef6c4895243d0"
PREFIX="sanlu-preview-bbc7233/"
OLD_PREFIX="sanlu-preview-09e48d0/"
ALLOWED={"index.html","RELEASE_SHA.txt","submission/index.html"}
site=Path("site")
backup=Path("rollback-site")
receipt=Path("daylight-release-receipt.json")
def digest(data):return sha256(data).hexdigest()
def inventory(root):return {p.relative_to(root).as_posix():digest(p.read_bytes()) for p in root.rglob("*") if p.is_file()}
def get(p):
    q=PurePosixPath(p)
    assert not q.is_absolute() and ".." not in q.parts and p==q.as_posix()
    url=BASE+quote(p,safe="/")
    for n in range(3):
        try:
            req=urllib.request.Request(url,headers={"Cache-Control":"no-cache","User-Agent":"Car-Daylight-Release"})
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
    assert get(PREFIX+"PREVIEW_SHA.txt").decode().strip()==SANLU
    print("Verified",len(expected),"published files, root and preview markers")
    sys.exit()
previous=json.loads(Path("previous/sanlu-publication-receipt.json").read_text())
old=previous["published"]
assert previous["candidate"]=="09e48d0fd33ea77ad384244776324bd4350a6c06"
assert old["RELEASE_SHA.txt"]==digest(b"0609bcb3f8fef3989fb489a152393c56301ce93a\n")
assert OLD_PREFIX+"index.html" in old and OLD_PREFIX+"source/map.osm" in old
assert not any(p.startswith(PREFIX) for p in old)
assert not site.exists() and not backup.exists()
with cf.ThreadPoolExecutor(max_workers=12) as e:
    for p,b in e.map(verify,old.items()):
        for root in (site,backup):
            dest=root/p;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(b)
assert inventory(backup)==old
dist=Path("dist")
assert "三蘆標仔".encode() in (dist/"index.html").read_bytes()
assert b'id="timeOfDaySelect"' in (dist/"index.html").read_bytes()
assert b'id="startBridge"' in (dist/"index.html").read_bytes()
budget=json.loads(Path("test-results/asset-size.json").read_text())
assert budget["initialGzipBytes"]<=220000 and budget["totalBytes"]<=2000000
new=inventory(dist)
for row in budget["initialFiles"]+budget["optionalFiles"]:
    assert (dist/row["path"]).stat().st_size==row["bytes"]
assert set(new)=={r["path"] for r in budget["initialFiles"]+budget["optionalFiles"]}
for p,h in new.items():
    if p in old and old[p]!=h and p not in ALLOWED:raise RuntimeError("Unexpected overwrite: "+p)
    dest=site/p;dest.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(dist/p,dest)
(site/"RELEASE_SHA.txt").write_text(ROOT+"\n")
lab=Path("sanlu-source/dist-sanlu-lab")
assert (lab/"sanlu-lab/index.html").is_file()
assert b'id="timeOfDaySelect"' in (lab/"sanlu-lab/index.html").read_bytes()
shutil.copytree(lab,site/PREFIX)
(site/PREFIX/"PREVIEW_SHA.txt").write_text(SANLU+"\n")
(site/PREFIX/"index.html").write_text("""<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>三蘆標仔｜三重街景預覽</title><style>body{font:17px system-ui,sans-serif;max-width:560px;margin:10vh auto;padding:20px;line-height:1.6;background:#eaf4f9;color:#142e40}a{display:block;margin:16px 0;padding:14px;background:#174d76;color:white;border-radius:10px;text-decoration:none}</style><h1>三蘆標仔｜三重街景預覽</h1><p>324.41 公尺真實道路環線、2 棟 OSM 建築輪廓。早上、傍晚、晚上可切換。尚未完成完整街景與建築碰撞，預覽不寫入原有個人紀錄。</p><a href="sanlu-lab/">開始試駕</a><a href="../">返回正式車庫</a><small>© OpenStreetMap contributors · ODbL <a href="../sanlu-preview-09e48d0/source/README.txt">資料來源及原始圖資</a></small></html>""",encoding="utf8")
after=inventory(site)
assert all(after[p]==h for p,h in old.items() if p not in ALLOWED)
assert all(after[p]==h for p,h in new.items())
assert all(p in new or p.startswith(PREFIX) for p in after.keys()-old.keys())
receipt.write_text(json.dumps({"prior":old,"published":after,"root_source":ROOT,"sanlu_source":SANLU,"budget":budget},indent=2)+"\n")
print("Preserved",len(old)-len(ALLOWED),"prior files; appended",len(after)-len(old),"files")
