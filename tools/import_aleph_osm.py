"""Offline OSM-only Aleph capture adapter. No network, no runtime dependency."""
import argparse
import hashlib
import json
import math
from pathlib import Path
from urllib.parse import urlparse
import xml.etree.ElementTree as ET

UPSTREAM = "1b307cdb7c470a7715da497ba406355dfe7d3163"
ATTRIBUTION = "https://www.openstreetmap.org/copyright"
LICENSE = "https://opendatacommons.org/licenses/odbl/1-0/"
MAX_XML = 25_000_000  # import worker guard, not a game size limit
TAGS = frozenset("highway name bridge layer tunnel covered junction oneway access motor_vehicle lanes width maxspeed surface building building:part building:levels height min_height roof:height roof:shape level type natural water waterway landuse railway".split())

def require(ok, message):
    if not ok:
        raise ValueError(message)

def tags(element):
    return {t.attrib["k"]: t.attrib["v"] for t in element.findall("tag") if t.attrib.get("k") in TAGS}

def unique(target, key, value):
    require(key.isdecimal() and int(key) > 0 and key not in target, "invalid/duplicate OSM identity")
    target[key] = value

def convert(folder):
    folder = Path(folder)
    manifest = json.loads((folder / "manifest.json").read_text(encoding="utf-8"))
    require(manifest.get("format") == "aleph-python", "unsupported manifest")
    require(manifest.get("options", {}).get("include") == ["osm"], "capture must explicitly contain only OSM")
    stages = manifest.get("stages", [])
    require(len(stages) == 1 and stages[0].get("mode") == "osm", "unexpected capture stages")
    receipts = stages[0].get("results", [])
    require(len(receipts) == 1 and receipts[0].get("filename") == "map.osm", "missing completed OSM receipt")
    receipt = receipts[0]
    url = urlparse(receipt.get("source_url", ""))
    require(url.scheme == "https" and url.netloc == "download.geofabrik.de" and url.path.startswith("/asia/") and url.path.endswith(".osm.pbf") and not url.query and not url.fragment, "unexpected OSM provider")
    require(bool(receipt.get("captured_at")), "capture time missing")
    path = folder / "map.osm"
    require(path.stat().st_size <= MAX_XML, "OSM XML too large for this regional import")
    raw = path.read_bytes()
    require(b"<!DOCTYPE" not in raw.upper() and b"<!ENTITY" not in raw.upper(), "XML entities are not supported")
    root = ET.fromstring(raw)
    require(root.tag == "osm" and root.get("version") == "0.6" and root.get("generator") == "Aleph", "not a supported Aleph OSM export")
    require(root.get("attribution") == ATTRIBUTION and root.get("license") == LICENSE, "OSM attribution/license missing")
    b = root.find("bounds")
    require(b is not None, "bounds missing")
    south,west,north,east = [float(b.attrib[k]) for k in ("minlat","minlon","maxlat","maxlon")]
    # Bounded Sanlu pilot only, not a citywide download. Bounds are a scope guard,
    # not official district borders; the output includes complete referenced ways.
    require(25.04 <= south < north <= 25.11 and 121.44 <= west < east <= 121.52, "outside Sanlu pilot bounds")
    require((north-south)*(east-west) <= .0025, "capture exceeds pilot area")
    nodes, ways, relations = {}, {}, {}
    for n in root.findall("node"):
        p = [float(n.attrib["lat"]), float(n.attrib["lon"])]
        require(all(map(math.isfinite,p)) and -90 <= p[0] <= 90 and -180 <= p[1] <= 180, "invalid coordinates")
        unique(nodes,n.attrib["id"],p)
    for w in root.findall("way"):
        refs = [n.attrib["ref"] for n in w.findall("nd")]
        require(len(refs)>=2 and all(n in nodes for n in refs), "incomplete way geometry")
        unique(ways,w.attrib["id"],{"nodes":refs,"tags":tags(w),"version":w.get("version")})
    for r in root.findall("relation"):
        t=tags(r)
        if t.get("type")!="multipolygon" or not (t.get("building") or t.get("building:part")):
            continue
        members=[{k:m.attrib[k] for k in ("type","ref","role")} for m in r.findall("member")]
        require(all(m["type"]=="way" and m["ref"] in ways and m["role"] in ("outer","inner") for m in members), "unsupported/incomplete building multipolygon")
        require(any(m["role"]=="outer" for m in members), "missing outer ring")
        unique(relations,r.attrib["id"],{"members":members,"tags":t,"version":r.get("version")})
    relation_ways={m["ref"] for r in relations.values() for m in r["members"]}
    roads={k:w for k,w in ways.items() if w["tags"].get("highway")}
    footprints={k:w for k,w in ways.items() if k not in relation_ways and (w["tags"].get("building") not in (None,"no") or w["tags"].get("building:part") not in (None,"no")) and len(w["nodes"])>=4 and w["nodes"][0]==w["nodes"][-1] and len(set(w["nodes"][:-1]))>=3}
    support={k:ways[k] for k in sorted(relation_ways)}
    selected={n for group in (roads,footprints,support) for w in group.values() for n in w["nodes"]}
    require(bool(roads), "capture has no roads")
    return {
        "schema":"car-sanlu-osm-v1","license":"ODbL-1.0","licenseUrl":LICENSE,
        "attribution":"© OpenStreetMap contributors","attributionUrl":ATTRIBUTION,
        "source":{"tool":"Aleph","reviewedCommit":UPSTREAM,"sourceUrl":receipt["source_url"],"capturedAt":receipt["captured_at"],"osmDataAt":receipt.get("osm_data_at"),"xmlSHA256":hashlib.sha256(raw).hexdigest()},
        "bounds":[south,west,north,east],"nodes":{k:nodes[k] for k in sorted(selected)},
        "roads":roads,"footprints":footprints,"buildingRelations":relations,"relationWays":support,
        "limitations":["Raw OSM tags; missing elevation/height/width remain unknown.","Building relations need ring assembly before rendering.","Highway tags do not imply driving access. No crossing inferred from coordinate coincidence."]
    }

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("capture",type=Path);p.add_argument("output",type=Path)
    args=p.parse_args()
    result=convert(args.capture)
    args.output.parent.mkdir(parents=True,exist_ok=True)
    # Never silently overwrite a previously approved dataset.
    with args.output.open("x",encoding="utf-8") as f:
        json.dump(result,f,ensure_ascii=False,sort_keys=True,separators=(",",":"));f.write("\n")
    print(json.dumps({k:len(result[k]) for k in ("nodes","roads","footprints","buildingRelations")}))
if __name__=="__main__":
    main()
