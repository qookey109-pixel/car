"""Publish the exact tested root (no-foreign-speech-20270101) while preserving every prior published file."""
from pathlib import Path,PurePosixPath
from hashlib import sha256
from urllib.parse import quote
import concurrent.futures as cf,json,sys,time,urllib.request,shutil
BASE="https://qookey109-pixel.github.io/car/"
ROOT="e27c12feafe139fcfd89d278bf4d45547ad08fa5"
PRIOR_ROOT="cd9f1faf7b6c08dd4677a27c76d39007c4896273"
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
for marker in ("三蘆標仔".encode(),b'href="./sanlu/"',b'href="./sanlu/?race"'):
    assert marker in html,marker
for gone in ("城市賽道","跨橋","startGame"):
    assert gone.encode() not in html,gone
for old_page in ("sanchong","luzhou"):
    assert b"../sanlu/" in (dist/old_page/"index.html").read_bytes(),old_page
js=[f.read_bytes() for f in (dist/"assets").glob("*.js")]
for name,token in (("brake","煞車／甩尾"),("weather","颱風天"),("route picker","挑路線比賽")):
    assert any(token.encode() in b for b in js),name+" missing"
# The shape of the car is a file of its own since the view from the seat uses it too.
shape=[f for f in (dist/"assets").glob("carShape-*.js") if b"PopUps" in f.read_bytes()]
assert shape and any(shape[0].name.encode() in f.read_bytes() for f in (dist/"assets").glob("CarBody-*.js")),"new car missing"
assert any("按兩下 翻板".encode() in b for b in js),"trick key missing"
assert any("全果".encode() in b for b in js),"filling stations missing"
assert any("手電筒".encode() in b for b in js),"headlights missing"
assert len(list((dist/"assets").glob("fuck-*.mp3")))+sum(b.count(b"data:audio/mpeg") for b in js)>=4,"shouts missing"
assert any(b"gasman" in b and b"supercar" in b for b in js),"traffic vehicles missing"
assert any(b"skyward" in b and b"twirl" in b for b in js),"street people missing"
assert any(b"banyan" in b and b"camphor" in b for b in js),"new trees missing"
assert any(b"pupilbike" in b and b"decker" in b and b"bagman" in b for b in js),"bicycles and new vehicles missing"
assert any(b"cheerleader" in b and "安打！".encode() in b for b in js),"park life and baseball missing"
assert any("新北市政府民政局門牌".encode() in b for b in js),"source of the storeys missing"
assert any("永安涵洞".encode() in b or "\\u6c38\\u5b89\\u6db5\\u6d1e".encode() in b for b in js) and any("禁行機車".encode() in b for b in js),"culvert or 四維路 missing"
assert any(b"moto:.5," in b and b"cityMix" in b for b in js),"new sound levels missing"
def says(t):return any(t.encode() in b or t.encode("unicode_escape") in b for b in js)
assert says("有人叫了救護車") and says("馬上送醫院") and any(b"stretcher" in b for b in js),"ambulance missing"
assert says("跳車"),"jump over cars missing"
# The planted strips, and the houses and shops in their file of bytes.
for kind in ("real-places","open-map"):
    files=list((dist/"assets").glob(kind+"-*.bin"))
    assert len(files)==1 and files[0].stat().st_size>20000 and any(files[0].name.encode() in b for b in js),kind+" missing"
assert any(b"lattice" in b and b"medians" in b for b in js) and any(b"turf" in b for b in js),"planted strips missing"
# The six new kinds of people, their places and fights, and the line for adults on the front page.
assert any(b"slipper" in b and b"troupe" in b and b"inked" in b for b in js) and any(b"brawl" in b and b"parade" in b and b"hangout" in b for b in js),"new people or their places missing"
assert b"18+" in html,"line for adults missing"
# The gods, the lion dancers, the uncles in the road and the riders in melon helmets.
assert any(b"godwalk" in b and b"lionrear" in b for b in js) and any(b"bigdrum" in b for b in js) and any(b"gossip" in b for b in js) and any(b"melon" in b for b in js),"new figures missing"
# What flies overhead, and the rainbow.
assert any(b"pigeon" in b and b"egret" in b and b"ufo" in b and b"kite" in b for b in js) and says("剛剛那是什麼"),"sky missing"
# The quality levels: the choice in the pause panel, and the finer finish in a file of its own.
assert says("畫質") and any(b"cityQuality" in b for b in js) and len(list((dist/"assets").glob("finish-*.js")))==1,"quality levels missing"
# The modelled people: the kit exactly as it was tested, and the code that dresses them.
for name in ("mid.bin","mid-c.webp","mid-n.webp"):
    assert (dist/"people"/name).read_bytes()==(Path("public/people")/name).read_bytes(),"people kit mismatch: "+name
assert len(list((dist/"assets").glob("fineWorker-*.js")))==1 and any(b"people/" in b and b"-c.webp" in b for b in js),"modelled people missing"
# The animals of the street, in a file of their own.
assert len(list((dist/"assets").glob("petScene-*.js")))==1 and any(b"tugou" in b and b"dachs" in b and b"longcat" in b for b in js),"animals missing"
# The markets that open and close by the clock, their stalls, and the late kitchens.
assert all(says(t) for t in ("三和夜市","薑母鴨","熱炒")) and any(b"makeMarketScene" in b or b"zhongyang" in b or "四神湯".encode() in b for b in js),"markets missing"
# The new faces, the snack truck that opens, and the fire engine that goes to a real fire.
assert any(b"bobcut" in b and b"hiphop" in b and b"insurer" in b and b"realtor" in b and b"plumber" in b for b in js) and says("失火了！消防車出動"),"new faces or fires missing"
# Q's six sound levels, and the recordings exactly as they were tested.
assert says("音效比例") and says("角色與陣頭") and says("試聽 3 秒"),"sound mixer missing"
for name in ("ride","town","sky"):
    files=list((dist/"assets").glob(name+"-*.mp3"))
    assert len(files)==1 and files[0].read_bytes()==(Path("src/audio/real")/(name+".mp3")).read_bytes() and any(files[0].name.encode() in b for b in js),"recording missing: "+name
# Each new voice in the tested build must exactly match the reviewed source bytes.
for name in ("fuck-1","fuck-2","fuck-3","fuck-4","watch-out","coming"):
    expected=Path("src/audio/voices")/(name+".mp3")
    matches=list((dist/"assets").glob(name+"-*.mp3"))
    assert len(matches)==1 and digest(matches[0].read_bytes())==digest(expected.read_bytes()),"Warning asset mismatch: "+name
assert get("RELEASE_SHA.txt").decode().strip()==PRIOR_ROOT,"Live root changed before assembly"


budget=json.loads(Path("test-results/asset-size.json").read_text())
assert budget["totalBytes"]<=5000000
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
