"""Gives the lanes of the open 三蘆 map their real names.

Source: OpenStreetMap roads (ODbL 1.0) as published in the Overture Maps transportation
theme. The game's map was traced from an OpenStreetMap-derived picture, so the two are
laid over each other (scale and shift, least squares) and every traced lane is compared
with the roads that run the same way under it, every 4 metres. A lane is named only when
one named road stays under it; everything else goes on the list of open cases. Names are
never made up.

  pip install numpy scipy shapely pyarrow
  python3 scripts/sanlu-street-names.py fetch  roads.parquet
  python3 scripts/sanlu-street-names.py lanes  roads.parquet open-cases.json
  python3 scripts/sanlu-street-names.py streets roads.parquet changes.json

`lanes` only fills lanes without a name. `streets` also corrects the bigger streets whose
name was read off a map by eye and does not agree with the source.
"""
import collections, json, math, os, pathlib, re, sys, urllib.parse
import numpy as np

RELEASE = '2026-12-16.0'
MAP = pathlib.Path(__file__).resolve().parent.parent/'data/sanlu/open-map.json'
LAT, LON = 25.07, 121.485
KX, KY = 111320*math.cos(math.radians(LAT)), 110770
# 蘆洲站, 三重站, 台北橋站: a rough start for the fit, picture point -> longitude, latitude.
PINS = {(585, 173): (121.4646, 25.0916), (768, 507): (121.4843, 25.0557), (906, 439): (121.5004, 25.0631)}
STREET = re.compile(r'(路|街|巷|弄|段|大道)$')
# House numbers, ramps, viaducts and names that contradict themselves are not street names.
ODD = re.compile(r'巷\d+巷|弄\d+巷|高架|陸橋|匝道|快速道路|^\d')


def fetch(target):
    import pyarrow.compute as pc, pyarrow.dataset as ds, pyarrow.fs as fs, pyarrow.parquet as pq
    more = {}
    if os.environ.get('HTTPS_PROXY'):
        p = urllib.parse.urlparse(os.environ['HTTPS_PROXY'])
        more['proxy_options'] = {'scheme': p.scheme, 'host': p.hostname, 'port': p.port}
    if os.environ.get('SSL_CERT_FILE'):
        more['tls_ca_file_path'] = os.environ['SSL_CERT_FILE']
    s3 = fs.S3FileSystem(anonymous=True, region='us-west-2', **more)
    data = ds.dataset(f'overturemaps-us-west-2/release/{RELEASE}/theme=transportation/type=segment', filesystem=s3, format='parquet')
    box = lambda k: pc.field('bbox', k)
    near = (box('xmin') < 121.53) & (box('xmax') > 121.43) & (box('ymin') < 25.12) & (box('ymax') > 25.03)
    pq.write_table(data.to_table(filter=near, columns=['id', 'names', 'subtype', 'class', 'sources', 'geometry']), target)


def metres(lonlat):
    c = np.asarray(lonlat)
    return np.c_[(c[:, 0]-LON)*KX, -(c[:, 1]-LAT)*KY]


def tidy(name):
    name = re.sub(r'^(三重|蘆洲)區', '', (name or '').replace(' ', ''))
    return re.sub(r'(\d)段', lambda m: '零一二三四五六七八九'[int(m[1])]+'段', name)


def roads(path):
    import pyarrow.parquet as pq
    from shapely import wkb
    for r in pq.read_table(path).to_pylist():
        if r['subtype'] == 'road' and r['class'] not in ('steps', 'cycleway', 'motorway'):
            assert all('ODbL' in s['license'] for s in r['sources']), r['id']
            yield {'name': tidy((r['names'] or {}).get('primary')), 'cls': r['class'], 'xy': metres(wkb.loads(r['geometry']).coords)}


def along(line, step):
    """Points every `step` along a line: which piece, where, which way it runs."""
    for k, (a, b) in enumerate(zip(line, line[1:])):
        length = math.dist(a, b)
        n = max(1, round(length/step))
        if length > step/8:
            for i in range(n):
                yield k, a+(b-a)*(i+.5)/n, (b-a)/length


class Matcher:
    def __init__(self, path, traced):
        import shapely
        from shapely.strtree import STRtree
        self.shapely, self.roads = shapely, list(roads(path))
        self.fit(traced)
        pieces = [(a, b, i) for i, r in enumerate(self.roads) for a, b in zip(r['xy'], r['xy'][1:]) if math.dist(a, b) > .01]
        self.a, self.b, self.own = (np.array(x) for x in zip(*pieces))
        self.tree = STRtree(shapely.linestrings(np.stack([self.a, self.b], 1)))

    def fit(self, traced):
        from scipy.spatial import cKDTree
        flat = lambda p: np.c_[p, np.ones(len(p))]
        self.turn = np.linalg.solve(flat(np.array(list(PINS))), metres(np.array(list(PINS.values()))))
        big = {'primary', 'secondary', 'tertiary', 'trunk'}
        drive = big | {'residential', 'unclassified', 'living_street'}
        for ours, theirs, wide, tight in (('ab', big, 250, 18), ('ab', drive, 60, 50), ('abcdm', drive, 60, 50)):
            p = np.vstack([q for r in traced if r['cls'] in ours for _, q, _ in along(r['p'], .5)])
            q = np.vstack([x for r in self.roads if r['cls'] in theirs for _, x, _ in along(r['xy'], 5)])
            tree = cKDTree(q)
            for reach in np.geomspace(wide, tight, 40):
                d, i = tree.query(flat(p)@self.turn)
                near = d < reach
                self.turn = np.linalg.lstsq(flat(p[near]), q[i[near]], rcond=None)[0]
        self.error = float(np.median(tree.query(flat(p)@self.turn)[0]))

    def place(self, p):
        return np.c_[p, np.ones(len(p))]@self.turn

    def under(self, line):
        """For each sample: piece, name of the closest road running the same way, how far off
        it is, and how much further the next road with another name lies."""
        out = []
        for k, p, u in along(line, 4):
            best = {}
            for j in self.tree.query(self.shapely.Point(p).buffer(22)):
                a, v = self.a[j], self.b[j]-self.a[j]
                size = math.hypot(*v)
                if abs(v@u)/size < math.cos(math.radians(30)):
                    continue
                t = min(1, max(0, (p-a)@v/size**2))
                d = math.dist(p, a+t*v)
                name = self.roads[self.own[j]]['name']
                if d <= 22 and d < best.get(name, 1e9):
                    best[name] = d
            order = sorted((d, n) for n, d in best.items())
            out.append((k, order[0][1], order[0][0], order[1][0]-order[0][0] if len(order) > 1 else 99) if order else (k, None, 99, 99))
        return out


