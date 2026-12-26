"""Adds 更寮 to the open map: the block between 永安南路 and the flood wall, asked for by the
owner on 2026-12-26. Streets, their names and the canal 洲子尾溝 come from Overture Maps
(OpenStreetMap contributors, ODbL 1.0) and are laid over the traced streets with the fit of
sanlu-real-places.py. Run once on a map without the block; the folder holds that script's
downloads plus the layer base/water.

  python3 scripts/sanlu-west-block.py folder
"""
import collections, importlib.util, json, math, pathlib, re, sys
import numpy as np
from shapely import STRtree, transform, unary_union, wkb
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import linemerge

HERE = pathlib.Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('places', HERE/'sanlu-real-places.py')
rp = importlib.util.module_from_spec(spec); spec.loader.exec_module(rp)
HALF = rp.HALF
# The rim, north to south, along the streets just inside the wall (picture points):
# 環堤大道 goes on as 中興路二段182巷 and then 水漾路. Each stop picks the nearest real vertex.
EDGE = [(507.6, 261.5), (506.7, 269.5), (508.2, 274.9), (510.3, 284.0), (512.9, 291.3), (517.3, 300.5), (518.0, 303.0), (520.8, 310.8), (528.9, 319.5), (530.6, 321.5), (537.0, 329.4), (545.0, 336.0), (557.2, 347.4), (565.7, 354.4), (573.6, 359.4), (575.8, 360.5), (603.3, 375.4), (617.0, 383.2), (627.1, 388.6)]
WIDE = {'secondary': 'b', 'tertiary': 'b', 'residential': 'c', 'unclassified': 'c', 'service': 'd'}
RANK = 'abmcd'


