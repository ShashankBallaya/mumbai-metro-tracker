# Builds story.html: Instagram stories (1080 x 1920) for the Line 13 reels. Night edition: navy paper, cream ink,
# the line in orange. The route and stations come from the site's data (indicative positions, read from MMRDA's
# route map; see scripts/build-line13.py). Every figure printed here is in src/data/network.json.
# Run from the repo root: python share/insta/line-13-stories/build.py, then node share/insta/line-13-stories/render.mjs
import json
import math

DIR = 'share/insta/line-13-stories/'
ROUTE = json.load(open('src/data/line-13-alignment.geojson'))['features'][0]['geometry']['coordinates']
STATIONS = json.load(open('src/data/planned-stations.json'))['lines']['line-13']['stations']
RAIL = {'Naigaon', 'Nallasopara East', 'Nallasopara West', 'Virar'}  # MMRDA: suburban rail interchanges
KX = math.cos(math.radians(19.38))


def project(box):
    """Fit the route into box (x0, y0, x1, y1), north up, true shape."""
    xs = [p[0] * KX for p in ROUTE]
    ys = [p[1] for p in ROUTE]
    s = min((box[2] - box[0]) / (max(xs) - min(xs)), (box[3] - box[1]) / (max(ys) - min(ys)))
    w = (max(xs) - min(xs)) * s
    ox = box[0] + ((box[2] - box[0]) - w) / 2

    def f(lng, lat):
        return round(ox + (lng * KX - min(xs)) * s, 1), round(box[3] - (lat - min(ys)) * s, 1)
    return f


def route_svg(box, width, dash, rings, labels=()):
    f = project(box)
    d = 'M' + ' L'.join('%s %s' % f(*p) for p in ROUTE)
    out = [f'<path d="{d}" class="cas" stroke-width="{width + 10}"/>',
           f'<path d="{d}" class="rt" stroke-width="{width}" stroke-dasharray="{dash}"/>']
    for s in STATIONS:
        x, y = f(s['lng'], s['lat'])
        out.append(f'<circle cx="{x}" cy="{y}" r="{rings}" class="st"/>')
    x, y = f(*ROUTE[0])
    out.append(f'<circle cx="{x}" cy="{y}" r="{rings}" class="st l9"/>')
    for name, side, dy in labels:
        if name == 'SCB':
            x, y = f(*ROUTE[0])
            text = 'Line 9 link'
        else:
            s = next(s for s in STATIONS if s['name'] == name)
            x, y = f(s['lng'], s['lat'])
            text = name
        gap = rings + 22
        anchor = 'end' if side == 'l' else 'start'
        tx = x - gap if side == 'l' else x + gap
        out.append(f'<text x="{tx}" y="{y + 15 + dy}" text-anchor="{anchor}">{text}</text>')
    return '\n'.join(out)


# Story 1: the hook. The route drawn tall down the right, ends named.
s1_route = route_svg((540, 760, 1010, 1490), 16, '16 14', 10,
                     [('Virar', 'r', 0), ('Vasai', 'r', 0), ('Naigaon', 'l', 0), ('SCB', 'r', 0)])

# Story 2: every station, north at the top, as a strip.
rows = []
for i, s in enumerate(reversed(STATIONS)):
    n = 16 - i
    tags = []
    if s['underground']:
        tags.append('<span class="tag">Underground</span>')
    if s['name'] in RAIL:
        tags.append('<span class="tag rail"><i></i>Local train</span>')
    end = ' end' if n in (1, 16) else ''
    rows.append(f'<li class="{end.strip()}"><i class="dot"></i><span class="nm">{s["name"]}</span>{"".join(tags)}</li>')
rows.append('<li class="l9"><i class="dot"></i><span class="nm">Line 9 link, Subhash Chandra Bose Stadium</span><span class="tag">Proposed</span></li>')
s2_rows = '\n'.join(rows)

# Story 3: where to change. MMRDA names three suburban rail interchanges and a proposed Line 9 connection.
CHANGES = [('Virar', 'Western line local'), ('Nallasopara', 'Western line local'),
           ('Naigaon', 'Western line local'), ('SCB Stadium', 'Line 9 to Dahisar, proposed connection')]
s3_rows = '\n'.join(
    f'<li class="{"prop" if "proposed" in what else ""}"><i class="ix"></i><div><strong>{name}</strong><span>{what}</span></div></li>'
    for name, what in CHANGES)

