"""Real buildings, campuses, parks and shop fronts for the open 三蘆 map.

Source: Overture Maps, release below. Buildings come from OpenStreetMap (ODbL 1.0) and from
"280 million buildings in East Asia" (Shi et al., Zenodo 8174931, CC BY 4.0); shop fronts
from the places theme (Meta, Foursquare, Microsoft and others; CDLA-Permissive 2.0,
Apache 2.0, CC0); school grounds, parks and pitches from OpenStreetMap (ODbL 1.0); how many
storeys a house has from the register of house numbers, which names the floor of every flat
(New Taipei City through OpenAddresses, CC BY 4.0).

The game's streets were traced from a picture, so everything is first laid over them: one
affine fit for the whole town, then a smooth local shift that follows the nearest streets.
Outlines are cut back from the streets of the game and turned into a few upright boxes each.
Only a shop's spot and trade are kept. Its name is never written to the file: known chains
become a number that the game shows under a made-up name.

  pip install numpy scipy shapely pyarrow
  python3 scripts/sanlu-real-places.py fetch folder
  python3 scripts/sanlu-real-places.py build folder
"""
import collections, json, math, os, pathlib, re, struct, sys, urllib.parse
import numpy as np

RELEASE = '2026-12-16.0'
HERE = pathlib.Path(__file__).resolve().parent.parent
MAP, OUT = HERE/'data/sanlu/open-map.json', HERE/'data/sanlu/real-places.json'
BOX = (121.445, 25.04, 121.515, 25.105)
LAT, LON = 25.07, 121.485
KX, KY = 111320*math.cos(math.radians(LAT)), 110770
# 蘆洲站, 三重站, 台北橋站: a rough start for the fit, picture point -> longitude, latitude.
PINS = {(585, 173): (121.4646, 25.0916), (768, 507): (121.4843, 25.0557), (906, 439): (121.5004, 25.0631)}
LAYERS = {'segment': 'transportation', 'building': 'buildings', 'place': 'places', 'land_use': 'base', 'infrastructure': 'base', 'land': 'base', 'water': 'base', 'address': 'addresses'}
# Half street width and the least distance from the kerb to a wall, as in src/city.
HALF = {'a': 7.4, 'b': 5.6, 'm': 4.1, 'c': 4.2, 'd': 3.2}
SET_BACK = {'a': 2.75, 'b': 2.75, 'm': 2.35, 'c': .95, 'd': .95}


CHURCH = '教會|教堂|天主堂|禮拜堂'

def fetch(folder):
    import pyarrow.compute as pc, pyarrow.dataset as ds, pyarrow.fs as fs, pyarrow.parquet as pq
    more = {}
    if os.environ.get('HTTPS_PROXY'):
        p = urllib.parse.urlparse(os.environ['HTTPS_PROXY'])
        more['proxy_options'] = {'scheme': p.scheme, 'host': p.hostname, 'port': p.port}
    if os.environ.get('SSL_CERT_FILE'):
        more['tls_ca_file_path'] = os.environ['SSL_CERT_FILE']
    s3 = fs.S3FileSystem(anonymous=True, region='us-west-2', **more)
    side = lambda k: pc.field('bbox', k)
    near = (side('xmin') < BOX[2]) & (side('xmax') > BOX[0]) & (side('ymin') < BOX[3]) & (side('ymax') > BOX[1])
    for kind, theme in LAYERS.items():
        data = ds.dataset(f'overturemaps-us-west-2/release/{RELEASE}/theme={theme}/type={kind}', filesystem=s3, format='parquet')
        pq.write_table(data.to_table(filter=near), folder/f'{kind}.parquet')


# ---- Laying the source over the game.
def metres(lonlat):
    c = np.asarray(lonlat, float).reshape(-1, 2)
    return np.c_[(c[:, 0]-LON)*KX, -(c[:, 1]-LAT)*KY]


def samples(line, step):
    for a, b in zip(line, line[1:]):
        n = max(1, round(math.dist(a, b)/step))
        if math.dist(a, b) > .01:
            for i in range(n):
                yield (*(a+(b-a)*(i+.5)/n), *((b-a)/math.dist(a, b)))


class Fit:
    """Source metres -> game metres."""
    def __init__(self, city, roads):
        from scipy.spatial import cKDTree
        flat = lambda p: np.c_[p, np.ones(len(p))]
        ox, oz = city['origin']
        game = lambda p: (np.asarray(p, float).reshape(-1, 2)-[ox, oz])*city['metresPerPixel']
        ours = [(r[0], game(np.array(r[2:]).reshape(-1, 2)/10)) for r in city['roads']]
        self.lines = ours
        turn = np.linalg.solve(flat(game(list(PINS))), metres(list(PINS.values())))
        big = {'primary', 'secondary', 'tertiary', 'trunk'}
        drive = big | {'residential', 'unclassified', 'living_street'}
        for mine, theirs, wide, tight in (('ab', big, 250, 18), ('ab', drive, 60, 50), ('abcdm', drive, 60, 50)):
            p = np.vstack([np.array(list(samples(l, 6)))[:, :2] for c, l in ours if c in mine and len(l) > 1])
            q = np.vstack([np.array(list(samples(l, 5)))[:, :2] for c, l in roads if c in theirs])
            tree = cKDTree(q)
            for reach in np.geomspace(wide, tight, 40):
                d, i = tree.query(flat(p)@turn)
                turn = np.linalg.lstsq(flat(p[d < reach]), q[i[d < reach]], rcond=None)[0]
        self.back = np.linalg.inv(np.c_[turn, [0, 0, 1]])[:, :2]
        self.flat = flat
        # What is left over, measured square to every street that runs alongside its source.
        src = np.vstack([np.array(list(samples(self.rough(l), 8))) for c, l in roads if c in drive])
        got = np.vstack([np.array(list(samples(l, 8))) for c, l in ours if len(l) > 1])
        tree = cKDTree(src[:, :2])
        self.at, self.normal, self.off = [], [], []
        for x, z, ux, uz in got:
            best = None
            for j in tree.query_ball_point((x, z), 22):
                sx, sz, vx, vz = src[j]
                if abs(ux*vx+uz*vz) < math.cos(math.radians(12)):
                    continue
                d = (x-sx)*-uz+(z-sz)*ux
                if best is None or abs(d) < abs(best):
                    best = d
            if best is not None and abs(best) < 14:
                self.at.append((x, z)); self.normal.append((-uz, ux)); self.off.append(best)
        self.at, self.normal, self.off = map(np.array, (self.at, self.normal, self.off))
        self.tree = cKDTree(self.at)
        self.left = float(np.median(np.abs(self.off)))

    def rough(self, p):
        return self.flat(np.asarray(p, float).reshape(-1, 2))@self.back

    def shift(self, p, reach=45):
        """The local shift at p: least squares over nearby streets, each pulling only sideways."""
        i = np.array(self.tree.query_ball_point(p, reach*2))
        if len(i) < 4:
            return np.zeros(2)
        w = np.exp(-(np.linalg.norm(self.at[i]-p, axis=1)/reach)**2*2)
        for _ in range(3):
            n = self.normal[i]*w[:, None]
            move = np.linalg.solve(n.T@self.normal[i]+np.eye(2)*w.sum()*.04, n.T@self.off[i])
            miss = np.abs(self.normal[i]@move-self.off[i])
            w = w/(1+(miss/2.5)**2)
        return np.clip(move, -12, 12)

    def point(self, lonlat):
        p = self.rough(metres(lonlat))[0]
        return p+self.shift(p)

    def shape(self, geometry):
        from shapely import transform
        g = transform(geometry, lambda c: self.rough(metres(c)))
        return transform(g, lambda c: c+self.shift(np.array(g.centroid.coords[0])))