def main(folder):
    import pyarrow.parquet as pq
    read = lambda k: pq.read_table(folder/f'{k}.parquet').to_pylist()
    text = rp.MAP.read_text(); city = json.loads(text)
    if '更洲路' in city['names']:
        sys.exit('the block is on the map already')
    ox, oz = city['origin']; k = city['metresPerPixel']
    m = lambda p: ((p[0]-ox)*k, (p[1]-oz)*k)
    grid = lambda p: (round((p[0]/k+ox)*10), round((p[1]/k+oz)*10))
    seg = [r for r in read('segment') if r['subtype'] == 'road']
    fit = rp.Fit(city, [(r['class'], rp.metres(wkb.loads(r['geometry']).coords)) for r in seg if r['class'] not in ('steps', 'cycleway', 'motorway', 'footway')])
    old = Polygon([m(p) for p in city['outline']]).buffer(0)
    edge = [m(p) for p in EDGE]
    rim = [m(p) for p in city['outline']]
    near = lambda q: min(range(len(rim)), key=lambda i: math.dist(rim[i], q))
    i, j = near(edge[-1]), near(edge[0])   # the outline runs from the south end to the north end here
    kept = city['outline'][j:]+city['outline'][:i+1] if j > i else city['outline'][j:i+1]
    outline = kept+[[round(v, 1) for v in p] for p in EDGE[::-1][1:-1]]
    new = Polygon([m(p) for p in outline]).buffer(0)
    added = new.difference(old.buffer(.5)); added = max(getattr(added, 'geoms', [added]), key=lambda g: g.area)
    print('adds', round(added.area/1e4, 1), 'ha')

    have = [(c, LineString(l)) for c, l in fit.lines if len(l) > 1 and np.ptp(l, 0).max() > .1]
    tree = STRtree([l for _, l in have])
    room = added.buffer(16)
    ways = []
    edge_line = LineString(edge)
    ways.append(('b', '水漾路', LineString(edge[5:]))); ways.append(('c', '中興路二段182巷', LineString(edge[:6])))
    for r in seg:
        cls = WIDE.get(r['class']); name = re.sub('ㄧ', '一', ((r['names'] or {}).get('primary') or '').replace(' ', ''))
        if not cls or '越堤道' in name or '大橋' in name or '疏洪' in name or '水漾' in name or name in ('中興路二段182巷', '永安南路二段', '永安南路一段'):
            continue
        g = fit.shape(wkb.loads(r['geometry']))
        if not g.intersects(added):
            continue
        g = g.intersection(room)
        for part in getattr(g, 'geoms', [g]):
            if part.geom_type != 'LineString' or part.length < (45 if cls == 'd' and not name else 5):
                continue
            ways.append((cls if name else 'd', name, part))   # no name, no more than a lane
    # A second carriageway, a drive beside a street and what the map has already are left out.
    ways.sort(key=lambda w: (RANK.index(w[0]), not w[1], -w[2].length))
    mine, dropped = [], []
    for cls, name, line in ways:
        cover = unary_union([l.buffer(HALF[c]+HALF[cls]-.5) for c, l in have if l.distance(line) < 20]+[l.buffer(HALF[c]+HALF[cls]-.5) for c, _, l in mine if l.distance(line) < 20])
        twin = unary_union([l.buffer(26, cap_style='flat') for c, n, l in mine if name and n == name and cls == 'b'])
        if line.intersection(cover).length > .62*line.length or line.intersection(twin).length > .62*line.length:
            dropped.append(line); continue
        mine.append((cls, name, line))
    # A street that met a dropped carriageway goes on to the one that stays.
    for n, (cls, name, line) in enumerate(mine):
        pts = list(line.coords)
        for end in (0, -1):
            q = Point(pts[end]); others = [l for i, (_, _, l) in enumerate(mine) if i != n]+[l for _, l in have]
            if any(l.distance(q) < 4 for l in dropped) and not any(l.distance(q) < 4 for l in others):
                l = min(others, key=lambda l: l.distance(q)); t = l.interpolate(l.project(q))
                if t.distance(q) < 32:
                    pts.insert(0, (t.x, t.y)) if end == 0 else pts.append((t.x, t.y))
        mine[n] = (cls, name, LineString(pts))
    # Junctions: every place where two of them meet, gathered into one point; then ends of
    # streets are pulled onto what they almost touch.
    joints = []
    def joint(p, fixed=False, reach=9.):
        best = min(joints, key=lambda q: math.dist(q[0], p), default=None)
        if best and math.dist(best[0], p) < reach:
            return best[0]
        joints.append((p, fixed)); return p
    old_nodes = [tuple(p) for _, l in have for p in l.coords if added.distance(Point(p)) < 30]
    for p in set(old_nodes):
        joints.append((p, True))
    for p in (edge[0], edge[-1]):
        joint(min(old_nodes, key=lambda q: math.dist(p, q)), True)
    all_ = [l for _, _, l in mine]
    for a in range(len(all_)):
        for b in range(a+1, len(all_)):
            if all_[a].distance(all_[b]) < 3.5:
                x = all_[a].intersection(all_[b].buffer(3.5))
                for part in getattr(x, 'geoms', [x]):
                    if not part.is_empty:
                        ends = [Point(q) for l in (all_[a], all_[b]) for q in (l.coords[0], l.coords[-1]) if part.distance(Point(q)) < 4]
                        q = ends[0] if ends else part.centroid; joint(all_[a].interpolate(all_[a].project(q)).coords[0])
    for _, l in ((c, l) for c, _, l in mine):
        for q in (l.coords[0], l.coords[-1]):
            joint(q, reach=7)
    spots = [q for q, _ in joints]
    out, extra = [], {}
    for cls, name, line in mine:
        # Which joints lie on this street, in order along it.
        on = sorted((line.project(Point(q)), q) for q in spots if line.distance(Point(q)) < (9 if any(math.dist(q, e) < 9 for e in (line.coords[0], line.coords[-1])) else 4.5))
        if len(on) < 1:
            continue
        for (s, p), (t, q) in zip(on, on[1:]):
            if p == q or t-s < 1:
                continue
            piece = [line.interpolate(s+(t-s)*f/24) for f in range(25)]
            shape = LineString([p]+[(o.x, o.y) for o in piece[2:-2]]+[q]).simplify(1.1)
            out.append((cls, name, [grid(c) for c in shape.coords]))
    seen, clean = set(), []
    for cls, name, pts in out:
        pts = [p for n, p in enumerate(pts) if not n or p != pts[n-1]]
        # No crumbs: corners closer than six metres to the next are dropped.
        slim = [pts[0]]
        for p in pts[1:-1]:
            if math.dist(p, slim[-1])*k/10 > 6 and math.dist(p, pts[-1])*k/10 > 6:
                slim.append(p)
        slim.append(pts[-1])
        key = frozenset((slim[0], slim[-1]))
        if len(key) < 2 or math.dist(slim[0], slim[-1])*k/10 < 5 or key in seen:
            continue
        seen.add(key); clean.append((cls, name, slim))
    # Only what hangs together with the town stays.
    own = {grid(q) for _, l in have for q in l.coords}
    reach, grew = set(own), True
    while grew:
        grew = False
        for _, _, pts in clean:
            if any(p in reach for p in pts) and not all(p in reach for p in pts):
                reach.update(pts); grew = True
    lost = [c for c in clean if not any(p in reach for p in c[2])]
    clean = [c for c in clean if any(p in reach for p in c[2])]
    # Crumbs that lead nowhere go.
    while True:
        ends = collections.Counter(p for *_, pts in clean for p in pts)
        bad = [c for c in clean if sum(math.dist(a, b) for a, b in zip(c[2], c[2][1:]))*k/10 < 22 and any(ends[p] == 1 and p not in own for p in (c[2][0], c[2][-1]))]
        if not bad:
            break
        clean = [c for c in clean if c not in bad]
    print(len(clean), 'pieces,', round(sum(math.dist(a, b) for *_, p in clean for a, b in zip(p, p[1:]))*k/1e4, 2), 'km; left out, no way in:', len(lost), [c[1] for c in lost])

    # The edge of the map runs down the middle of the outermost streets as they came out.
    links = collections.defaultdict(set)
    for _, name, pts in clean:
        if name in ('水漾路', '中興路二段182巷'):
            for a, b in zip(pts, pts[1:]):
                links[a].add(b); links[b].add(a)
    first, last = (min(links, key=lambda p: math.dist(p, grid(e))) for e in (edge[-1], edge[0]))
    came, todo = {first: None}, [first]
    for p in todo:
        for q in links[p]:
            if q not in came:
                came[q] = p; todo.append(q)
    way = [last]
    while came[way[-1]]:
        way.append(came[way[-1]])
    way = [[x/10, z/10] for x, z in way[::-1]]
    outline = kept+way[1:-1]
    assert math.dist(way[0], kept[-1]) < .3 and math.dist(way[-1], kept[0]) < .3, (way[0], kept[-1], way[-1], kept[0])
    new = Polygon([m(p) for p in outline]).buffer(0)

    # The canal, open between its bridges.
    lines = [LineString([m((x/10, z/10)) for x, z in p]).buffer(HALF[c]+2.6, cap_style='flat') for c, _, p in clean]+[l.buffer(HALF[c]+2.6) for c, l in have if l.distance(added) < 40]
    pools = []
    water = [fit.shape(wkb.loads(r['geometry'])) for r in read('water')]
    water = unary_union([g.buffer(2) for g in water if g.geom_type in ('Polygon', 'MultiPolygon') and g.intersects(added)]).buffer(-2)
    for g in [water.intersection(new.buffer(-14)).difference(unary_union(lines)).buffer(-1.5).buffer(1.5).simplify(1.2)]:
        for part in getattr(g, 'geoms', [g]):
            if part.geom_type == 'Polygon' and part.area > 150:
                pools.append([[round(x/k+ox, 1), round(z/k+oz, 1)] for x, z in list(part.exterior.coords)[:-1]])
    print(len(pools), 'stretches of water')

    names = city['names']
    # As on the rest of the map, big streets carry no section number.
    clean = [(c, re.sub('[一二三四五六七]段$', '', n) if c == 'b' else n, p) for c, n, p in clean]
    for _, name, _ in clean:
        if name and name not in names:
            names.append(name)
    dump = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':'))
    city['roads'] += [[c, names.index(n) if n else 0, *(v for p in pts for v in p)] for c, n, pts in clean]
    city['outline'], city['pools'] = outline, pools
    city['bridges'] = [b for b in city['bridges'] if b[0] != '中正北路']
    city['areas'] += [['更寮', 556, 300, '五股區'], ['中興路', 577, 345, '五股區'], ['四維路', 607, 362, '五股區']]
    city['sourceNote'] = city['sourceNote'].split(' The owner asked on 2026-12-25')[0]+' The owner asked on 2026-12-25 to stay inside the flood wall and off the bridges, so the edge runs along the last streets inside it. On 2026-12-26 the owner had 更寮, west of 永安南路, added; its streets, names and canal are taken from Overture Maps (OpenStreetMap contributors, ODbL 1.0) by scripts/sanlu-west-block.py, and the edge follows 水漾路 there. The 110 m joining the two ends of 水漾路 and 疏洪一路 are drawn, not traced.'
    rp.MAP.write_text(layout_of(text, city, dump))


def layout_of(text, city, dump):
    """The same file layout as before: one entry to a line, one road to a line where it was so."""
    out = ['{']
    keys = list(city)
    for n, key in enumerate(keys):
        found = re.search(r'^(\s*)"%s":(\s?)' % key, text, re.M)
        pad, gap = (found.group(1), found.group(2)) if found else ('', ' ')
        rows = key == 'roads' and re.search(r'"roads":\s*\[\n', text)
        value = '[\n'+',\n'.join(dump(r) for r in city[key])+'\n]' if rows else dump(city[key])
        out.append(f'{pad}"{key}":{gap}{value}'+(',' if n < len(keys)-1 else ''))
    return '\n'.join(out+['}'])+'\n'


if __name__ == '__main__':
    main(pathlib.Path(sys.argv[1]))
