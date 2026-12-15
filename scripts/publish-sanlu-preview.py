"""Append only the accepted Sanlu pilot to the currently published site."""
from pathlib import Path,PurePosixPath
from hashlib import sha256
import json,sys,urllib.request,concurrent.futures as cf,time
from urllib.parse import quote
BASE="https://qookey109-pixel.github.io/car/"
PREFIX="sanlu-preview-09e48d0/"
ROOT_SHA="0609bcb3f8fef3989fb489a152393c56301ce93a"
CANDIDATE="09e48d0fd33ea77ad384244776324bd4350a6c06"
def digest(b):return sha256(b).hexdigest()
def get(p):
    q=PurePosixPath(p)
    assert not q.is_absolute() and ".." not in q.parts and p==q.as_posix()
    url=BASE+quote(p,safe="/")
    for i in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url,headers={"Cache-Control":"no-cache","User-Agent":"Car-Sanlu-Preview"}),timeout=25) as r:
                assert r.status==200 and r.geturl()==url
                return r.read()
        except OSError:
            if i==2:raise
            time.sleep(2)
def inventory(root):
    return {p.relative_to(root).as_posix():digest(p.read_bytes()) for p in root.rglob("*") if p.is_file()}
def verify(item):
    p,h=item;b=get(p)
    if digest(b)!=h:raise RuntimeError("Published content mismatch: "+p)
    return p,b
receipt=Path("sanlu-publication-receipt.json")
if "--verify" in sys.argv:
    expected=json.loads(receipt.read_text())["published"]
    for i in range(8):
        try:
            with cf.ThreadPoolExecutor(max_workers=12) as e:list(e.map(verify,expected.items()))
            break
        except Exception:
            if i==7:raise
            time.sleep(15)
    print("Verified all",len(expected),"published files including unchanged root marker")
    sys.exit(0)
prior=json.loads(Path("previous/root-release-receipt.json").read_text())["published"]
assert len(prior)>=177 and "index.html" in prior and "RELEASE_SHA.txt" in prior
assert prior["RELEASE_SHA.txt"]==digest((ROOT_SHA+"\n").encode())
assert not any(p.startswith(PREFIX) for p in prior)
site=Path("site")
assert not site.exists()
with cf.ThreadPoolExecutor(max_workers=12) as e:
    for p,b in e.map(verify,prior.items()):
        target=site/p;target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(b)
assert inventory(site)==prior
build=Path("dist-sanlu-lab")
assert (build/"sanlu-lab/index.html").is_file()
assert b'OSM' in (build/"sanlu-lab/index.html").read_bytes()
assert digest(Path("data/sanlu/generated-scene.json").read_bytes())=="a90f067a0315a1ad59abcd82f88a566391737418ff5a5942a0cc3bf4aa37cc87"
# Publish the exact ODbL source extract and attribution, not private test logs.
import shutil
shutil.copytree(build,site/PREFIX)
credit=site/PREFIX/"source"
credit.mkdir()
shutil.copyfile("aleph-evidence/map.osm",credit/"map.osm")
shutil.copyfile("data/sanlu/generated-scene.json",credit/"generated-scene.json")
(credit/"README.txt").write_text("© OpenStreetMap contributors. ODbL 1.0: https://opendatacommons.org/licenses/odbl/1-0/\nhttps://www.openstreetmap.org/copyright\nDerived from Geofabrik Taiwan via Aleph. Visual pilot; height/width estimates, not complete street survey.\n")
(site/PREFIX/"PREVIEW_SHA.txt").write_text(CANDIDATE+"\n")
# Simple accessible entry with a preview warning; original garage untouched.
(site/PREFIX/"index.html").write_text("""<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Car 三重街景預覽</title><style>body{font:17px system-ui,sans-serif;max-width:560px;margin:12vh auto;padding:20px;line-height:1.6;background:#eaf4f9;color:#142e40}a{display:block;margin:16px 0;padding:14px;background:#174d76;color:white;border-radius:10px;text-decoration:none}small{font-size:14px}</style><h1>三重街景｜早期預覽</h1><p>324.41 公尺真實道路環線、2 棟 OSM 建築輪廓。尚未完成店面、騎樓、完整街景及建築碰撞。預覽不寫入原有個人紀錄。</p><a href="sanlu-lab/">開始試駕</a><a href="../">返回正式車庫</a><small>鍵盤 WASD／手機方向與油門按鈕。© OpenStreetMap contributors · ODbL <a href="source/README.txt">資料來源</a></small></html>""",encoding="utf8")
after=inventory(site)
assert all(after[p]==h for p,h in prior.items())
assert all(p.startswith(PREFIX) for p in after.keys()-prior.keys())
receipt.write_text(json.dumps({"prior":prior,"published":after,"candidate":CANDIDATE},indent=2)+"\n")
print("Preserved",len(prior),"files; appended",len(after)-len(prior),"preview files")
