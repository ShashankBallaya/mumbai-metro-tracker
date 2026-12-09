# Builds the Mumbai Water Metro for the site: src/data/water-metro.geojson (routes and terminals).
#
# The Maharashtra Maritime Board (MMB) runs the project; Kochi Metro Rail Ltd (KMRL) did the study. The routes and
# terminals come from KMRL's "Figure 1 Proposed routes and Locations" (KMRL and MMB logos), posted on X by
# @AmeyKulkarni_21 (Dec 2026). The figure is a schematic: 10 routes, 21 terminals, no scale.
#
# Terminals: an OpenStreetMap ferry terminal or jetty where one exists ('osm' below); else placed by hand on the water's
# edge at the place the figure names ('placed'), checked on the map tiles at /lab/water-metro/. NMIA's water terminal
# site is not published: the point is on the creek nearest the airport.
# Routes: drawn by hand over open water between the terminals, in the order the figure gives, so that no line crosses
# land at hub zoom. They show which terminals each route joins, not a sailing line: graded unverified (indicative).
# The 8 existing ferry routes in Phase 1 (FPJ, 17 Apr 2026: MMB's project consultant tender) are not in the figure;
# where OpenStreetMap has their ferry line, they are kept for the page, not the hub.
#
# Run from the repo root: python scripts/build-water-metro.py   (no downloads; OSM points were read 2026-12-09)
import json
import math

CHECKED = '2026-12-09'
FIGURE = 'https://x.com/AmeyKulkarni_21/status/2130496852135158159'
OUT = 'src/data/water-metro.geojson'
TRACE = 'scripts/data/water-metro-trace.json'  # written by scripts/trace-water-metro.mjs

# id: (name, lng, lat, how). 'osm' = OpenStreetMap ferry terminal or jetty (id in the note); 'placed' = by hand.
TERMINALS = {
    'vasai': ('Vasai', 72.81964, 19.32930, 'osm', 'Vasai Dock Jetty, node 13702167901'),
    'mira-bhayandar': ('Mira Bhayandar', 72.85057, 19.31931, 'osm', 'Bhayandar Jetty, node 12435086000'),
    'fountain-junction': ('Fountain Junction', 72.8800, 19.3010, 'placed', None),
    'gaimukh': ('Gaimukh', 72.9330, 19.2950, 'placed', None),
    'nagale': ('Nagale', 72.9720, 19.2950, 'placed', 'north bank, as in the figure'),
    'kalher': ('Kalher', 73.00365, 19.24631, 'osm', 'unnamed ferry terminal, node 1643401357'),
    'kolshet': ('Kolshet', 72.99811, 19.24531, 'osm', 'unnamed ferry terminal, node 1643401333'),
    'kalyan': ('Kalyan', 73.1265, 19.2470, 'placed', None),
    'mumbra': ('Mumbra', 73.0250, 19.1960, 'placed', None),
    'mulund': ('Mulund', 72.9690, 19.1680, 'placed', None),
    'airoli': ('Airoli', 72.9880, 19.1520, 'placed', None),
    'vashi': ('Vashi', 72.98416, 19.07554, 'osm', 'Sagar Vihar (Vashi), way 566076849'),
    'belapur': ('Belapur', 73.03388, 19.00542, 'osm', 'Belapur Jetty, way 1390772788'),
    'nmia': ('NMIA', 73.0280, 18.9890, 'placed', 'site not published; south shore of the creek mouth, nearest the airport'),
    'gateway': ('Gateway', 72.83472, 18.92178, 'osm', 'Gateway of India, node 870449764'),
    'nariman-point': ('Nariman Point', 72.8205, 18.9250, 'placed', None),
    'worli': ('Worli', 72.8150, 19.0185, 'placed', None),
    'bandra': ('Bandra', 72.8190, 19.0420, 'placed', None),
    'versova': ('Versova', 72.80343, 19.14363, 'osm', 'Versova Jetty, node 1640461450'),
    'marve': ('Marve', 72.79839, 19.19953, 'osm', 'Marve Jetty, node 627734256'),
    'borivali': ('Borivali', 72.82339, 19.23368, 'osm', 'Borivali (Gorai) jetty, node 593916996'),
}

# The figure's 10 routes: number, terminals in order, the figure's colour (its legend), and Phase 1 per the PMC tender
# (FPJ, 17 Apr 2026) where the tender names the route.
ROUTES = [
    (1, ['vasai', 'mira-bhayandar', 'fountain-junction', 'gaimukh', 'nagale', 'kalher'], '#d7262b', True),
    (2, ['kalyan', 'mumbra', 'kalher', 'kolshet'], '#f0a73a', True),
    (3, ['kalher', 'mulund', 'airoli', 'vashi', 'nmia'], '#8e1f7e', False),
    (4, ['vashi', 'nmia'], '#0f7a4a', True),
    (5, ['belapur', 'nmia'], '#d6338a', True),
    (6, ['gateway', 'nmia'], '#e5632d', True),
    (7, ['gateway', 'vashi'], '#a2825f', True),
    (8, ['vasai', 'marve'], '#f2e33b', False),
    (9, ['borivali', 'marve', 'versova', 'bandra'], '#1b2fa8', False),
    (10, ['bandra', 'worli', 'nariman-point'], '#7cc242', True),
]

