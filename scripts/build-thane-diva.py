# Builds the Thane-Diva metro's indicative route and stations for the hub map and the route maps:
#   src/data/thane-diva-alignment.geojson   (the route)
#   src/data/planned-stations.json          (the "thane-diva" entry: its stations, in order)
#
# No agency has published a route. Source for the six possible stations: Free Press Journal, 15 Dec 2026, after a Times
# of India report by Manoj Badgeri (print clipping sent by the owner on 24 Dec 2026). The clipping's sketch map gives the
# order: Thane, Mumbra, Diva at the bullet train line, then Sonarpada on Line 12.
# Length: the reports say 9.6 km. Thane Junction to Sonarpada is 12.2 km in a straight line, so that figure can only be
# Thane to the bullet train station (9.2 km here, station to station; Maha Metro's tentative map says 9.75 km).
# Each station is put at the place its name points to. The route is straight lines between them: indicative only.
# Run from the repo root: python scripts/build-thane-diva.py   (no downloads)
import json
import math

CHECKED = '2026-12-24'
REPORT = ('https://www.freepressjournal.in/mumbai/thane-diva-metro-line-proposed-96-km-corridor-to-connect-'
          'bullet-train-station-remote-suburbs-feasibility-report-likely-by-2027')
STUDY = 'https://x.com/bodkeitis/status/2122342723760095740'
OUT_LINE = 'src/data/thane-diva-alignment.geojson'
OUT_STATIONS = 'src/data/planned-stations.json'

# (name, (lng, lat) or (line, station id), what the point is)
STATIONS = [
    ('Thane', ('thane-ring', 'thane-junction'), "the Thane Integral Ring Metro's Thane Junction point (project route map)"),
    ('Kalwa', (72.996333, 19.195224), 'OpenStreetMap node 619119023 (Kalva railway station)'),
    ('Mumbra', (73.023075, 19.189943), 'OpenStreetMap node 1369351423 (Mumbra railway station)'),
    ('Diva', (73.041417, 19.188756), 'OpenStreetMap node 630743879 (Diva Junction railway station)'),
    ('Mhatardi', (73.060103, 19.195519), 'OpenStreetMap node 7116591940 (Thane bullet train station, being built at Mhatardi)'),
    ('Sonarpada', ('line-12', 'sonarpada'), "Line 12's Sonarpada station point (MMRDA)"),
]


def station_of(line, sid):
    for s in json.load(open(f'src/data/lines/{line}/stations.json', encoding='utf-8'))['stations']:
        if s['id'] == sid:
            return (s['location']['lng'], s['location']['lat'])
    raise KeyError(sid)


def main():
    out = []
    for name, at, what in STATIONS:
        lng, lat = station_of(*at) if isinstance(at[0], str) else at
        out.append({'name': name, 'lat': round(lat, 6), 'lng': round(lng, 6), 'part': 'main', 'stage': 'proposed',
                    'position': f'indicative: {what}'})
    kx = 111_319.49 * math.cos(math.radians(19.19))
    ky = 111_132.954
    legs = [math.hypot((b['lng'] - a['lng']) * kx, (b['lat'] - a['lat']) * ky) / 1000 for a, b in zip(out, out[1:])]
    gj = {
        'type': 'FeatureCollection',
        'properties': {'note': 'Thane-Diva metro, indicative: straight lines between reported station places. '
                               'No agency has published a route. Built by scripts/build-thane-diva.py.', 'last_verified': CHECKED},
        'features': [{'type': 'Feature',
                      'properties': {'part': 'main', 'name': 'Thane to Sonarpada', 'status': 'unverified', 'indicative': True,
                                     'source_url': REPORT, 'length_m': round(sum(legs) * 1000)},
                      'geometry': {'type': 'LineString', 'coordinates': [[p['lng'], p['lat']] for p in out]}}],
    }
    with open(OUT_LINE, 'w', encoding='utf-8', newline='\n') as fh:
        json.dump(gj, fh, indent=1)
        fh.write('\n')
    data = json.load(open(OUT_STATIONS, encoding='utf-8'))
    data['lines']['thane-diva'] = {
        'sources': {'list': REPORT, 'list_label': 'Free Press Journal',
                    'list_status': 'reported', 'positions_status': 'unverified',
                    'also': {'text': 'gives 9.75 km and 7 stations from Thane Junction to the bullet train station. '
                                     'The stretch from there to Sonarpada is extra.',
                             'label': "Maha Metro's tentative map, posted on X,", 'url': STUDY}},
        'last_verified': CHECKED, 'stations': out}
    with open(OUT_STATIONS, 'w', encoding='utf-8', newline='\n') as fh:
        json.dump(data, fh, ensure_ascii=False, indent=2)
        fh.write('\n')
    print(f'{len(out)} stations; {sum(legs[:4]):.1f} km to Mhatardi (reported: 9.6 km), {sum(legs):.1f} km to Sonarpada')


if __name__ == '__main__':
    main()
