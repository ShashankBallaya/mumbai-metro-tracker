# Builds Line 14's indicative route and stations for the hub map and the route maps:
#   src/data/line-14-alignment.geojson   (the route)
#   src/data/planned-stations.json       (the "line-14" entry: its stations, in order)
#
# MMRDA has published no station list for Line 14 (Kanjurmarg to Badlapur); its project report is being
# redone (checked 2026-12-10). Source for the 23 stations and their order: @haldilal's "Detailed Plans/station" post
# on X (21 May 2026), stations 1 to 10 in the post and 11 to 23 in his two replies, with four satellite images of the
# trace. Sent by the owner on 10 Dec 2026; graded unverified. The images show the line leaving Line 6 at Kanjur Marg (W)
# (JVLR Interchange) and Vikhroli (EEH), north up the Eastern Express Highway, over the creek into Ghansoli west (not
# through Airoli, he says in a reply), then Koparkhairane, Ghansoli, Mahape, Shilphata, and along Line 12A's road to
# Katai, then east to Ambernath and Badlapur.
# Each station is put at the place its name points to (OpenStreetMap, or Line 6 / Line 12A station points). Where no
# map source names the place, the station is spaced evenly between its placed neighbours (an estimate), or put where
# the post's images show it. The route is straight lines between stations: indicative only.
# Run from the repo root: python scripts/build-line14.py   (no downloads; the points are below)
import json
import math

CHECKED = '2026-12-10'
POST = 'https://x.com/haldilal/status/2057321486449250647'
# MMRDA's undated master plan map (upload folder May 2023, sent by the owner on 22 Dec 2026) draws Line 14 too, "Indicative,
# under study": within about 0.4 km of these stations from Ghansoli to Pale, up to 3.8 km away at the Badlapur end.
MASTER = 'https://mmrda.maharashtra.gov.in/sites/default/files/2023-05/Map2.jpg'
MASTER_NOTE = ("MMRDA's Mumbai Metro Master Plan shows a similar route from Ghansoli to Pale, marked indicative and "
               'under study. Its path differs at the Badlapur end.')
OUT_LINE = 'src/data/line-14-alignment.geojson'
OUT_STATIONS = 'src/data/planned-stations.json'


def station_of(line, name):
    for s in json.load(open(f'src/data/lines/{line}/stations.json', encoding='utf-8'))['stations']:
        if s['name'] == name:
            return (s['location']['lng'], s['location']['lat'])
    raise KeyError(name)


# (name, (lng, lat) or None for "spaced between neighbours", what the point is)
STATIONS = [
    ('JVLR Interchange', ('line-6', 'Kanjur Marg (W)'), "Line 6's Kanjur Marg (W) station point (MMRDA), where the post's first image leaves Line 6"),
    ('EEH', ('line-6', 'Vikhroli (EEH)'), "Line 6's Vikhroli (EEH) station point (MMRDA)"),
    ('Sairaj', (72.946, 19.137), "No map source; put on the Eastern Express Highway north of Vikhroli (EEH), as the post's first image shows"),
    ('Savoli', (72.988, 19.119), "No map source; put in Ghansoli west by the creek, as the post's second image shows"),
    ('Koparkhairane', (73.01131, 19.10325), 'OpenStreetMap way 655530301 (Koparkhairne railway station)'),
    ('Ghansoli', (73.00702, 19.11631), 'OpenStreetMap way 655530297 (Ghansoli railway station)'),
    ('Mahape Interchange', (73.02357, 19.1093), 'OpenStreetMap node 5547929546 (Mahape)'),
    ('Shilphata', ('line-12a', 'Kalyan Phata'), "Line 12A's Kalyan Phata (Shilphata junction) point"),
    ('Chintamani', (73.0516, 19.14755), 'OpenStreetMap node 10247438119 (Chintamani Hotel / Jain Temple bus stop)'),
    ('Padle', ('line-12a', 'Padle Gaon'), "Line 12A's Padle Gaon point"),
    ('Khidkali', (73.06397, 19.1567), 'OpenStreetMap node 10247438114 (Khidkali Temple bus stop)'),
    ('Palava', (73.07489, 19.16345), 'OpenStreetMap node 8729122917 (Palava Phase 1)'),
    ('Katai', ('line-12a', 'Katai Naka'), "Line 12A's Katai Naka point"),
    ('Hedutane Interchange', None, ''),
    ('Khoni', None, ''),
    ('Dhamtan', None, ''),
    ('Nevali', (73.13241, 19.17979), 'OpenStreetMap way 247721309 (Nevali Naka)'),
    ('Pale', (73.17848, 19.18945), 'OpenStreetMap way 1338778555 (Pale Road, Ambernath)'),
    ('Ambernath', (73.18469, 19.21006), 'OpenStreetMap node 276562803 (Ambarnath railway station)'),
    ('Chikoli', (73.21551, 19.18545), 'OpenStreetMap way 1501792275 (Chikhloli railway station, being built)'),
    ('Katrap', (73.22728, 19.16853), 'OpenStreetMap node 341081253 (Katrap village)'),
    ('Shirgaon', None, ''),
    ('Kharvai', (73.2458, 19.14829), 'OpenStreetMap node 341081525 (Kharvai village)'),
]