def judge(samples):
    """The one name these samples agree on, or None and the reason."""
    count = collections.Counter(s[1] for s in samples)
    name, n = count.most_common(1)[0]
    mine = [s for s in samples if s[1] == name]
    share, off, gap = n/len(samples), float(np.mean([s[2] for s in mine])), float(np.median([s[3] for s in mine]))
    why = ('no road there' if name is None else 'several names' if share < .75 else 'too far off' if off > 6
           else 'no name in the source' if name == '' else 'two roads side by side' if gap < (4.5 if off <= 2.5 else 6)
           else 'not a street name' if ODD.search(name) or not STREET.search(name) else '')
    return {'name': None if why else name, 'why': why, 'share': share, 'off': off, 'gap': gap, 'seen': [k for k, _ in count.most_common(3) if k]}


def halves(line, samples):
    """A traced lane that runs through two streets, cut at the bend where the name changes."""
    best = None
    for cut in range(1, len(line)-1):
        parts = [s for s in samples if s[0] < cut], [s for s in samples if s[0] >= cut]
        if min(map(len, parts)) < 4:
            continue
        (n1, c1), (n2, c2) = (collections.Counter(s[1] for s in p).most_common(1)[0] for p in parts)
        score = (c1+c2)/len(samples)
        if n1 != n2 and score > (best[0] if best else .85):
            best = score, cut, judge(parts[0]), judge(parts[1])
    return best


def load():
    data = json.loads(MAP.read_text())
    return data, [{'cls': r[0], 'name': data['names'][r[1]], 'p': np.array(list(zip(r[2::2], r[3::2])))/10} for r in data['roads']]


def save(data, rows):
    names = data['names']
    for n in sorted({n for _, n, _ in rows}-set(names)):
        names.append(n)
    index = {n: i for i, n in enumerate(names)}
    data['roads'] = [[cls, index[n], *(int(round(v*10)) for p in pts for v in p)] for cls, n, pts in rows]
    MAP.write_text('{\n'+',\n'.join(json.dumps(k)+': '+json.dumps(v, ensure_ascii=False, separators=(',', ':')) for k, v in data.items())+'\n}\n')


def lanes(path, report):
    data, traced = load()
    m, rows, open_cases, done = Matcher(path, traced), [], [], collections.Counter()
    for number, r in enumerate(traced):
        if r['cls'] != 'd' or r['name']:
            rows.append((r['cls'], r['name'], r['p']))
            continue
        line = m.place(r['p'])
        seen = m.under(line)
        whole = judge(seen)
        parts = [(0, len(line)-1, whole)]
        two = halves(line, seen) if not whole['name'] or whole['share'] < .85 else None
        if two and (two[2]['name'] or two[3]['name']):
            parts = [(0, two[1], two[2]), (two[1], len(line)-1, two[3])]
        named = [bool(j['name']) for _, _, j in parts]
        done['named' if all(named) else 'partly' if any(named) else 'open'] += 1
        for a, b, j in parts:
            rows.append(('d', j['name'] or '', r['p'][a:b+1]))
            if not j['name']:
                size = sum(math.dist(x, y) for x, y in zip(r['p'][a:b+1], r['p'][a+1:b+1]))*data['metresPerPixel']
                open_cases.append({'row': len(rows)-1, 'metres': round(size), 'why': j['why'], 'seen': j['seen'], 'points': r['p'][a:b+1].round(1).tolist()})
    save(data, rows)
    pathlib.Path(report).write_text(json.dumps(open_cases, ensure_ascii=False, indent=1))
    print(f"fit error {m.error:.1f} m · lanes {dict(done)} · {len({n for c, n, _ in rows if c == 'd' and n})} names")


def streets(path, report):
    data, traced = load()
    m, rows, changes = Matcher(path, traced), [], []
    plain = lambda n: re.sub(r'[一二三四五六七八九]段$', '', n)
    for r in traced:
        name = r['name']
        if r['cls'] != 'd':
            j = judge(m.under(m.place(r['p'])))
            # The game writes its bigger streets without the section; a neighbour this close could be the right one.
            if j['name'] and plain(j['name']) != plain(name) and j['gap'] >= 12:
                changes.append({'from': name, 'to': plain(j['name']), 'metres': round(sum(math.dist(a, b) for a, b in zip(r['p'], r['p'][1:]))*data['metresPerPixel'])})
                name = plain(j['name'])
        rows.append((r['cls'], name, r['p']))
    save(data, rows)
    pathlib.Path(report).write_text(json.dumps(changes, ensure_ascii=False, indent=1))
    print(f'{len(changes)} pieces renamed, {sum(c["metres"] for c in changes)/1000:.1f} km')


if __name__ == '__main__':
    {'fetch': fetch, 'lanes': lanes, 'streets': streets}[sys.argv[1]](*sys.argv[2:])
