# Builds Line 10's indicative route and stations for the hub map and the route maps:
#   src/data/line-10-alignment.geojson   (the route)
#   src/data/planned-stations.json       (the "line-10" entry: its stations, in order)
#
# Source: MMRDA's final Detailed Project Report for Mumbai Metro Line 10, Gaimukh to Shivaji Chowk (Mira Road),
# March 2019 (DPR below). It extends Line 4 from Gaimukh: 9.209 km, four new stations, all elevated:
# Gaimukh Reti Bundar (ch. 35561.281 m), Varsova Char Phata (39903.626), Kashimira (42588.267) and Shivaji Chowk
# (Mira Road) (43461.208), the terminal. Gaimukh, Line 4's station, is listed first, as the line starts there
# (Free Press Journal's 2026 report of 5 stations counts it too).
# Positions (the DPR has no station coordinates; its section 4.2.6.1 describes where each station is):
#   - the route follows the DPR's 11 borehole points (Table 4.17, UTM zone 43N, converted below), which run along
#     the alignment from Gaimukh to Kashimira;
#   - Gaimukh Reti Bundar: "off the road near Vasai Creek" after the alignment crosses Ghodbunder Road;
#     OpenStreetMap's Gaimukh bus stop by the creek, between boreholes BH-02 and BH-03;
#   - Varsova Char Phata: "on the right side of the road ... before the junction of Ghodbunder Road and Varsova
#     Road/WEH" (Fountain junction); OpenStreetMap's Varsova / Fountain Hotel bus stop;
#   - Shivaji Chowk (Mira Road): on the left side of the Kashimira Flyover, with an interchange to Line 9's station
#     across it (Amar Palace in the DPR, Miragaon today); the Chhatrapati Shivaji Maharaj statue at the junction;
#   - Kashimira: 872.941 m before Shivaji Chowk along the borehole line (the DPR's inter-station distance).
# Indicative: the DPR's alignment drawings are not traced.
# Run from the repo root: python scripts/build-line10.py   (no downloads)
import json
import math

CHECKED = '2026-12-11'
DPR = 'https://mmrda.maharashtra.gov.in/sites/default/files/2021-10/Metro%20Line%2010.pdf'
FPJ = 'https://www.freepressjournal.in/mumbai/maharashtra-approves-8535-crore-mumbai-metro-line-10-project-with-ghodbunder-road-widening'
OUT_LINE = 'src/data/line-10-alignment.geojson'
OUT_STATIONS = 'src/data/planned-stations.json'

# DPR Table 4.17, borehole coordinates (UTM zone 43N, metres), in route order.
BOREHOLES = [('BH-01', 283966, 2133596), ('BH-02', 283176, 2133774), ('BH-03', 282591, 2133319),
             ('BH-04', 281869, 2133104), ('BH-05', 281150, 2132798), ('BH-06', 280551, 2132767),
             ('BH-07', 280046, 2133436), ('BH-08', 279347, 2133786), ('BH-09', 278629, 2133933),
             ('BH-10', 278366, 2133042), ('BH-11', 277718, 2132495)]


def utm_to_ll(e, n, zone=43):
    """WGS84 UTM (northern hemisphere) to (lng, lat)."""
    a, f, k0 = 6378137.0, 1 / 298.257223563, 0.9996
    e2 = f * (2 - f)
    ep2 = e2 / (1 - e2)
    m = n / k0
    mu = m / (a * (1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256))
    e1 = (1 - math.sqrt(1 - e2)) / (1 + math.sqrt(1 - e2))
    p = (mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * math.sin(4 * mu)
         + (151 * e1 ** 3 / 96) * math.sin(6 * mu))
    c, t = ep2 * math.cos(p) ** 2, math.tan(p) ** 2
    nn = a / math.sqrt(1 - e2 * math.sin(p) ** 2)
    r = a * (1 - e2) / (1 - e2 * math.sin(p) ** 2) ** 1.5
    d = (e - 500000) / (nn * k0)
    lat = p - (nn * math.tan(p) / r) * (d ** 2 / 2 - (5 + 3 * t + 10 * c - 4 * c ** 2 - 9 * ep2) * d ** 4 / 24
                                       + (61 + 90 * t + 298 * c + 45 * t ** 2 - 252 * ep2 - 3 * c ** 2) * d ** 6 / 720)
    lon = (d - (1 + 2 * t + c) * d ** 3 / 6 + (5 - 2 * c + 28 * t - 3 * c ** 2 + 8 * ep2 + 24 * t ** 2) * d ** 5 / 120) / math.cos(p)
    return (round((zone - 1) * 6 - 180 + 3 + math.degrees(lon), 6), round(math.degrees(lat), 6))


