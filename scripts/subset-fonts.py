# Small font cuts that keep large font files off the first load.
#   1. The masthead's Marathi mark: Anek Devanagari at weight 700, only the mark's glyphs
#      (710 KB -> about 2.6 KB).
#   2. Marathi text on the pages: every Marathi station name of every line (src/data/lines/*/stations.json) plus
#      the fixed phrases below and the Marathi in src/lib/press.ts. Run this again when a name_mr or a press story changes, at weight 700 like the mark (a variable cut would be about 450 KB).
#   3. The rupee sign: U+20B9 sits in the Latin Extended range, so one ₹ would otherwise
#      pull in each family's whole latin-ext file (Anek 81 KB, Mukta 15 KB per weight).
#      These cuts hold only ₹; tokens.css declares them after the full faces, so the
#      browser uses them for ₹ and fetches latin-ext only for other extended letters.
# Needs: pip install fonttools brotli
# Run from the repo root: python scripts/subset-fonts.py
import glob
import json
import re

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

# Every line's mark (lines.json mark_mr, shown by .masthead__mr and on the hub) plus the hub's own mark.
with open('src/data/lines.json', encoding='utf-8') as f:
    MARK = ' '.join(l['mark_mr'] for l in json.load(f)['lines']) + ' मुंबई मेट्रो'
RUPEE = '₹'
# Fixed Marathi phrases used in the pages (keep in step with the .astro files that print them).
PHRASES = 'मेट्रो स्थानक कल्याण-तळोजा मेट्रो १२ सर्व स्थानके'
# The press pages: "Thank you", each outlet's Marathi name and any Marathi headline.
with open('src/lib/press.ts', encoding='utf-8') as f:
    PHRASES += ' धन्यवाद, ' + ' '.join(re.findall(r'[\u0900-\u097F\u200C\u200D]+', f.read()))
NAMES = ''
for path in sorted(glob.glob('src/data/lines/*/stations.json')):
    with open(path, encoding='utf-8') as f:
        data = json.load(f)
    for s in data['stations'] + data.get('spur_stations', []):
        NAMES += f" {s.get('name_mr') or ''} {(s.get('official_name') or {}).get('value_mr', '')}"
OUT = 'src/assets/fonts/'
ANEK_DEV = 'node_modules/@fontsource-variable/anek-devanagari/files/anek-devanagari-devanagari-standard-normal.woff2'
ANEK_EXT = 'node_modules/@fontsource-variable/anek-latin/files/anek-latin-latin-ext-standard-normal.woff2'
MUKTA_EXT = 'node_modules/@fontsource/mukta/files/mukta-latin-ext-{w}-normal.woff2'


def word_glyphs(font: TTFont, text: str) -> set[str]:
    """Every glyph the shaping rules can reach from each word's own letters, word by word.

    A closure over all the letters at once keeps every conjunct the letters could form (about
    50 KB). Keeping only the final shaped glyphs drops the intermediate forms the rules pass
    through, and conjuncts then break. Per-word closure keeps exactly what these words need.
    """
    import io

    buf = io.BytesIO()
    font.flavor = None
    font.save(buf)
    data = buf.getvalue()
    names: set[str] = set()
    for word in set(text.split()):
        f = TTFont(io.BytesIO(data))
        options = subset.Options()
        options.layout_features = ['*']
        options.notdef_outline = True
        sub = subset.Subsetter(options)
        sub.populate(text=word)
        sub.subset(f)
        names.update(f.getGlyphOrder())
    return names


def cut(font: TTFont, text: str, out: str, exact: bool = False) -> None:
    options = subset.Options()
    options.flavor = 'woff2'
    options.layout_features = ['*']  # keep conjunct and matra shaping
    options.name_IDs = ['*']
    subsetter = subset.Subsetter(options)
    if exact:
        # Keep each word's own closure; lookups that would add other conjuncts are dropped.
        options.layout_closure = False
        subsetter.populate(text=text, glyphs=word_glyphs(font, text))
    else:
        subsetter.populate(text=text)
    subsetter.subset(font)
    font.flavor = 'woff2'
    font.save(OUT + out)
    print(f'Wrote {OUT + out}')


cut(instancer.instantiateVariableFont(TTFont(ANEK_DEV), {'wght': 700, 'wdth': 100}), MARK, 'anek-devanagari-mark.woff2')
cut(instancer.instantiateVariableFont(TTFont(ANEK_DEV), {'wght': 700, 'wdth': 100}), MARK + ' ' + PHRASES + ' ' + NAMES, 'anek-devanagari-text.woff2', exact=True)
cut(TTFont(ANEK_EXT), RUPEE, 'anek-latin-rupee.woff2')  # stays variable: weight and width axes kept
for w in (400, 500, 700):
    cut(TTFont(MUKTA_EXT.format(w=w)), RUPEE, f'mukta-rupee-{w}.woff2')