# ---- Storeys from the register of house numbers: "三樓" is a flat on the third floor.
DIGIT = dict(zip('一二三四五六七八九', range(1, 10)))
FLOOR = re.compile('(地下)?([一二三四五六七八九十０-９0-9]+)樓')


def number(s):
    s = s.translate(str.maketrans('０１２３４５６７８９', '0123456789'))
    if s.isdigit():
        return int(s)
    m = re.fullmatch('([一二三四五六七八九]?)十([一二三四五六七八九]?)', s)
    return 10*DIGIT.get(m[1], 1)+DIGIT.get(m[2], 0) if m else DIGIT.get(s, 0)


def storeys(rows):
    """Every house number: longitude, latitude and its highest floor, 0 where no flat has a floor."""
    from shapely import wkb
    out = collections.defaultdict(int)
    for r in rows:
        g = wkb.loads(r['geometry'])
        m = FLOOR.search((r['number'] or '')+(r['unit'] or ''))
        n = number(m[2]) if m and not m[1] else 0
        k = (round(g.x, 6), round(g.y, 6))
        out[k] = max(out[k], n if n <= 45 else 0)
    return [(*k, n) for k, n in out.items()]


# How often a house without flats of its own has one, two, ... storeys, where both are known.
LOW = [2, 2, 3, 3, 2, 4, 3, 2, 3, 4, 1, 3, 2, 4, 3]
# The filler houses ask a coarse map: the middle storey count of the numbers in every square.
CELL, STEPS = 30, [0, 1, 4, 5, 6, 8, 12, 16]
Z85 = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ.-:+=^!/*?&<>()[]{}@%$#'


def pack85(b):
    """Four bytes in five plain characters: a tenth less to load than base64."""
    b = bytes(b)+bytes(-len(b) % 4)
    return ''.join(Z85[v//85**k % 85] for v in struct.unpack(f'>{len(b)//4}I', b) for k in (4, 3, 2, 1, 0))


# ---- Outlines to boxes.
def boxes(shape, least=14.):
    """Upright boxes that together cover the outline: (x, z, angle, w, d), w along the angle."""
    from shapely import affinity, minimum_rotated_rectangle
    if shape.is_empty or shape.area < least:
        return []
    ring = np.array(minimum_rotated_rectangle(shape).exterior.coords)
    a, b = ring[1]-ring[0], ring[2]-ring[1]
    long_ = a if np.hypot(*a) >= np.hypot(*b) else b
    angle = math.atan2(long_[1], long_[0])
    mid = shape.centroid
    level = affinity.rotate(shape, -angle, origin=mid, use_radians=True)
    x0, z0, x1, z1 = level.bounds
    out = []
    if shape.area/((x1-x0)*(z1-z0)) > .86:
        k = math.sqrt(shape.area/((x1-x0)*(z1-z0)))
        out = [((x0+x1)/2, (z0+z1)/2, x1-x0 if k > .97 else (x1-x0)*k, z1-z0 if k > .97 else (z1-z0)*k)]
    else:
        from shapely import contains_xy
        cell = max(1., math.sqrt((x1-x0)*(z1-z0)/2500))
        nx, nz = max(1, round((x1-x0)/cell)), max(1, round((z1-z0)/cell))
        cx, cz = (x1-x0)/nx, (z1-z0)/nz
        gx, gz = np.meshgrid(x0+(np.arange(nx)+.5)*cx, z0+(np.arange(nz)+.5)*cz, indexing='ij')
        full = contains_xy(level, gx.ravel(), gz.ravel()).reshape(nx, nz)
        left = full.sum()
        for _ in range(7):
            best = (0,)
            high = np.zeros(nx, int)
            for j in range(nz):
                high = np.where(full[:, j], high+1, 0)
                stack = []
                for i in range(nx+1):
                    h = high[i] if i < nx else 0
                    start = i
                    while stack and stack[-1][1] >= h:
                        start, tall = stack.pop()
                        if tall*(i-start) > best[0]:
                            best = (tall*(i-start), start, i, j-tall+1, j+1)
                    stack.append((start, h))
            if best[0]*cx*cz < max(least, .05*shape.area):
                break
            _, i0, i1, j0, j1 = best
            if min((i1-i0)*cx, (j1-j0)*cz) < 2.6:
                full[i0:i1, j0:j1] = False
                continue
            full[i0:i1, j0:j1] = False
            out.append((x0+(i0+i1)/2*cx, z0+(j0+j1)/2*cz, (i1-i0)*cx, (j1-j0)*cz))
            if full.sum() < left*.1:
                break
    s, c = math.sin(angle), math.cos(angle)
    turned = []
    for x, z, w, d in out:
        dx, dz = x-mid.x, z-mid.y
        turned.append((mid.x+dx*c-dz*s, mid.y+dx*s+dz*c, angle, w, d))
    return turned


# ---- Trades. The first pattern that fits decides; a chain keeps its own number.
CHAINS = [  # pattern on the source name, trade. The game holds the made-up name for each.
    (r'7-?\s*(eleven|11)|統一超商', 'conv'), (r'全家(?!福)|family\s*mart', 'conv'), (r'萊爾富|hi-?life', 'conv'), (r'^ok\s*(mart|超商|便利)|ok超商', 'conv'),
    (r'全聯|px\s*mart', 'grocer'), (r'美廉社|simple\s*mart', 'grocer'), (r'家樂福|carrefour', 'grocer'), (r'小北百貨', 'store'), (r'寶雅|poya', 'store'), (r'屈臣氏|watsons', 'pharmacy'), (r'康是美|cosmed', 'pharmacy'), (r'大樹.*藥|丁丁.*藥|躍獅', 'pharmacy'),
    (r'50\s*嵐|五十嵐', 'drink'), (r'清心福全', 'drink'), (r'coco|都可', 'drink'), (r'可不可', 'drink'), (r'好了啦', 'drink'), (r'麻古', 'drink'), (r'迷客夏|milksha', 'drink'), (r'大苑子', 'drink'), (r'茶湯會', 'drink'), (r'得正|紅茶洋行|鮮茶道|茶詠春', 'drink'),
    (r'麥當勞|mcdonald|mccaf', 'food'), (r'肯德基|kfc', 'food'), (r'摩斯漢堡|mos\s*burger', 'food'), (r'必勝客|pizza\s*hut', 'food'), (r'達美樂|domino', 'food'), (r'八方雲集', 'food'), (r'四海遊龍', 'food'), (r'鬍鬚張', 'food'), (r'三媽臭臭', 'food'), (r'胖老爹', 'food'), (r'吉野家|yoshinoya', 'food'), (r'爭鮮', 'food'), (r'藏壽司|壽司郎|kura', 'food'), (r'錢都', 'food'), (r'三顧茅廬|阿卡拉', 'food'), (r'永和豆漿|豆漿大王', 'breakfast'),
    (r'麥味登', 'breakfast'), (r'拉亞漢堡', 'breakfast'), (r'弘爺', 'breakfast'), (r'呷尚寶', 'breakfast'), (r'q\s*burger', 'breakfast'), (r'美而美|美芝城|早安.*堡', 'breakfast'),
    (r'星巴克|starbucks', 'coffee'), (r'路易莎|louisa', 'coffee'), (r'85\s*(度|c)', 'coffee'), (r'cama|壹咖啡|多那之', 'coffee'),
    (r'國泰世華', 'bank'), (r'玉山(商業)?銀行', 'bank'), (r'中國信託|ctbc', 'bank'), (r'(第一|華南|彰化|永豐|聯邦|合作金庫|台新|富邦|新光|臺灣|台灣|土地|兆豐|上海|陽信|板信).{0,4}(銀行|金庫)|郵局|農會信用', 'bank'),
    (r'永慶不動產|永慶房屋', 'estate'), (r'信義房屋', 'estate'), (r'台灣房屋|住商|中信房屋|東森房屋|有巢氏|21世紀', 'estate'),
    (r'遠傳|fetnet', 'phone'), (r'台灣大哥大', 'phone'), (r'中華電信', 'phone'), (r'神腦|傑昇|地標網通', 'phone'), (r'全國電子', 'electric'), (r'燦坤|tk3c', 'electric'),
    (r'小林眼鏡', 'optic'), (r'寶島眼鏡|大學眼鏡|得恩堂', 'optic'), (r'日式威廉', 'hair'), (r'小林髮廊|曼都|jit|快速剪髮', 'hair'),
    (r'何嘉仁|hess', 'cram'), (r'吉的堡|長頸鹿|佳音', 'cram'), (r'嘟嘟房|日月亭|俥亭|times', 'parking'), (r'world\s*gym|健身工廠', 'gym'), (r'寵物公園|東森寵物', 'pet'),
]
KINDS = ['conv', 'drink', 'breakfast', 'food', 'hotpot', 'coffee', 'bakery', 'grocer', 'pharmacy', 'clinic', 'dentist', 'optic', 'hair', 'massage', 'clothes', 'moto', 'car', 'hardware', 'electric', 'phone', 'bank', 'estate', 'cram', 'nursery', 'pet', 'laundry', 'altar', 'hotel', 'gym', 'books', 'store', 'firm', 'parking', 'print', 'flower', 'karaoke']
WORDS = [
    (r'補習|文理|美語|英語|珠算|安親|家教|畫室|音樂(中心|教室)|數學', 'cram'), (r'幼兒園|幼稚園|托嬰|托兒', 'nursery'), (r'牙醫|牙科|dental', 'dentist'), (r'藥局|藥妝|藥房|pharmacy', 'pharmacy'), (r'眼鏡|optic', 'optic'), (r'診所|中醫|clinic|復健', 'clinic'),
    (r'機車|車業|車行|輪業|yamaha|kymco|sym\b|gogoro', 'moto'), (r'汽車|輪胎|洗車|鈑金|烤漆|tyre', 'car'), (r'洗衣|自助洗|laundry', 'laundry'), (r'髮|hair|剪', 'hair'), (r'美甲|美睫|spa|按摩|養生|足體|nail|美容', 'massage'),
    (r'早餐|早午餐|漢堡|豆漿|吐司|brunch', 'breakfast'), (r'茶行|茶飲|飲料|紅茶|手搖|冰果|果汁|豆花|冰店', 'drink'), (r'火鍋|鍋物|涮|薑母鴨|羊肉爐|麻辣|燒肉|燒烤|海產|熱炒|牛排|壽司|拉麵|居酒屋', 'hotpot'), (r'咖啡|coffee|cafe|café', 'coffee'), (r'麵包|烘焙|蛋糕|甜點|bakery', 'bakery'),
    (r'宮|廟|壇|寺|堂$|福德|精舍', 'altar'), (r'房屋|不動產|地產', 'estate'), (r'銀行|bank|郵局', 'bank'), (r'手機|通訊|通信|電信', 'phone'), (r'電器|冷氣|3c|電腦', 'electric'), (r'五金|水電|油漆|家具|傢俱|窗簾|床|廚具|磁磚|裝潢', 'hardware'), (r'寵物|動物醫院|pet', 'pet'), (r'影印|印刷|廣告|招牌', 'print'), (r'書局|文具|書店', 'books'), (r'花店|花坊|花藝', 'flower'), (r'卡拉ok|ktv|歌友', 'karaoke'), (r'超市|水果|菜市|肉舖|鮮肉|農產|超商', 'grocer'),
]
GROUPS = {
    'food': 'restaurant casual_eatery food_truck_stand fast_food_restaurant food_and_drink food_service', 'coffee': 'coffee_shop cafe', 'drink': 'non_alcoholic_beverage_venue smoothie_juice_bar', 'conv': 'convenience_store', 'grocer': 'food_and_beverage_store market superstore farmers_market',
    'hair': 'personal_or_beauty_service', 'massage': 'wellness_service', 'pharmacy': 'pharmacy_and_drug_store', 'dentist': 'dental_clinic', 'clinic': 'hospital specialized_health_care medical_service pediatric_clinic complementary_and_alternative_medicine health_care reproductive_perinatal_and_womens_care behavioral_or_mental_health_clinic primary_care_or_general_clinic', 'optic': 'vision_or_eye_care_clinic',
    'clothes': 'fashion_and_apparel_store sporting_goods_store', 'moto': 'vehicle_service vehicle_dealer', 'car': 'automotive_service auto_dealer vehicle_parts_store', 'hardware': 'hardware_home_and_garden_store home_service building_or_construction_service', 'electric': 'electronics_store', 'bank': 'bank_or_credit_union financial_service', 'estate': 'real_estate_service',
    'cram': 'educational_service education specialty_school tutoring_service', 'nursery': 'preschool', 'pet': 'animal_or_pet_service animal_and_pet_store', 'laundry': 'laundry_service', 'altar': 'buddhist_place_of_worship religious_organization christian_place_of_worship', 'hotel': 'hotel lodging inn', 'gym': 'gym sport_or_fitness_facility fitness_studio', 'books': 'books_music_and_video_store office_supply_store toys_and_games_store',
    'store': 'shopping warehouse_club_store department_store specialty_store arts_crafts_and_hobby_store personal_care_and_beauty_store second_hand_store discount_store', 'firm': 'manufacturer corporate_or_business_office professional_service technical_service supplier_or_distributor wholesaler b2b_service travel_service', 'parking': 'parking', 'print': 'printing_service', 'flower': 'flowers_and_gifts_store', 'karaoke': 'bar music_venue lounge',
}
TRADE = {c: k for k, v in GROUPS.items() for c in v.split()}

# What really opens in a back lane; offices, agents and schools there are upstairs or just an address.
LANE = {'conv', 'drink', 'breakfast', 'food', 'hotpot', 'coffee', 'bakery', 'grocer', 'pharmacy', 'hair', 'laundry', 'moto', 'car', 'hardware', 'altar', 'nursery'}


def trade(place):
    """(trade, chain number or -1), or None when the record is no street-front shop."""
    name = ((place['names'] or {}).get('primary') or '').lower()
    brand = (((place['brand'] or {}).get('names') or {}).get('primary') or '').lower()
    kind = TRADE.get(place['basic_category'])
    if re.search(r'atm\b|提款', name) or not name:
        return None
    if kind != 'altar' or re.search(r'全家|7-', name):
        for i, (pattern, k) in enumerate(CHAINS):
            if re.search(pattern, name) or brand and re.search(pattern, brand):
                return k, i
    if kind is None:
        return None
    for pattern, k in WORDS:
        if re.search(pattern, name):
            return k, -1
    return kind, -1


# Filling stations by the chain they belong to, best known first; the names over the
# forecourts are ours (src/city/fuel.js), in this order.
FUEL = ['中油|中國石油|重陽加油站|三民路加油站', '全國', '北基', '台塑', '台亞', '']


def stations(rows, fit, inside):
    """Every filling station once: [x, z, chain] in tenths of a game metre."""
    from shapely import wkb
    from shapely.geometry import Point
    out = []
    for r in sorted(rows, key=lambda r: -(r['confidence'] or 0)):
        name = (r['names'] or {}).get('primary') or ''
        kind = (r['taxonomy'] or {}).get('primary')
        if (r['confidence'] or 0) < .6 or r['operating_status'] in ('permanently_closed', 'temporarily_closed'):
            continue
        if not ('加油' in name or kind in ('gas_station', 'fueling_station')) or re.search('瓦斯|煤氣|油行', name):
            continue
        p = fit.point(wkb.loads(r['geometry']).coords[0])
        chain = next(i for i, words in enumerate(FUEL) if re.search(words, name))
        if not inside.contains(Point(p)) or any(math.dist(p, q[:2]) < (70 if q[2] == chain else 24) for q in out):
            continue
        out.append((p[0], p[1], chain, name))
    print(len(out), 'filling stations', [(o[3], round(o[0]), round(o[1])) for o in out])
    return [[round(o[0]*10), round(o[1]*10), o[2]] for o in out]


def signals(rows, fit, inside):
    """Traffic lights on record, one point for the lights of one junction."""
    from shapely import wkb
    from shapely.geometry import Point
    groups = []
    for r in rows:
        if r['class'] != 'traffic_signals':
            continue
        c = wkb.loads(r['geometry']).centroid
        p = fit.point([(c.x, c.y)])
        if not inside.contains(Point(p)):
            continue
        near = next((g for g in groups if math.dist(g[0], p) < 26), None)
        near.append(p) if near else groups.append([p])
    print(len(groups), 'junctions with lights on record')
    return [round(float(v)*10) for g in groups for v in np.mean(g, 0)]


def waiting(rows, fit, inside):
    """Bus stops with their names, and where the shared bicycles stand."""
    from shapely import wkb
    from shapely.geometry import Point
    stops, bikes = [], []
    for r in rows:
        if r['class'] not in ('bus_stop', 'bicycle_rental'):
            continue
        c = wkb.loads(r['geometry']).centroid
        p = fit.point([(c.x, c.y)])
        if not inside.contains(Point(p)):
            continue
        name = re.split(r'[(（]', (r['names'] or {}).get('primary') or '')[0].strip()
        if r['class'] == 'bicycle_rental':
            if all(math.dist(p, q) > 25 for q in bikes):
                bikes.append(p)
        elif name and len(name) < 11 and all(q[2] != name or math.dist(p, q[:2]) > 9 for q in stops):
            stops.append((*p, name))
    print(len(stops), 'bus stops,', len({s[2] for s in stops}), 'names;', len(bikes), 'bicycle stands')
    return [[round(x*10), round(z*10), n] for x, z, n in stops], [round(float(v)*10) for p in bikes for v in p]


def freeway(rows, fit, city):
    """The main deck and the narrow viaduct on either side of it, as they really run."""
    from shapely import wkb
    from shapely.geometry import LineString
    (ox, oz), m, lines = city['origin'], city['metresPerPixel'], []
    for r in rows:
        name, line = (r['names'] or {}).get('primary') or '', wkb.loads(r['geometry'])
        if r['class'] == 'motorway' and line.geom_type == 'LineString' and re.search('中山高速公路|淡水河橋|汐止五股', name):
            lines.append(('汐止' in name, LineString([fit.rough(metres([c]))[0] for c in line.coords])))
    old = LineString([((x-ox)*m, (z-oz)*m) for x, z in city['freeway']])
    tracks = {'north': [], 'main': [], 'south': []}
    for s in np.arange(5, old.length-5, 40):
        a, b = (np.array(old.interpolate(s+e).coords[0]) for e in (-1, 1))
        u = (b-a)/math.dist(a, b)
        n = np.array([-u[1], u[0]])
        cut = LineString([a-n*75, a+n*75])
        hit = {True: [], False: []}
        for high, line in lines:
            x = cut.intersection(line)
            for q in getattr(x, 'geoms', [x]):
                if q.geom_type == 'Point':
                    hit[high].append(float((np.array(q.coords[0])-a)@n))
        if len(hit[False]) < 2 or len(hit[True]) < 2:
            continue
        mid = (min(hit[False])+max(hit[False]))/2
        for key, off in (('main', mid), ('north', min(hit[True])), ('south', max(hit[True]))):
            tracks[key].append(a+n*off)
    out = {k: LineString(v).simplify(1.2) for k, v in tracks.items()}
    print('freeway', {k: (round(v.length), len(v.coords)) for k, v in out.items()})
    return {k: [round(c*10) for p in v.coords for c in p] for k, v in out.items()}


def build(folder):
    import pyarrow.parquet as pq
    from shapely import wkb, STRtree, Point, Polygon, LineString, box as span, unary_union
    from shapely.prepared import prep
    read = lambda k: pq.read_table(folder/f'{k}.parquet').to_pylist()
    city = json.loads(MAP.read_text())
    seg = [r for r in read('segment') if r['subtype'] == 'road' and r['class'] not in ('steps', 'cycleway', 'motorway', 'footway')]
    lines = [(r['class'], metres(wkb.loads(r['geometry']).coords)) for r in seg]
    fit = Fit(city, lines)
    print('streets off by', round(fit.left, 2), 'm before the local shift')
    ox, oz = city['origin']; k = city['metresPerPixel']
    outline = Polygon([((x-ox)*k, (z-oz)*k) for x, z in city['outline']]).buffer(0)
    greens = [Polygon([((x-ox)*k, (z-oz)*k) for x, z in g]).buffer(0) for g in city['greens']]
    greens += [Polygon([((x-ox)*k, (z-oz)*k) for x, z in g]).buffer(1.6) for g in city['pools']]
    town = outline.buffer(-3).difference(unary_union(greens))
    kerbs = [LineString(l).buffer(HALF[c]+SET_BACK[c], cap_style='flat' if c == 'a' else 'round') for c, l in fit.lines if len(l) > 1 and np.ptp(l, 0).max() > .1]
    kerb_tree = STRtree(kerbs)
    streets = [(c, LineString(l)) for c, l in fit.lines if len(l) > 1 and np.ptp(l, 0).max() > .1]
    # 巷, 弄 and the lanes whose name is not known; a narrow 街 with a name of its own is a shopping street.
    alley = [c == 'd' and bool(re.search('巷|弄|^$', city['names'][r[1]])) for (c, l), r in zip(fit.lines, city['roads']) if len(l) > 1 and np.ptp(l, 0).max() > .1]
    street_tree = STRtree([s for _, s in streets])
    deck = LineString([((x-ox)*k, (z-oz)*k) for x, z in city['freeway']]).buffer(15)
    inside = prep(town)

    # Grounds: schools, parks, pitches.
    grounds = []
    for r in read('land_use'):
        name = (r['names'] or {}).get('primary')
        if r['class'] not in ('school', 'park', 'pitch', 'track', 'university', 'playground', 'hospital'):
            continue
        g = fit.shape(wkb.loads(r['geometry'])) if r['geometry'] else None
        if g is None or g.geom_type not in ('Polygon', 'MultiPolygon') or not inside.intersects(g.representative_point()):
            continue
        grounds.append({'class': r['class'], 'name': SHORT.get(name, name), 'shape': g.buffer(0), 'tags': dict(r['source_tags'] or [])})
    campus = [g for g in grounds if g['class'] in ('school', 'university')]
    campus_tree = STRtree([g['shape'] for g in campus])

    # Buildings.
    found = []
    for r in read('building'):
        g = wkb.loads(r['geometry'])
        if r['is_underground'] or r['class'] in ('roof', 'carport', 'garage', 'garages', 'shed', 'toilets', 'service') or r['subtype'] == 'transportation':
            continue
        for part in getattr(g, 'geoms', [g]):
            s = fit.shape(part).buffer(0)
            if s.area < 16 or not inside.intersects(s.representative_point()):
                continue
            found.append({'shape': s, 'full': s.area, 'floors': r['num_floors'], 'class': r['class'], 'name': (r['names'] or {}).get('primary'), 'osm': r['sources'][0]['dataset'] == 'OpenStreetMap'})
    print(len(found), 'outlines on the map')
    # Heights: the source's own count where it has one, then the floors of the flats inside;
    # otherwise the usual height of outlines of the same size around it.
    doors = [(*fit.point((x, y)), n) for x, y, n in storeys(read('address')) if BOX[0] < x < BOX[2] and BOX[1] < y < BOX[3]]
    doors = [d for d in doors if inside.contains(Point(d[:2]))]
    door_tree = STRtree([Point(d[:2]) for d in doors])
    most = lambda v: max(set(v), key=lambda x: (v.count(x), x))
    at_doors = lambda s, reach: [doors[i][2] for i in door_tree.query(s.buffer(reach), 'intersects')]
    for n, b in enumerate(found):
        b['from'] = 'count' if b['floors'] else None
        if b['from'] or b['class'] in ('temple', 'industrial', 'warehouse', 'school', 'university'):
            continue
        v = at_doors(b['shape'], .5) or at_doors(b['shape'], 2.5)
        high = [q for q in v if q]
        if high:
            b['floors'], b['from'], b['mixed'] = most(high), 'flats', max(high)-min(high) > 1
        elif v:
            b['floors'], b['from'] = LOW[n % len(LOW)], 'house'
    print('heights:', collections.Counter(b['from'] for b in found))
    known = [b for b in found if b['from'] in ('count', 'flats')]
    from scipy.spatial import cKDTree
    spots = cKDTree([b['shape'].centroid.coords[0] for b in known])
    for n, b in enumerate(found):
        b['told'] = b['from'] in ('count', 'flats')
        if b['from']:
            continue
        ring = np.array(b['shape'].minimum_rotated_rectangle.exterior.coords)
        long_, short = sorted((math.dist(ring[0], ring[1]), math.dist(ring[1], ring[2])))[::-1]
        roll = (n*.6180339) % 1
        near = [known[i]['floors'] for i in spots.query_ball_point(b['shape'].centroid.coords[0], 260) if .5 < known[i]['full']/b['full'] < 2 and known[i]['floors'] > 6]
        if b['class'] in ('school', 'university'):
            b['floors'] = 1 if b['full'] < 90 else 2 if b['full'] < 280 else 4
        elif b['class'] in ('temple', 'industrial', 'warehouse'):
            b['floors'] = 2
        elif b['osm'] and near and b['full'] > 260 and short > 13 and (b['class'] == 'apartments' or long_ < 2.4*short):
            b['floors'] = sorted(near)[int(len(near)*roll)]
        elif b['full'] < 45:
            b['floors'] = 1+(roll > .35)
        else:
            # Rows and odd lots nobody counted: the usual walk-up flats of the area.
            b['floors'] = [4, 4, 4, 5, 5, 3, 4, 5, 2, 7][int(roll*10)] if long_ < 30 else [4, 4, 5, 4, 5][int(roll*5)]
    out, done = [], STRtree([b['shape'] for b in found])
    for n, b in enumerate(found):
        s = b['shape'].intersection(town)
        rivals = [found[i]['shape'] for i in done.query(s, 'intersects') if i != n and (found[i]['osm'], found[i]['full'], i) > (b['osm'], b['full'], n)]
        if rivals:
            s = s.difference(unary_union(rivals))
        cut = [kerbs[i] for i in kerb_tree.query(s)]
        if cut:
            s = s.difference(unary_union(cut))
        if s.is_empty or s.area < 14 or s.area < .22*b['full']:
            continue
        home = -1
        for i in campus_tree.query(b['shape'], 'intersects'):
            if campus[i]['shape'].intersection(b['shape']).area > .5*b['full']:
                home = int(i)
        for part in getattr(s, 'geoms', [s]):
            if part.geom_type != 'Polygon':
                continue
            for x, z, a, w, d in boxes(part.simplify(.4)):
                if min(w, d) < 2.6:
                    continue
                floors = b['floors']
                if b.get('mixed'):
                    # Several houses under one outline: each part goes by its own doors.
                    c, u = math.cos(a), math.sin(a)
                    v = [q for q in at_doors(Polygon([(x+c*p*w/2-u*q*d/2, z+u*p*w/2+c*q*d/2) for p, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))]), 1) if q]
                    floors = most(v) if v else floors
                out.append({'x': x, 'z': z, 'a': a, 'w': w, 'd': d, 'floors': int(min(45, floors)), 'told': b['told'], 'class': b['class'], 'campus': home, 'of': n, 'name': b['name']})
    out = tidy(out, kerbs, kerb_tree)
    print(len(out), 'boxes,', round(sum(o['w']*o['d'] for o in out)/1e4, 1), 'hectares')
    # Shops: every spot moves to a place of its own along the nearest kerb, on its own
    # side of the street; doubles of one shop are dropped.
    shops, seen, slots, quiet = [], collections.defaultdict(list), {}, 0
    ground_tree = STRtree([g['shape'] for g in campus])
    for r in sorted(read('place'), key=lambda r: -(r['confidence'] or 0)):
        if (r['confidence'] or 0) < .4 or r['operating_status'] in ('permanently_closed', 'temporarily_closed'):
            continue
        t = trade(r)
        if not t:
            continue
        p = fit.point(wkb.loads(r['geometry']).coords[0])
        if not inside.contains(Point(p)):
            continue
        ways = sorted((streets[i][1].distance(Point(p))-HALF[streets[i][0]], i) for i in street_tree.query(Point(p).buffer(45)))
        near = ways[0] if ways else None
        if near is None or near[0] > 34:
            continue
        # A shop near a corner or in a narrow block faces the bigger street, not the lane
        # behind it. A lane only keeps the everyday shops that surely stand in it.
        if alley[near[1]]:
            near = next((q for q in ways if not alley[q[1]] and q[0] < min(30, near[0]+14)), near)
            if alley[near[1]] and (near[0] > 9 or r['confidence'] < .6 or t[1] < 0 and t[0] not in LANE):
                quiet += 1
                continue
        key = t[1] if t[1] >= 0 else t[0]
        if any(math.dist(p, q) < (45 if t[1] >= 0 else 7) for q in seen[key]):
            continue
        cls, line = streets[near[1]]
        s0 = line.project(Point(p))
        a, b = (np.array(line.interpolate(max(0, min(line.length, s0+e))).coords[0]) for e in (-1, 1))
        u = (b-a)/(math.dist(a, b) or 1)
        side = 1 if (p-a)@np.array([-u[1], u[0]]) >= 0 else -1
        for step in range(15):
            s1 = s0+(step+1)//2*4.7*(1 if step % 2 else -1)
            if not 0 <= s1 <= line.length or any(abs(s1-q) < 4.6 for q in slots.get((near[1], side), ())):
                continue
            a, b = (np.array(line.interpolate(max(0, min(line.length, s1+e))).coords[0]) for e in (-1, 1))
            u = (b-a)/(math.dist(a, b) or 1)
            spot = (a+b)/2+np.array([-u[1], u[0]])*side*(HALF[cls]+SET_BACK[cls])
            if len(ground_tree.query(Point(spot), 'intersects')):
                continue
            slots.setdefault((near[1], side), []).append(s1)
            seen[key].append(p)
            shops.append((spot[0], spot[1], KINDS.index(t[0]) if t[1] < 0 else len(KINDS)+t[1], alley[near[1]]))
            break
    print(quiet, 'left out of the lanes;', sum(s[3] for s in shops), 'kept there')
    print(len(shops), 'shop fronts;', collections.Counter(KINDS[s[2]] if s[2] < len(KINDS) else 'chain' for s in shops).most_common(40))

    # Grounds: cut back from the streets, with a gate for every school.
    named = [(tidy_name((r['names'] or {}).get('primary')), LineString(fit.shape(wkb.loads(r['geometry'])))) for r in seg]
    keep = []
    for g in grounds:
        s = g['shape'].intersection(town)
        cut = [kerbs[i].buffer(-.35) for i in kerb_tree.query(s)]
        if cut:
            s = s.difference(unary_union(cut))
        parts = sorted(whole(s), key=lambda q: -q.area)
        if g['class'] != 'park':
            parts = [max((Polygon(q.exterior) for q in getattr(s, 'geoms', [s]) if q.geom_type == 'Polygon'), key=lambda q: q.area)] if parts else []
        for n, s in enumerate(parts):
            if s.area < 90:
                continue
            s = s.buffer(-.6, join_style='mitre').buffer(.6, join_style='mitre').simplify(1.2 if g['class'] == 'track' else .8)
            if s.geom_type != 'Polygon' or s.is_empty:
                continue
            kind = {'university': 'school', 'playground': 'pitch', 'hospital': 'yard'}.get(g['class'], g['class'])
            if kind == 'pitch' and not any(s.representative_point().within(c['shape']) for c in grounds if c['class'] in ('school', 'park')):
                continue
            entry = [kind, g['name'] or '' if not n else '', None, [round(v*10) for p in list(s.exterior.coords)[:-1] for v in p]]
            if kind == 'school':
                if not g['name'] or s.area < 2500:
                    continue
                entry[2] = [round(v*10) for v in gate(g['name'], s, streets, named)]
            keep.append(entry)
    keep.sort(key=lambda e: (['school', 'park', 'yard', 'track', 'pitch'].index(e[0]), e[1]))
    print(collections.Counter(e[0] for e in keep), 'schools', [e[1] for e in keep if e[0] == 'school'])

    keep += open_land(read, fit, town, kerbs, kerb_tree, keep, found)
    # Temples, markets and public buildings carry their real names, each at its own spot.
    marks = []
    def mark(kind, name, p):
        whole_name = name.replace(' ', '')
        name = re.sub(r'^(新北市立|新北市|台北縣|臺北縣)?(政府)?(警察局|消防局)?(三重區|蘆洲區|三重市|蘆洲市|三重|蘆洲)?(?=.{3})', '', re.split(r'[（(\-－_|｜/,，‧·]', name.replace(' ', ''))[0]) if kind != 'temple' else re.split(r'[（(\-－_|｜/,，]', name.replace(' ', ''))[0]
        if kind == 'public':  # Not cut in the middle of a word: 三重分局…, 市立圖書館.
            district = re.search('(三重|蘆洲)(?=分局)', whole_name)
            name = (district.group(1) if district and name.startswith('分局') else '市' if name.startswith('立') else '')+name
        if not re.fullmatch(r'[\u4e00-\u9fff]{3,9}', name) or any(m[1] == name and math.dist((m[2]/10, m[3]/10), p) < 400 for m in marks) or not inside.contains(Point(p)):
            return
        if len(name) < 4 and kind != 'temple' and '分局' not in name or re.fullmatch(r'(市民)?(活動中心|圖書館|體育館)|.*(國小|國中|高中).*|運動中心|福德宮', name) or len(campus_tree.query(Point(p), 'intersects')):
            return
        if any(math.dist((m[2]/10, m[3]/10), p) < 14 for m in marks):
            return
        marks.append([kind, name, round(p[0]*10), round(p[1]*10)])
    for b in found:
        c = b['shape'].centroid.coords[0]
        if b['name'] and b['class'] == 'temple':
            mark('church' if re.search(CHURCH, b['name']) else 'temple', b['name'], c)
        elif b['name'] and re.search(PUBLIC, b['name']):
            mark('public', b['name'], c)
    holy = STRtree([b['shape'] for b in found if b['class'] == 'temple'])
    for r in sorted(read('place'), key=lambda r: -(r['confidence'] or 0)):
        name = (r['names'] or {}).get('primary') or ''
        kind = r['basic_category'] or ''
        if (r['confidence'] or 0) < .55 or len(name) > 26:
            continue
        p = tuple(fit.point(wkb.loads(r['geometry']).coords[0]))
        if TRADE.get(kind) == 'altar' and re.search(r'(宮|廟|寺|堂|壇|殿|祠|教會|教堂)(?=$|[\s（(\-])', name):
            i = holy.query_nearest(Point(p), max_distance=16)
            church = re.search(CHURCH, name)
            if len(i):
                p = tuple(holy.geometries[i[0]].centroid.coords[0])
            elif r['confidence'] < .9 and not church:
                continue
            mark('church' if church else 'temple', name, p)
        elif kind in ('government_office', 'police_station', 'fire_station', 'library', 'market', 'farmers_market', 'community_center', 'hospital', 'government_department', 'museum', 'sport_or_fitness_facility', 'swimming_pool', 'cultural_center') and re.search(PUBLIC, name):
            mark('market' if '市場' in name else 'public', name, p)
    print(collections.Counter(m[0] for m in marks), [m[1] for m in marks])

    fuel, decks = stations(read('place'), fit, inside), freeway(read('segment'), fit, city)
    lights = signals(read('infrastructure'), fit, inside)
    stops, bikes = waiting(read('infrastructure'), fit, inside)

    # The coarse map for the houses no source has an outline of, two squares to a character.
    xs, zs = [d[0] for d in doors], [d[1] for d in doors]
    x0, z0 = math.floor(min(xs)/CELL), math.floor(min(zs)/CELL)
    wide, deep = math.floor(max(xs)/CELL)-x0+1, math.floor(max(zs)/CELL)-z0+1
    square = collections.defaultdict(list)
    for x, z, n in doors:
        square[(math.floor(z/CELL)-z0)*wide+math.floor(x/CELL)-x0].append(n)
    level = lambda v: 0 if not v else 1 if sum(q > 0 for q in v)*3 < len(v) else max(i for i, q in enumerate(STEPS) if q <= max(2, sorted(q for q in v if q)[sum(q > 0 for q in v)//2]))
    steps = [level(square.get(i)) for i in range(wide*deep+wide*deep % 2)]
    text = ''.join(Z85[steps[i]*8+steps[i+1]] for i in range(0, len(steps), 2))
    # A run of empty squares is a | and its length.
    text = re.sub('0{3,85}', lambda m: '|'+Z85[len(m[0])-1], text)
    print('storey map', wide, 'by', deep, len(text), 'characters', collections.Counter(steps))

    pack = bytearray()
    for o in sorted(out, key=lambda o: (o['x']//240, o['z']//240)):
        kind = 1 if o['campus'] >= 0 else {'temple': 2, 'industrial': 3, 'warehouse': 3, 'commercial': 4, 'retail': 4, 'office': 4, 'public': 5, 'library': 5}.get(o['class'], 0)
        angle = round((o['a'] % math.pi)/math.pi*4096) % 4096
        pack += struct.pack('<hhH', round(o['x']*10), round(o['z']*10), angle | kind << 12)
        size = min(1023, int(o['w']*5)) | min(255, int(o['d']*5)) << 10 | min(63, o['floors']) << 18
        pack += size.to_bytes(3, 'little')
    spots_ = b''.join(struct.pack('<hhB', round(x*10), round(z*10), t) for x, z, t, _ in shops)
    OUT.write_text(json.dumps({
        'source': f'Overture Maps {RELEASE}. Buildings and grounds: OpenStreetMap contributors (ODbL 1.0) and Shi et al., East Asian buildings, Zenodo 8174931 (CC BY 4.0). Shop spots and trades: Overture places (CDLA-Permissive 2.0, Apache 2.0, CC0 1.0). Storeys: house numbers of New Taipei City through OpenAddresses (CC BY 4.0). Cut and simplified for the game; heights are partly estimated; names of shops are not kept.',
        'kinds': KINDS, 'chains': len(CHAINS), 'boxes': pack85(pack), 'shops': pack85(spots_), 'storeys': [x0, z0, wide, CELL, text], 'grounds': keep, 'marks': marks, 'fuel': fuel, 'freeway': decks, 'signals': lights, 'stops': stops, 'bikes': bikes}, ensure_ascii=False, separators=(',', ':')))
    print(OUT.stat().st_size, 'bytes')
    return fit, city, found, out, shops, keep, campus, streets, town


OPEN = [
    # What lies open for real, first match wins: how the game draws it, then the source's classes.
    ('water', {'pond', 'basin', 'lake', 'water', 'reservoir'}), ('ball', {'stadium'}), ('court', {'pitch'}),
    ('parking', {'parking'}), ('farm', {'farmland', 'allotments', 'orchard'}), ('works', {'construction'}),
    ('depot', {'railway'}), ('lot', {'brownfield', 'greenfield'}),
    ('lawn', {'grass', 'garden', 'recreation_ground', 'village_green', 'flowerbed', 'cemetery', 'meadow', 'forest', 'wood', 'grassland', 'wetland', 'scrub'}),
]


def whole(s):
    """An outline has no holes in the game: cut through each one (a street through a park)."""
    from shapely import Polygon
    from shapely.geometry import box as span
    todo, out = [q for q in getattr(s, 'geoms', [s]) if q.geom_type == 'Polygon'], []
    while todo:
        q = todo.pop()
        hole = next((h for h in q.interiors if Polygon(h).area > 12), None)
        if hole is None:
            out.append(Polygon(q.exterior)); continue
        x, z = Polygon(hole).representative_point().coords[0]; x0, z0, x1, z1 = q.bounds
        for half in ((x0-1, z0-1, x, z1+1), (x, z0-1, x1+1, z1+1)) if x1-x0 > z1-z0 else ((x0-1, z0-1, x1+1, z), (x0-1, z, x1+1, z1+1)):
            c = q.intersection(span(*half)); todo += [t for t in getattr(c, 'geoms', [c]) if t.geom_type == 'Polygon' and t.area > 40]
    return out


def open_land(read, fit, town, kerbs, kerb_tree, keep, found):
    """Car parks, fields, building sites, the rail depot and the verges of the freeway, so that
    open ground looks like what it is and everything else can be filled with houses."""
    from shapely import wkb, STRtree, Polygon, LineString, box as span, unary_union
    raw = collections.defaultdict(list)
    for layer in ('land_use', 'infrastructure', 'land', 'water'):
        for r in read(layer):
            g = wkb.loads(r['geometry'])
            if g.geom_type not in ('Polygon', 'MultiPolygon'):
                continue
            kind = next((k for k, names in OPEN if r['class'] in names), None)
            name = (r['names'] or {}).get('primary') or ''
            if r['class'] == 'residential' and '重畫' in name:
                kind = 'lot'
            if r['class'] in ('industrial', 'commercial'):
                kind = 'industry'
            if kind:
                raw[kind].append((name, fit.shape(g).buffer(0)))
    way = [LineString(fit.shape(wkb.loads(r['geometry']))) for r in read('segment') if r['class'] == 'motorway']
    raw['verge'] = [('', g) for g in getattr(unary_union(way).buffer(30).buffer(-13), 'geoms', [])] or [('', unary_union(way).buffer(30).buffer(-13))]
    homes = STRtree([b['shape'] for b in found])
    done = unary_union([Polygon(np.array(e[3]).reshape(-1, 2)/10).buffer(.3) for e in keep if e[0] in ('school', 'park', 'yard')])
    out = []
    for kind in [k for k, _ in OPEN]+['verge', 'industry']:
        for name, g in raw[kind]:
            if not g.intersects(town):
                continue
            s = g.intersection(town).difference(done)
            cut = [kerbs[i].buffer(-.35) for i in kerb_tree.query(s)]
            if cut:
                s = s.difference(unary_union(cut))
            # A plot sold as building land counts as open only where nothing stands yet.
            if kind == 'lot' and name or kind == 'verge':
                s = s.difference(unary_union([homes.geometries[i].buffer(4) for i in homes.query(s, 'intersects')])).buffer(-3).buffer(3)
            for q in whole(s):
                q = q.buffer(-1.2, join_style='mitre').buffer(1.2, join_style='mitre').simplify(1.6 if kind == 'verge' else 1.)
                q = max(getattr(q, 'geoms', [q]), key=lambda t: t.area, default=q)
                if q.is_empty or q.geom_type != 'Polygon' or q.area < {'court': 200, 'water': 60, 'industry': 2500, 'verge': 500}.get(kind, 260):
                    continue
                stands = sum(homes.geometries[i].intersection(q).area for i in homes.query(q, 'intersects'))
                if kind in ('works', 'parking', 'lot', 'lawn') and stands > .4*q.area:
                    continue   # built on since
                # Long strips are cut along the drawing tiles, so that a piece is never far from its tile.
                parts = [q]
                if kind in ('verge', 'lawn', 'depot', 'farm') and max(q.bounds[2]-q.bounds[0], q.bounds[3]-q.bounds[1]) > 200:
                    x0, z0, x1, z1 = (int(v//240) for v in q.bounds)
                    parts = [t for i in range(x0, x1+1) for j in range(z0, z1+1) for c in [q.intersection(span(i*240, j*240, i*240+240, j*240+240))] for t in getattr(c, 'geoms', [c]) if t.geom_type == 'Polygon' and t.area > 40]
                for t in parts:
                    out.append([kind, '', None, [round(v*10) for p in list(t.exterior.coords)[:-1] for v in p]])
                if kind != 'industry':
                    done = done.union(q.buffer(.3))
    # The tracks of the depot.
    yards = [g for _, g in raw['depot']]
    for r in read('segment'):
        if r['subtype'] != 'rail' or not yards:
            continue
        g = fit.shape(wkb.loads(r['geometry'])).intersection(unary_union(yards).intersection(town))
        for q in getattr(g, 'geoms', [g]):
            if q.geom_type == 'LineString' and q.length > 25:
                out.append(['rails', '', None, [round(v*10) for p in q.simplify(.5).coords for v in p]])
    print('open land', collections.Counter(e[0] for e in out), {k: round(sum(Polygon(np.array(e[3]).reshape(-1, 2)/10).area for e in out if e[0] == k)/1e4, 1) for k in {e[0] for e in out} if k != 'rails'}, 'ha')
    return out


PUBLIC = r'運動中心|圖書館|分局|派出所|區公所|戶政|地政|稅捐|消防|分隊|活動中心|聯合醫院|市場$|郵局$|衛生所|國民運動|靜思堂|古宅|游泳池|體育館|代表會|調解'


def tidy_name(name):
    return re.sub(r'[一二三四五六七]段$', '', re.sub(r'^(三重|蘆洲)區', '', (name or '').replace(' ', '')))


SHORT = {'新北市立三重高中': '三重高中', '國立空中大學': '空中大學'}
# The street each school gives as its address, or the spot of a gate known from a picture.
FRONT = {
    '五華國小': (1405, -1347), '碧華國小': '五華街', '碧華國中': '自強路', '新北高中': '三信路', '三重高中': '集美街', '三重商工': '中正北路', '三和國中': '三和路', '三民高中': '三民路', '蘆洲國中': '中正路', '蘆洲國小': '中正路', '鷺江國小': '民族路', '鷺江國中': '長安西路',
    '仁愛國小': '民族路', '忠義國小': '光榮路', '成功國小': '長安街', '永福國小': '永福街', '徐匯中學': '中山一路', '厚德國小': '忠孝路', '三重國小': '三和路', '光榮國中': '介壽路', '光榮國小': '介壽路', '二重國中': '忠孝路', '二重國小': '大有街', '重陽國小': '中正北路', '明志國中': '中正北路',
    '修德國小': '重陽路', '正義國小': '信義西街', '光興國小': '正義南路', '集美國小': '集美街', '三光國小': '大同南路', '格致高中': '大智街', '更寮國小': '四維路', '空中大學': '中正路',
}


def gate(name, ring, streets, named):
    """Where the main gate stands on the school's edge, and the way it faces: x, z, out x, out z (out in tenths)."""
    from shapely import Point
    line = ring.exterior
    want = FRONT.get(name)
    near = [l for _, l in streets if l.distance(ring) < 40]
    wide = [HALF[c] for c, l in streets if l.distance(ring) < 40]
    best = None
    own = [l for n, l in named if n == want and l.distance(ring) < 60] if isinstance(want, str) else []
    for i in range(int(line.length/2)):
        p = line.interpolate(i*2+1)
        q0, q1 = line.interpolate(i*2+.5), line.interpolate(i*2+1.5)
        u = np.array([q1.x-q0.x, q1.y-q0.y]); u = u/(np.hypot(*u) or 1)
        out = np.array([-u[1], u[0]])
        if ring.contains(Point(p.x+out[0]*.5, p.y+out[1]*.5)):
            out = -out
        # A gate wants eight metres of straight edge either way and the street right in front.
        e0, e1 = line.interpolate((i*2+1-6) % line.length), line.interpolate((i*2+1+6) % line.length)
        bend = 12-math.dist((e0.x, e0.y), (e1.x, e1.y))
        ahead = Point(p.x+out[0]*7, p.y+out[1]*7)
        road = min((l.distance(ahead)-h for l, h in zip(near, wide)), default=99)
        score = road*1.2+max(0, bend)*3
        if isinstance(want, tuple):
            score += math.dist(want, (p.x, p.y))*2
        elif own:
            score += min(l.distance(p) for l in own)*2
        mid = ring.centroid
        score += abs((np.array([p.x-mid.x, p.y-mid.y]))@u)*.05
        if best is None or score < best[0]:
            best = (score, p.x, p.y, out[0], out[1])
    print('  gate', name, 'score', round(best[0], 1), round(best[1]), round(best[2]), '' if own or isinstance(want, tuple) else 'no street '+str(want))
    return best[1:]


def tidy(out, kerbs, kerb_tree):
    """Shrinks boxes until none reaches into a street or into another box."""
    from shapely import Polygon, STRtree
    def shape(o, grow=0.):
        c, s, w, d = math.cos(o['a']), math.sin(o['a']), o['w']/2+grow, o['d']/2+grow
        return Polygon([(o['x']+u*c-v*s, o['z']+u*s+v*c) for u, v in ((-w, -d), (w, -d), (w, d), (-w, d))])
    more = []
    for o in out:
        # Long and deep blocks are cut so that a box always fits its record.
        n, m = math.ceil(o['w']/120), math.ceil(o['d']/50)
        for i in range(n):
            for j in range(m):
                u, v = ((i+.5)/n-.5)*o['w'], ((j+.5)/m-.5)*o['d']
                c, s = math.cos(o['a']), math.sin(o['a'])
                more.append({**o, 'x': o['x']+u*c-v*s, 'z': o['z']+u*s+v*c, 'w': o['w']/n-.02, 'd': o['d']/m-.02})
    out = more
    def trim(o, hits):
        """Takes 25 cm off the side that lies deepest in what it hits."""
        best = None
        for axis, sign in (('w', 1), ('w', -1), ('d', 1), ('d', -1)):
            t = dict(o); t[axis] -= .25
            c, s = math.cos(o['a']), math.sin(o['a']); e = sign*.125
            t['x'] += e*c if axis == 'w' else -e*s; t['z'] += e*s if axis == 'w' else e*c
            q = shape(t); left = sum(q.intersection(h).area for h in hits)/max(.01, q.area)**.5
            if best is None or left < best[0]:
                best = (left, t)
        o.update(best[1])
    kept = []
    for o in out:
        for _ in range(90):
            q = shape(o, .12); hits = [kerbs[i].buffer(-.25) for i in kerb_tree.query(q, 'intersects')]; hits = [h for h in hits if h.intersects(q)]
            if not hits or min(o['w'], o['d']) < 2.6:
                break
            trim(o, hits)
        else:
            continue
        if min(o['w'], o['d']) >= 2.6 and o['w']*o['d'] > 13:
            kept.append(o)
    kept.sort(key=lambda o: -o['w']*o['d'])
    shapes = [shape(o, .1) for o in kept]
    tree = STRtree(shapes)
    final, gone = [], set()
    for i, o in enumerate(kept):
        for _ in range(110):
            hits = [shapes[j] for j in tree.query(shapes[i], 'intersects') if j < i and j not in gone and shapes[j].intersects(shapes[i])]
            if not hits:
                break
            trim(o, hits); shapes[i] = shape(o, .1)
            if min(o['w'], o['d']) < 2.6:
                break
        if hits or min(o['w'], o['d']) < 2.6:
            gone.add(i)
        else:
            final.append(o)
    return final


if __name__ == '__main__':
    todo, folder = sys.argv[1], pathlib.Path(sys.argv[2])
    if todo == 'fetch':
        folder.mkdir(parents=True, exist_ok=True); fetch(folder)
    else:
        build(folder)