# Water waypoints between two terminals (lng, lat), in the direction a -> b. A leg not listed is a straight line.
VIA = {
    ('vasai', 'mira-bhayandar'): [],
    ('mira-bhayandar', 'fountain-junction'): [(72.8650, 19.3120)],
    ('fountain-junction', 'gaimukh'): [(72.9050, 19.3030)],
    ('gaimukh', 'nagale'): [(72.9480, 19.2900)],
    ('nagale', 'kalher'): [(72.9850, 19.2620)],
    ('kalyan', 'mumbra'): [(73.0900, 19.2350), (73.0550, 19.2100)],
    ('mumbra', 'kalher'): [(73.0100, 19.2150)],
    ('kalher', 'kolshet'): [],
    ('kalher', 'mulund'): [(72.9900, 19.2150), (72.9780, 19.1900)],
    ('mulund', 'airoli'): [],
    ('airoli', 'vashi'): [(72.9850, 19.1150)],
    ('vashi', 'nmia'): [(72.9900, 19.0400), (73.0200, 18.9950)],
    ('belapur', 'nmia'): [],
    ('gateway', 'nmia'): [(72.8700, 18.9300), (72.9600, 18.9800), (73.0100, 18.9850)],
    ('gateway', 'vashi'): [(72.8700, 18.9350), (72.9300, 19.0000), (72.9700, 19.0500)],
    ('vasai', 'marve'): [(72.8000, 19.3200), (72.7750, 19.2700), (72.7800, 19.2100)],
    ('borivali', 'marve'): [(72.8100, 19.2200)],
    ('marve', 'versova'): [(72.7850, 19.1800), (72.7900, 19.1500)],
    ('versova', 'bandra'): [(72.7950, 19.1200), (72.8050, 19.0600)],
    ('bandra', 'worli'): [(72.8080, 19.0300)],
    ('worli', 'nariman-point'): [(72.8050, 18.9900), (72.8100, 18.9400)],
}

KX = 111_319.49 * math.cos(math.radians(19.1))
KY = 111_132.954


def leg(a, b, traced):
    if f'{a}|{b}' in traced:
        return [tuple(p) for p in traced[f'{a}|{b}']]
    if f'{b}|{a}' in traced:
        return [tuple(p) for p in reversed(traced[f'{b}|{a}'])]
    if (a, b) in VIA:
        mid = VIA[(a, b)]
    elif (b, a) in VIA:
        mid = list(reversed(VIA[(b, a)]))
    else:
        raise SystemExit(f'no leg {a} -> {b}')
    pa, pb = TERMINALS[a][1:3], TERMINALS[b][1:3]
    return [pa, *mid, pb]


def km(coords):
    return sum(math.hypot((q[0] - p[0]) * KX, (q[1] - p[1]) * KY) for p, q in zip(coords, coords[1:])) / 1000


def main():
    try:
        tr = json.load(open(TRACE, encoding='utf-8'))
    except FileNotFoundError:
        tr = {'legs': {}, 'terminals': {}}
    traced, shore = tr['legs'], tr['terminals']
    features = []
    for n, stops, colour, phase1 in ROUTES:
        coords = []
        for a, b in zip(stops, stops[1:]):
            part = leg(a, b, traced)
            coords += part if not coords else part[1:]
        names = [TERMINALS[s][0] for s in stops]
        features.append({'type': 'Feature', 'properties': {
            'kind': 'route', 'route': n, 'name': ' – '.join(names), 'stops': stops, 'colour': colour,
            'phase_1': phase1, 'length_km': round(km(coords), 1), 'indicative': True,
            'status': 'unverified', 'source_url': FIGURE, 'last_verified': CHECKED},
            'geometry': {'type': 'LineString', 'coordinates': [[round(x, 5), round(y, 5)] for x, y in coords]}})
    served = {}
    for n, stops, _, _ in ROUTES:
        for s in stops:
            served.setdefault(s, []).append(n)
    for tid, (name, lng, lat, how, note) in TERMINALS.items():
        on = shore.get(tid)
        at = [on['lng'], on['lat']] if on else [lng, lat]
        features.append({'type': 'Feature', 'properties': {
            'kind': 'terminal', 'id': tid, 'name': name, 'routes': served[tid],
            'interchange': len(served[tid]) > 1, 'position': how, 'position_note': note, 'seed': [lng, lat],
            'status': 'unverified', 'source_url': FIGURE, 'last_verified': CHECKED},
            'shore_moved_m': on['moved_m'] if on else None,
            'geometry': {'type': 'Point', 'coordinates': at}})
    gj = {'type': 'FeatureCollection',
          'properties': {'note': "Mumbai Water Metro, KMRL's proposed routes (figure 1), indicative. "
                                 'Built by scripts/build-water-metro.py.', 'last_verified': CHECKED},
          'features': features}
    with open(OUT, 'w', encoding='utf-8', newline='\n') as fh:
        json.dump(gj, fh, ensure_ascii=False, indent=1)
        fh.write('\n')
    for f in features:
        p = f['properties']
        if p['kind'] == 'route':
            print(f"  route {p['route']:>2} {p['length_km']:5.1f} km  {p['name']}")


if __name__ == '__main__':
    main()
