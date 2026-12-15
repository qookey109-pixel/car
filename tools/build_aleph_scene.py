"""Build a small, attributed, conservative visual layer for the verified road lab."""
import argparse
import json
import math
from pathlib import Path

R=6371008.8
WIDTH={"tertiary":10,"residential":8,"service":7}

def build(data, loop):
    if data.get("schema")!="car-sanlu-osm-v1" or data.get("license")!="ODbL-1.0":
        raise ValueError("unsupported map data")
    lat,lon=loop["nodes"][loop["anchor"]]
    def project(p):
        return (R*math.radians(p[1]-lon)*math.cos(math.radians(lat)), -R*math.radians(p[0]-lat))
    nodes=data["nodes"]
    # Current capture must agree with the certified centerline; never silently reroute.
    segments=[]
    for way in loop["ways"]:
        current=data["roads"].get(way["id"])
        if not current: raise ValueError("missing certified way "+way["id"])
        ref=way["nodes"]
        refs=current["nodes"]
        if not any(refs[i:i+len(ref)] in (ref,ref[::-1]) for i in range(len(refs)-len(ref)+1)):
            raise ValueError("certified way topology changed "+way["id"])
        for key in ref:
            if key not in nodes or math.dist(project(nodes[key]),project(loop["nodes"][key]))>2:
                raise ValueError("certified node moved "+key)
        if current["tags"].get("bridge","no")!="no" or current["tags"].get("tunnel","no")!="no" or current["tags"].get("layer","0")!="0":
            raise ValueError("certified road is no longer flat "+way["id"])
        for a,b in zip(ref,ref[1:]):
            segments.append((project(loop["nodes"][a]),project(loop["nodes"][b]),WIDTH.get(way["kind"],6)/2+1))
    points=[p for a,b,_ in segments for p in (a,b)]
    lo_x=min(p[0] for p in points)-16;hi_x=max(p[0] for p in points)+16
    lo_z=min(p[1] for p in points)-16;hi_z=max(p[1] for p in points)+16
    def intersects(a,b,box,pad):
        # Liang-Barsky against expanded rectangle: conservative rejection, no road clipping.
        x,z=a;dx=b[0]-x;dz=b[1]-z;l,h=0.,1.
        for p,q in ((-dx,x-box[0]+pad),(dx,box[2]+pad-x),(-dz,z-box[1]+pad),(dz,box[3]+pad-z)):
            if p==0:
                if q<0:return False
            else:
                t=q/p
                if p<0:l=max(l,t)
                else:h=min(h,t)
                if l>h:return False
        return True
    def height(tags):
        for key,mult in (("height",1),("building:levels",3)):
            try:
                h=float(tags.get(key,""))*mult
                if math.isfinite(h) and 2<=h<=80:return h,("OSM height tag" if key=="height" else "estimated from OSM levels")
            except ValueError:pass
        return 9,"estimated default"
    buildings=[];skipped={"outside":0,"roadClearance":0,"complexRelations":len(data["buildingRelations"]),"parts":0,"invalid":0}
    for identity,way in sorted(data["footprints"].items()):
        t=way["tags"]
        if t.get("building:part") not in (None,"no"):
            skipped["parts"]+=1;continue
        ring=[project(nodes[n]) for n in way["nodes"][:-1]]
        if len(set(ring))<3 or len(set(ring))!=len(ring):
            skipped["invalid"]+=1;continue
        xs,zs=zip(*ring);box=(min(xs),min(zs),max(xs),max(zs))
        if not (lo_x<=box[0]<=box[2]<=hi_x and lo_z<=box[1]<=box[3]<=hi_z):
            skipped["outside"]+=1;continue
        if any(intersects(a,b,box,pad) for a,b,pad in segments):
            skipped["roadClearance"]+=1;continue
        area=abs(sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(ring,ring[1:]+ring[:1])))/2
        if area<1:
            skipped["invalid"]+=1;continue
        h,method=height(t)
        buildings.append({"id":identity,"ring":[[round(x,3),round(z,3)] for x,z in ring],"height":h,"heightSource":method})
    return {"schema":"car-sanlu-visual-v1","license":"ODbL-1.0","attribution":data["attribution"],"attributionUrl":data["attributionUrl"],"source":data["source"],"anchor":loop["anchor"],"buildings":buildings,"stats":{"roads":len(data["roads"]),"footprints":len(data["footprints"]),"bridges":sum(w["tags"].get("bridge","no")!="no" for w in data["roads"].values()),"ramps":sum(w["tags"].get("highway","").endswith("_link") for w in data["roads"].values()),"rendered":len(buildings),"skipped":skipped},"limitations":["visual only; no new colliders, roads or driving permissions","complex relations deferred","height tags/estimates are not surveyed heights"]}

def main():
    p=argparse.ArgumentParser();p.add_argument("map",type=Path);p.add_argument("loop",type=Path);p.add_argument("output",type=Path);args=p.parse_args()
    result=build(json.loads(args.map.read_text()),json.loads(args.loop.read_text()))
    if not result["buildings"]:raise ValueError("no safe building footprints selected")
    with args.output.open("x",encoding="utf8") as f:json.dump(result,f,ensure_ascii=False,separators=(",",":"))
    print(json.dumps(result["stats"]))
if __name__=="__main__":main()
