# Builds Line 10's indicative route and stations for the hub map and the route maps:
#   src/data/line-10-alignment.geojson   (the route)
#   src/data/planned-stations.json       (the "line-10" entry: its stations, in order)
#
# MMRDA has published no route file or station points for Line 10 (Gaimukh to Shivaji Chowk, Mira Road). Sources:
#   - the station names and order: an "Index Plan" map of the proposed corridor (LINE-10), sent by the owner on
#     10 Dec 2026. It numbers Line 4's stations up to 44 Gaimukh, then 45 Gaimukh Reti Bunder, 46 Varsova Char Phata,
#     47 Kashimira, and ends at Shivaji Chowk (Mira Road), by Line 9. Graded unverified until MMRDA publishes it.
#   - Free Press Journal (Aug 2026): 9.676 km and 5 stations, Gaimukh to Chhatrapati Shivaji Maharaj Chowk.
# Each station is put at the place its name points to (OpenStreetMap), Gaimukh at Line 4's station point. The route
# follows Ghodbunder Road between the stations (OSRM driving route on OpenStreetMap data, fetched once and stored
# here), as the index plan draws it: indicative only.
# Run from the repo root: python scripts/build-line10.py   (one download: the OSRM route)
import json
import math
import os
import urllib.request

CHECKED = '2026-12-10'
FPJ = 'https://www.freepressjournal.in/mumbai/maharashtra-approves-8535-crore-mumbai-metro-line-10-project-with-ghodbunder-road-widening'
OUT_LINE = 'src/data/line-10-alignment.geojson'
OUT_STATIONS = 'src/data/planned-stations.json'
LINE4 = 'src/data/lines/line-4/stations.json'

STATIONS = [
    ('Gaimukh', 'line-4', "Line 4's Gaimukh station point (MMRDA)"),
    ('Gaimukh Reti Bunder', (72.93629, 19.28511), 'OpenStreetMap node 10247438207 (Gaimukh bus stop, by the creek)'),
    ('Varsova Char Phata', (72.90444, 19.28488), 'OpenStreetMap node 10247438198 (Varsova / Fountain Hotel bus stop)'),
    ('Kashimira', (72.88984, 19.27794), 'No map source for the station; put on the highway between Shivaji Chowk and Varsova Char Phata, as the index plan draws it'),
    ('Shivaji Chowk', (72.88259, 19.27276), 'OpenStreetMap node 9775192485 (Chhatrapati Shivaji Maharaj statue, Kashimira junction)'),
]


def main():
    gaimukh = next(s for s in json.load(open(LINE4, encoding='utf-8'))['stations'] if s['name'] == 'Gaimukh')['location']
    pts = []
    for name, at, what in STATIONS:
        if at == 'line-4':
            at = (gaimukh['lng'], gaimukh['lat'])
        pts.append({'name': name, 'lat': round(at[1], 6), 'lng': round(at[0], 6), 'part': 'main', 'stage': 'planned',
                    'position': f'indicative: {what}'})
    way = ';'.join(f"{p['lng']},{p['lat']}" for p in pts)
    req = urllib.request.Request(f'https://router.project-osrm.org/route/v1/driving/{way}?overview=full&geometries=geojson',
                                 headers={'User-Agent': 'mumbai-metro-tracker build script'})
    route = json.load(urllib.request.urlopen(req, timeout=60))['routes'][0]
    coords = [[round(x, 6), round(y, 6)] for x, y in route['geometry']['coordinates']]
    gj = {
        'type': 'FeatureCollection',
        'properties': {'note': "Line 10, indicative: Ghodbunder Road between the station places (OSRM on OpenStreetMap). "
                               'No agency has published a route. Built by scripts/build-line10.py.', 'last_verified': CHECKED},
        'features': [{'type': 'Feature',
                      'properties': {'part': 'main', 'name': 'Gaimukh to Shivaji Chowk', 'status': 'unverified',
                                     'indicative': True, 'source_url': FPJ, 'length_m': round(route['distance'])},
                      'geometry': {'type': 'LineString', 'coordinates': coords}}],
    }
    with open(OUT_LINE, 'w', encoding='utf-8', newline='\n') as fh:
        json.dump(gj, fh, indent=1)
        fh.write('\n')
    data = json.load(open(OUT_STATIONS, encoding='utf-8'))
    data['lines']['line-10'] = {'sources': {'list': 'Index Plan map of the proposed Line 10 corridor (sent by the owner, 10 Dec 2026)',
                                            'list_status': 'unverified', 'facts': FPJ, 'facts_status': 'reported',
                                            'positions_status': 'unverified'},
                                'last_verified': CHECKED, 'stations': pts}
    with open(OUT_STATIONS, 'w', encoding='utf-8', newline='\n') as fh:
        json.dump(data, fh, ensure_ascii=False, indent=2)
        fh.write('\n')
    print(f"{len(pts)} stations, {route['distance'] / 1000:.1f} km by road (reported: 9.676 km)")


if __name__ == '__main__':
    main()