KX = 111_319.49 * math.cos(math.radians(19.28))
KY = 111_132.954
dist = lambda a, b: math.hypot((b[0] - a[0]) * KX, (b[1] - a[1]) * KY)


def main():
    bh = {name: utm_to_ll(e, n) for name, e, n in BOREHOLES}
    g4 = next(s for s in json.load(open('src/data/lines/line-4/stations.json', encoding='utf-8'))['stations'] if s['name'] == 'Gaimukh')['location']
    gaimukh = (g4['lng'], g4['lat'])
    reti = (72.93629, 19.28511)
    varsova = (72.90444, 19.28488)
    shivaji = (72.88259, 19.27276)
    route = [gaimukh, bh['BH-01'], bh['BH-02'], reti, bh['BH-03'], bh['BH-04'], bh['BH-05'], bh['BH-06'], bh['BH-07'],
             varsova, bh['BH-08'], bh['BH-09'], bh['BH-10'], bh['BH-11'], shivaji]
    # Kashimira: 872.941 m back from Shivaji Chowk along the route.
    left, i = 872.941, len(route) - 1
    while dist(route[i - 1], route[i]) < left:
        left -= dist(route[i - 1], route[i])
        i -= 1
    t = left / dist(route[i - 1], route[i])
    kashimira = (round(route[i][0] + (route[i - 1][0] - route[i][0]) * t, 6), round(route[i][1] + (route[i - 1][1] - route[i][1]) * t, 6))
    route.insert(i, kashimira)
    stations = [
        ('Gaimukh', gaimukh, "Line 4's Gaimukh station point (MMRDA), where Line 10 starts"),
        ('Gaimukh Reti Bundar', reti, 'DPR: off the road near Vasai Creek; OpenStreetMap node 10247438207 (Gaimukh bus stop, by the creek)'),
        ('Varsova Char Phata', varsova, 'DPR: right side of the road before the Ghodbunder Road and Varsova Road/WEH junction; OpenStreetMap node 10247438198 (Varsova / Fountain Hotel bus stop)'),
        ('Kashimira', kashimira, "DPR: left side of the Kashimira Flyover, 872.941 m before Shivaji Chowk; measured back along the DPR's borehole line"),
        ('Shivaji Chowk (Mira Road)', shivaji, "DPR: left side of the Kashimira Flyover, interchange with Line 9 (Amar Palace, now Miragaon); OpenStreetMap node 9775192485 (Chhatrapati Shivaji Maharaj statue)"),
    ]
    pts = [{'name': n, 'lat': at[1], 'lng': at[0], 'part': 'main', 'stage': 'planned', 'position': f'indicative: {w}'} for n, at, w in stations]
    km = sum(dist(a, b) for a, b in zip(route, route[1:])) / 1000
    gj = {
        'type': 'FeatureCollection',
        'properties': {'note': "Line 10, indicative: the borehole line of MMRDA's DPR (March 2019) between the station places. "
                               'Built by scripts/build-line10.py.', 'last_verified': CHECKED},
        'features': [{'type': 'Feature',
                      'properties': {'part': 'main', 'name': 'Gaimukh to Shivaji Chowk (Mira Road)', 'status': 'unverified',
                                     'indicative': True, 'source_url': DPR, 'length_m': round(km * 1000)},
                      'geometry': {'type': 'LineString', 'coordinates': [list(c) for c in route]}}],
    }
    with open(OUT_LINE, 'w', encoding='utf-8', newline='\n') as fh:
        json.dump(gj, fh, indent=1)
        fh.write('\n')
    data = json.load(open(OUT_STATIONS, encoding='utf-8'))
    data['lines']['line-10'] = {'sources': {'list': DPR, 'list_by': None, 'list_status': 'verified',
                                            'list_note': "MMRDA's final DPR for Line 10 (March 2019), sections 0.4.2 and 4.2.6",
                                            'list_label': "MMRDA's Line 10 DPR (March 2019)",
                                            'facts': FPJ, 'facts_status': 'reported', 'positions_status': 'unverified'},
                                'last_verified': CHECKED, 'stations': pts}
    data['lines']['line-10']['sources'].pop('list_by')
    with open(OUT_STATIONS, 'w', encoding='utf-8', newline='\n') as fh:
        json.dump(data, fh, ensure_ascii=False, indent=2)
        fh.write('\n')
    print(f'{len(pts)} stations (4 new), {km:.2f} km along the borehole line (DPR: 9.209 km). Kashimira at {kashimira}')


if __name__ == '__main__':
    main()
