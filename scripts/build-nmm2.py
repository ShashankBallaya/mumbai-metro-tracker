# Builds Navi Mumbai Metro Line 2's indicative route for the hub map and the route maps:
#   src/data/nmm-2-alignment.geojson
#
# Source: MMRDA's "Mumbai Metro Master Plan" map (MAP below; the map has no date, its upload folder is May 2023). It
# draws three lines end to end: NMML-3 Pendhar to MIDC, NMML-2 MIDC to Khandeshwar, NMML-4 Khandeshwar to NMIA. CIDCO
# has since merged them into one line, as reported (network.json, nmm-2), so they are one route here.
# The map names four places on the route (Pendhar, MIDC, Khandeshwar, NMIA) and gives no station list, so this line
# gets a route and no stations.
# Method: the centre of the drawn line, read by eye in pixels from the full image (8271 x 11698), then placed on the
# ground by a least-squares similarity fit to four railway and metro stations the map also shows (CONTROL). The route
# starts at Line 1's Pendhar station, which the map marks as "Taloja" about 400 m west of its own "Pendhar" ring.
# The map ends Line 8 and this route at one NMIA ring, so the route ends at Line 8's NMIA Terminal 2 station here; run
# to the traced pixel, it would lie on top of Line 8 for its last stretch.
# Indicative: CIDCO's own alignment is not published.
# Run from the repo root: python scripts/build-nmm2.py   (no downloads)
import json
import math

CHECKED = '2026-12-22'
MAP = 'https://mmrda.maharashtra.gov.in/sites/default/files/2023-05/Map2.jpg'
OUT = 'src/data/nmm-2-alignment.geojson'
# Pixels are counted from this corner of the full image.
ORIGIN = (4350, 7250)
# (what, pixel, (lng, lat)): OpenStreetMap positions.
CONTROL = [
    ('CBD Belapur', (110, 1015), (73.040237, 19.020664)),
    ('Pendhar, Line 1 (marked Taloja)', (842, 212), (73.097859, 19.072228)),
    ('Khandeshwar railway station', (875, 1210), (73.095283, 19.007350)),
    ('Panvel railway station', (1264, 1480), (73.121222, 18.989166)),
]
ROUTE = [(940, 250), (1000, 298), (1097, 235), (1140, 245), (1205, 285), (1230, 318), (1268, 388), (1170, 446), (1125, 475),
         (1120, 595), (1092, 655), (1002, 678), (1002, 822), (915, 824), (915, 945), (931, 975), (931, 1038), (880, 1108),
         (882, 1150), (875, 1210), (842, 1340), (780, 1410),]
KX = 111_319.49 * math.cos(math.radians(19.03))
KY = 111_132.954


def main():
    # Similarity fit as complex numbers: ground = a * pixel + b (pixel y points down, so it is flipped).
    px = [complex(x, -y) for _, (x, y), _ in CONTROL]
    gr = [complex(lng * KX, lat * KY) for _, _, (lng, lat) in CONTROL]
    pm, gm = sum(px) / len(px), sum(gr) / len(gr)
    a = sum((g - gm) * (p - pm).conjugate() for p, g in zip(px, gr)) / sum(abs(p - pm) ** 2 for p in px)
    ground = lambda p: a * (p - pm) + gm
    for (name, _, _), p, g in zip(CONTROL, px, gr):
        print(f'  {name}: {abs(ground(p) - g):.0f} m off')
    pts = [ground(complex(x, -y)) for x, y in ROUTE]
    pts.insert(0, gr[1])
    line8 = json.load(open('src/data/planned-stations.json', encoding='utf-8'))['lines']['line-8']['stations']
    nmia = next(s for s in line8 if s['name'] == 'NMIA Terminal 2')
    pts.append(complex(nmia['lng'] * KX, nmia['lat'] * KY))
    print(f'  NMIA ring to Line 8 end: {abs(ground(complex(365, -1465)) - pts[-1]):.0f} m')
    km = sum(abs(q - p) for p, q in zip(pts, pts[1:])) / 1000
    coords = [[round(p.real / KX, 6), round(p.imag / KY, 6)] for p in pts]
    gj = {
        'type': 'FeatureCollection',
        'properties': {'note': "Navi Mumbai Metro Line 2, indicative: traced from MMRDA's Mumbai Metro Master Plan map. "
                               'Built by scripts/build-nmm2.py.', 'last_verified': CHECKED},
        'features': [{'type': 'Feature',
                      'properties': {'part': 'main', 'name': 'Pendhar to NMIA', 'status': 'unverified', 'indicative': True,
                                     'source_url': MAP, 'length_m': round(km * 1000)},
                      'geometry': {'type': 'LineString', 'coordinates': coords}}],
    }
    with open(OUT, 'w', encoding='utf-8', newline='\n') as fh:
        json.dump(gj, fh, indent=1)
        fh.write('\n')
    print(f'{km:.1f} km, scale {abs(a):.2f} m per pixel (reported length: 16 km)')


if __name__ == '__main__':
    main()