def main():
    pts = []
    for name, at, what in STATIONS:
        if isinstance(at, tuple) and isinstance(at[0], str):
            at = station_of(*at)
        pts.append({'name': name, 'at': at, 'what': what})
    # Stations no map source names: spaced evenly on the straight line between their placed neighbours.
    i = 0
    while i < len(pts):
        if pts[i]['at'] is not None:
            i += 1
            continue
        j = i
        while pts[j]['at'] is None:
            j += 1
        a, b = pts[i - 1], pts[j]
        for k in range(i, j):
            t = (k - i + 1) / (j - i + 1)
            pts[k]['at'] = (a['at'][0] + (b['at'][0] - a['at'][0]) * t, a['at'][1] + (b['at'][1] - a['at'][1]) * t)
            pts[k]['what'] = f"No map source; an estimate, spaced evenly between {a['name']} and {b['name']}"
        i = j
    out = [{'name': p['name'], 'lat': round(p['at'][1], 6), 'lng': round(p['at'][0], 6), 'part': 'main', 'stage': 'proposed',
            'position': f"indicative: {p['what']}"} for p in pts]
    kx = 111_319.49 * math.cos(math.radians(19.15))
    ky = 111_132.954
    km = sum(math.hypot((b['lng'] - a['lng']) * kx, (b['lat'] - a['lat']) * ky) for a, b in zip(out, out[1:])) / 1000
    gj = {
        'type': 'FeatureCollection',
        'properties': {'note': "Line 14, indicative: straight lines between station places, from @haldilal's post. "
                               'No agency has published a route. Built by scripts/build-line14.py.', 'last_verified': CHECKED},
        'features': [{'type': 'Feature',
                      'properties': {'part': 'main', 'name': 'Kanjurmarg to Badlapur', 'status': 'unverified',
                                     'indicative': True, 'source_url': POST, 'length_m': round(km * 1000)},
                      'geometry': {'type': 'LineString', 'coordinates': [[p['lng'], p['lat']] for p in out]}}],
    }
    with open(OUT_LINE, 'w', encoding='utf-8', newline='\n') as fh:
        json.dump(gj, fh, indent=1)
        fh.write('\n')
    data = json.load(open(OUT_STATIONS, encoding='utf-8'))
    data['lines']['line-14'] = {'sources': {'list': POST, 'list_by': '@haldilal on X', 'list_status': 'unverified',
                                            'positions_status': 'unverified',
                                            'also': {'text': MASTER_NOTE, 'label': 'See the MMRDA map', 'url': MASTER}},
                                'last_verified': CHECKED, 'stations': out}
    with open(OUT_STATIONS, 'w', encoding='utf-8', newline='\n') as fh:
        json.dump(data, fh, ensure_ascii=False, indent=2)
        fh.write('\n')
    print(f'{len(out)} stations, {km:.1f} km in straight lines (reported: 38 to 43.69 km)')


if __name__ == '__main__':
    main()