# Story 4: the Vasai Creek bridge, as an elevation. A diagram, not to scale: deck, piers, water.
def bridge_svg():
    x0, x1, deck = 84, 996, 1030
    out = []
    # water: ruled lines, the halftone's cousin for a drawn diagram
    for i, y in enumerate(range(deck + 140, deck + 340, 18)):
        out.append(f'<line x1="{x0 + 150}" x2="{x1 - 150}" y1="{y}" y2="{y}" class="wave" style="opacity:{0.9 - i * 0.05:.2f}"/>')
    # banks
    out.append(f'<path d="M{x0} {deck + 120} L{x0 + 150} {deck + 120} L{x0 + 190} {deck + 350} L{x0} {deck + 350} Z" class="bank"/>')
    out.append(f'<path d="M{x1} {deck + 120} L{x1 - 150} {deck + 120} L{x1 - 190} {deck + 350} L{x1} {deck + 350} Z" class="bank"/>')
    # piers
    for x in range(x0 + 120, x1 - 100, 96):
        out.append(f'<rect x="{x}" y="{deck + 28}" width="22" height="322" class="pier"/>')
    # road deck, then the metro on top of it
    out.append(f'<rect x="{x0}" y="{deck + 10}" width="{x1 - x0}" height="22" class="road"/>')
    out.append(f'<line x1="{x0}" x2="{x1}" y1="{deck - 14}" y2="{deck - 14}" class="metro"/>')
    # dimension line
    dy = deck - 120
    out.append(f'<line x1="{x0 + 150}" x2="{x1 - 150}" y1="{dy}" y2="{dy}" class="dim"/>')
    for x in (x0 + 150, x1 - 150):
        out.append(f'<line x1="{x}" x2="{x}" y1="{dy - 26}" y2="{dy + 26}" class="dim"/>')
    out.append(f'<text x="540" y="{dy - 30}" text-anchor="middle" class="dimt">4.92 km</text>')
    out.append(f'<text x="{x0}" y="{deck + 400}" class="side">Mira-Bhayandar side</text>')
    out.append(f'<text x="{x1}" y="{deck + 400}" text-anchor="end" class="side">Naigaon side</text>')
    out.append(f'<text x="540" y="{deck + 250}" text-anchor="middle" class="creek">Vasai Creek</text>')
    return '\n'.join(out)
s4_bridge = bridge_svg()

