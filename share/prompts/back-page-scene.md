# Prompt: the back page metro scene

Rebuilt on 2026-11-10 from the shipped code (src/components/BackPageScene.astro, src/lib/back-page-art.ts,
src/scripts/back-page.ts) and DESIGN.md ("The back page"). It is not the original chat prompt, which
grew over several turns on 2026-11-01. Paste everything below the line.

---

You are working in the repository C:\dev\metro-paglu, an Astro static site (Mumbai Metro Tracker, an independent newspaper-style tracker of Mumbai's metro lines). Read DESIGN.md and src/styles/tokens.css first. The site looks like a printed newspaper: paper and ink colours, a day edition and a night edition (prefers-color-scheme plus a toggle), rules instead of cards, an orange signal bar.

Task: redesign the drawing at the foot of every page (the "back page", under the footer's three columns, inside src/components/Colophon.astro). The current one is src/components/BackPageScene.astro; study it, then make a better version. Keep the same idea and the same rules unless I say otherwise.

The picture
- An elevated metro line at dusk, drawn as an engraving in the page's own ink colours (fine hatching, line work, no gradients that look like clip art). It must work in both editions, using the ink and paper tokens of each.
- A hatched city skyline behind: towers and older blocks, lighter as they recede. Seeded randomness, so every build draws the same city.
- The viaduct: single piers with hammerhead caps, a U-girder deck, overhead catenary (masts, a messenger wire that sags between masts, droppers holding a level contact wire). Far piers can pass in front of the road.
- On the deck, a six-car train running right, hand-coloured in the livery of Mumbai's new metro trains: blue body (--rake-blue #213f9a), white window band (--rake-white #f4f1ea), yellow lining and cab sweep (--rake-yellow #f2c11d), grey roof (--rake-roof), dark glass (--rake-glass). The paint is the same in both editions; at night the windows light up. Rounded cab ends that lean out, doors, mullions, two pantographs, a headlight beam.
- The road below as long-exposure light trails, one band per line colour from bundleColours in src/lib/network.ts (the same colours as the line bundle on the home page). The bands fan out wide in front (bottom left) and narrow into the distance, passing behind the far piers. Each band has a solid core, fine strands and broken "spark" strands.
- Original illustration of a generic line: no real station, no logos, no maker's or authority's marks, no claim about who built the trains.
- Wide format, 5:2 (the current art is 1600 x 640), full bleed, at least 62rem wide; on narrow screens the reader sees its left part (preserveAspectRatio xMidYMax slice).

Motion (once, then calm)
- When the drawing is 35% in view for the first time: the trail cores draw in one after another (about 70 ms apart), the train glides in from the left and brakes to the centre over about 2.6 s with cubic-bezier(0.16, 1, 0.3, 1), then the headlight beam fades on.
- After that, the light trails and sparks stream in opposite directions, linear, only while the drawing is on screen (IntersectionObserver). The stream holds still while the reader scrolls (resume about 160 ms after the last scroll event).
- A reader who loads the page already at its foot sees the finished drawing, no replay.
- With prefers-reduced-motion, or without JavaScript, the drawing is complete and still. The hidden start state must exist only after the script sets data-motion="ready".

Performance (this matters on phones)
- Build the static parts (city, wires, near piers behind; far piers and deck in front) as SVG files per edition at build time, served from /back-page/ (see src/pages/back-page/[name].svg.ts), so the browser rasterises them once and only composites them.
- Keep only the moving parts inline: the trails as a thin strip (so streaming repaints only the road), the train as one element moved with a transform.
- Read the edition colours from tokens.css so the files never drift from the page.
- No new runtime libraries. No canvas or WebGL.

Quality bar
- It must look hand-engraved and editorial, like a newspaper illustration, never toy-like or cartoonish, never a stock vector.
- Check it in the browser in both editions, at 1440 px and 375 px wide, and with reduced motion. Take screenshots.
- Keep the dateline under the drawing, which labels it "an original illustration, not an official design".
- Write all prose in ASD-STE100 Simplified Technical English. No em dashes anywhere, in code or copy.
- Do not commit or push. Show me screenshots first.