HTML = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Stories: Line 13 reels</title>
<style>
@font-face{{font-family:'Anek Latin Variable';src:url('../../../node_modules/@fontsource-variable/anek-latin/files/anek-latin-latin-standard-normal.woff2') format('woff2');font-weight:100 800;font-stretch:75% 125%}}
@font-face{{font-family:Mukta;font-weight:400;src:url('../../../node_modules/@fontsource/mukta/files/mukta-latin-400-normal.woff2')}}
@font-face{{font-family:Mukta;font-weight:600;src:url('../../../node_modules/@fontsource/mukta/files/mukta-latin-600-normal.woff2')}}
@font-face{{font-family:Mukta;font-weight:700;src:url('../../../node_modules/@fontsource/mukta/files/mukta-latin-700-normal.woff2')}}
:root{{--paper:#0c1422;--paper2:#121d31;--ink:#ece5d8;--ink2:#bfb7a9;--ink3:#978f82;--rule:#2d3a55;--paper3:#1a2740;--sig:#f26b1d;--sigl:#f5813c}}
*{{box-sizing:border-box;margin:0;padding:0}}
body{{background:#333}}
.s{{width:1080px;height:1920px;position:relative;overflow:hidden;background:var(--paper);color:var(--ink);font:400 44px/1.35 Mukta;margin-bottom:40px;text-wrap:pretty}}
/* the bar module, scaled: the line's mark at the head of every story */
.mast{{position:absolute;left:84px;right:84px;top:250px;display:flex;align-items:center;gap:26px;padding-bottom:26px;border-bottom:4px solid var(--ink);font:600 36px/1 Mukta;color:var(--ink2)}}
.mark{{width:92px;height:92px;border-radius:50%;border:7px dashed var(--sig);display:grid;place-items:center;font:800 54px/1 'Anek Latin Variable';font-stretch:75%;color:var(--ink);padding-top:4px}}
.mast strong{{display:block;color:var(--ink);font:800 50px/1 'Anek Latin Variable';font-stretch:75%;text-transform:uppercase;letter-spacing:.01em;margin-bottom:6px}}
h1{{margin-left:-5px;font:800 150px/.86 'Anek Latin Variable';font-stretch:75%;text-transform:uppercase;letter-spacing:-.005em;text-wrap:balance}}
.o{{color:var(--sigl)}}
b{{font-weight:700}}
.foot{{position:absolute;left:84px;right:84px;bottom:250px;display:flex;justify-content:space-between;align-items:baseline;border-top:4px solid var(--ink);padding-top:26px;font:400 32px/1.2 Mukta;color:var(--ink3)}}
.foot strong{{font:800 44px/1 'Anek Latin Variable';font-stretch:75%;color:var(--ink);letter-spacing:.01em}}
svg{{position:absolute;inset:0;overflow:visible}}
.cas{{fill:none;stroke:var(--paper);stroke-linejoin:round;stroke-linecap:round}}
.rt{{fill:none;stroke:var(--sig);stroke-linejoin:round}}
.st{{fill:var(--ink);stroke:var(--paper);stroke-width:5}}
.st.l9{{fill:var(--paper);stroke:var(--ink);stroke-width:6}}
svg text{{font:600 40px Mukta;fill:var(--ink);paint-order:stroke;stroke:var(--paper);stroke-width:10px;stroke-linejoin:round}}

/* story 1 */
.s1 h1{{position:absolute;left:84px;top:420px;width:900px;font-size:138px}}
.s1 .facts{{position:absolute;left:84px;top:880px;width:440px;list-style:none}}
.s1 .facts li{{border-top:2px solid var(--rule);padding:18px 0 20px;font-size:32px;color:var(--ink2);line-height:1.25}}
.s1 .facts strong{{font-variant-numeric:lining-nums tabular-nums;display:block;font:800 84px/.9 'Anek Latin Variable';font-stretch:75%;color:var(--ink);margin-bottom:6px}}
.s1 .facts strong small{{font-size:52px;margin-left:8px}}
.s1 .reel{{position:absolute;left:84px;top:1452px;background:var(--sig);color:var(--paper);font:800 54px/1 'Anek Latin Variable';font-stretch:75%;text-transform:uppercase;letter-spacing:.01em;padding:22px 28px 16px}}

/* story 2 */
.s2 h1{{position:absolute;left:84px;top:410px;font-size:116px}}
.s2 ol{{position:absolute;left:84px;right:84px;top:650px;list-style:none}}
/* one dash between each pair of stations: the period is the row height */
.s2 ol::before{{content:'';position:absolute;left:45px;top:26px;bottom:26px;width:16px;background:repeating-linear-gradient(transparent 0 16px,var(--sig) 16px 36px,transparent 36px 52px)}}
.s2 li{{position:relative;display:flex;align-items:center;gap:20px;height:52px;font:600 37px/1 Mukta}}
.s2 li{{padding-left:120px}}
.s2 .dot{{position:absolute;left:41px;width:24px;height:24px;border-radius:50%;background:var(--ink);box-shadow:0 0 0 6px var(--paper)}}
.s2 li .nm{{flex:none}}
.s2 li.end .nm{{font:800 48px/1 'Anek Latin Variable';font-stretch:75%;text-transform:uppercase;letter-spacing:.01em;padding-top:4px}}
.tag{{display:inline-flex;align-items:center;gap:12px;font:600 25px/1 Mukta;color:var(--ink2);border:2px solid #3b4a69;padding:6px 12px 4px}}
.tag.rail i{{display:block;width:22px;height:14px;background:linear-gradient(var(--ink) 0 50%,var(--sig) 50%)}}
/* hollow: the proposed Line 9 link */
.s2 li.l9 .dot{{background:var(--paper);border:6px solid var(--ink)}}
.s2 li.l9 .nm{{color:var(--ink2)}}
.s2 .note{{position:absolute;left:84px;right:84px;bottom:236px;font-size:34px;color:var(--ink2);line-height:1.3}}

/* story 3: where to change */
.ch h1{{position:absolute;left:84px;top:410px;font-size:132px}}
.ch ol{{position:absolute;left:84px;right:84px;top:690px;list-style:none}}
.ch li{{display:flex;gap:34px;align-items:flex-start;border-top:2px solid var(--rule);padding:24px 0 26px}}
.ch li strong{{display:block;font:800 76px/.9 'Anek Latin Variable';font-stretch:75%;text-transform:uppercase;letter-spacing:.01em;margin-bottom:8px}}
.ch li span{{font-size:34px;color:var(--ink2);line-height:1.25}}
/* the interchange mark: two stacked bars, ink above, orange below */
.ix{{flex:none;width:64px;height:40px;margin-top:20px;background:linear-gradient(var(--ink) 0 50%,var(--sig) 50%)}}
.ch li.prop .ix{{background:none;border:5px solid var(--ink3)}}
.ch li.prop strong{{color:var(--ink2)}}
.ch .depot{{position:absolute;left:84px;right:84px;top:1450px;font-size:34px;color:var(--ink2)}}

/* story 4: the creek bridge */
.cr h1{{position:absolute;left:84px;top:410px;font-size:132px}}
.cr .lede{{position:absolute;left:84px;right:150px;top:690px;font-size:42px;color:var(--ink2)}}
.cr .lede b{{color:var(--ink)}}
.wave{{stroke:#2d3a55;stroke-width:4}}
.bank{{fill:var(--paper3)}}
.pier{{fill:#6f7d99}}
.road{{fill:var(--ink)}}
.metro{{stroke:var(--sig);stroke-width:18;stroke-dasharray:16 14}}
.dim{{stroke:var(--ink2);stroke-width:3}}
svg text.dimt{{font:800 120px 'Anek Latin Variable';font-stretch:75%;fill:var(--ink);stroke-width:14px}}
svg text.side{{font:600 32px Mukta;fill:var(--ink2)}}
svg text.creek{{font:600 34px Mukta;fill:var(--ink3);letter-spacing:.04em;stroke-width:16px}}
.cr .key{{position:absolute;left:84px;right:84px;top:1500px;display:flex;gap:44px;font-size:32px;color:var(--ink2)}}
.cr .key span{{display:flex;align-items:center;gap:16px}}
.cr .key i{{display:block;width:60px;height:14px}}

/* story 5: dates and money, on the timeline rail */
.tl h1{{position:absolute;left:84px;top:410px;font-size:132px}}
.tl ol{{position:absolute;left:84px;right:84px;top:730px;list-style:none}}
.tl li:not(:last-child)::before{{content:'';position:absolute;left:14px;top:28px;bottom:-28px;width:12px;background:var(--sig)}}
.tl li.rep::before{{background:repeating-linear-gradient(var(--sig) 0 16px,transparent 16px 30px)}}
.tl li{{position:relative;padding:0 0 56px 84px}}
.tl li::after{{z-index:1;content:'';position:absolute;left:0;top:8px;width:40px;height:40px;border-radius:50%;background:var(--ink);box-shadow:0 0 0 8px var(--paper)}}
.tl li.next::after{{background:var(--paper);border:6px solid var(--ink)}}
.tl time{{display:block;font:700 34px/1 Mukta;color:var(--ink2);margin-bottom:12px}}
.tl ol strong{{display:block;font:800 78px/.92 'Anek Latin Variable';font-stretch:75%;text-transform:uppercase;letter-spacing:.01em;margin-bottom:12px}}
.tl ol strong.o{{color:var(--sigl)}}
.tl p{{font-size:36px;color:var(--ink2);line-height:1.28}}
.grade{{display:inline-block;font:600 26px/1 Mukta;color:var(--ink2);border:2px solid #3b4a69;padding:6px 12px 4px;margin-left:10px;vertical-align:3px}}
.grade.rep{{border-style:dashed}}

/* story 6: backdrop for sharing a reel to the story. The reel card sits in the clear middle. */
.s3 h1{{position:absolute;left:84px;top:410px;font-size:132px}}
.s3 .frame{{position:absolute;left:190px;right:190px;top:740px;height:880px;border:4px dashed var(--rule)}}
.s3 .frame span{{position:absolute;left:0;right:0;top:50%;transform:translateY(-50%);text-align:center;font:600 34px/1.3 Mukta;color:var(--ink3)}}
.s3 .tap{{position:absolute;left:84px;right:84px;top:1488px;font:700 40px/1.2 Mukta;text-align:center}}
.s3 .side::before,.s3 .side::after{{content:'';position:absolute;left:-7px;width:30px;height:30px;border-radius:50%;background:var(--ink);box-shadow:0 0 0 7px var(--paper)}}
.s3 .side::before{{top:-15px}}.s3 .side::after{{bottom:-15px}}
.s3 .side{{position:absolute;top:670px;height:780px;width:16px;background:repeating-linear-gradient(var(--sig) 0 18px,transparent 18px 38px)}}
</style>
</head>
<body>

<div class="s s1">
<svg viewBox="0 0 1080 1920" width="1080" height="1920">{s1_route}</svg>
<div class="mast"><div class="mark">13</div><div><strong>Metro Line 13</strong>Mira-Bhayandar to Virar · Approved</div></div>
<h1>Virar se<br>Mira Road,<br><span class="o">metro se?</span></h1>
<ul class="facts">
<li><strong>25<small>km</small></strong>long, 3.25 km of it underground</li>
<li><strong>16</strong>stations, Naigaon to Dongarpada</li>
<li><strong>3</strong>local train stations to change at</li>
</ul>
<div class="reel">Naye reels out now</div>
<div class="foot"><strong>mumbaimetrotracker.com</strong><span>Route indicative</span></div>
</div>

<div class="s s2">
<div class="mast"><div class="mark">13</div><div><strong>Metro Line 13</strong>All 16 stations, north to south</div></div>
<h1>Aapka station<br><span class="o">hai kya?</span></h1>
<ol>
{s2_rows}
</ol>
<div class="foot"><strong>mumbaimetrotracker.com</strong><span>Source: MMRDA, 31 Aug 2026</span></div>
</div>

<div class="s ch">
<div class="mast"><div class="mark">13</div><div><strong>Metro Line 13</strong>Where to change trains</div></div>
<h1>Kahan<br><span class="o">badloge?</span></h1>
<ol>
{s3_rows}
</ol>
<p class="depot">Trains will be kept at a depot proposed at <b>Chikhal Dongri</b>.</p>

<div class="foot"><strong>mumbaimetrotracker.com</strong><span>Source: MMRDA, 31 Aug 2026</span></div>
</div>

<div class="s cr">
<svg viewBox="0 0 1080 1920" width="1080" height="1920">{s4_bridge}</svg>
<div class="mast"><div class="mark">13</div><div><strong>Metro Line 13</strong>Mira-Bhayandar to Naigaon</div></div>
<h1>Creek ke<br><span class="o">upar se.</span></h1>
<p class="lede">A <b>road and metro bridge</b> across Vasai Creek, so Line 13 starts on the Mira-Bhayandar side.</p>
<div class="key"><span><i style="background:repeating-linear-gradient(90deg,var(--sig) 0 16px,transparent 16px 30px)"></i>Metro</span><span><i style="background:var(--ink)"></i>Road</span></div>
<div class="foot"><strong>mumbaimetrotracker.com</strong><span>Diagram, not to scale</span></div>
</div>

<div class="s tl">
<div class="mast"><div class="mark">13</div><div><strong>Metro Line 13</strong>Approved, not yet being built</div></div>
<h1>Kab tak<br><span class="o">banegi?</span></h1>
<ol>
<li><time>31 Aug 2026</time><strong>Approved</strong><p>By the state's Cabinet Infrastructure Committee, for <b>Rs&nbsp;17,725&nbsp;crore</b>.<span class="grade">MMRDA</span></p></li>
<li class="rep"><time>9 Dec 2026</time><strong>Rs&nbsp;200 crore</strong><p>set aside in MMRDA's 2027-28 budget.<span class="grade rep">Reported, FPJ</span></p></li>
<li class="next"><time>Target</time><strong class="o">Five years</strong><p>from approval.<span class="grade rep">Reported</span></p></li>
</ol>
<div class="foot"><strong>mumbaimetrotracker.com</strong><span>Dashed: reported, not confirmed</span></div>
</div>

<div class="s s3">
<div class="mast"><div class="mark">13</div><div><strong>Metro Line 13</strong>Mira-Bhayandar to Virar</div></div>
<h1>Poora route,<br><span class="o">reel mein.</span></h1>
<i class="side" style="left:132px"></i><i class="side" style="right:132px"></i>
<p class="tap">Tap the reel to watch</p>
<div class="foot"><strong>mumbaimetrotracker.com</strong><span>@mumbaimetrotracker</span></div>
</div>

</body>
</html>
'''
open(DIR + 'story.html', 'w').write(HTML)
print('wrote', DIR + 'story.html')
