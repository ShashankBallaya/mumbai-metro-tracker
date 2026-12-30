# Sources

Research for Phase 1. Last reviewed: 2026-09-29.

Every data point in `src/data/*.json` has a `source_url`, a `last_verified` date and a `status`.

## Status values

| Status | Meaning | How the UI shows it |
|---|---|---|
| `verified` | Confirmed by a primary source: the MMRDA website or the MMRDA-published DPR. | Normal. |
| `reported` | From a reputable secondary source (news or trade press). Not confirmed by a primary source. | Small "reported" tag with the outlet name. |
| `unverified` | Single weak source, or not confirmed. | Clear warning style. |
| `conflicting` | Sources disagree. The value is the latest credible figure. `alternatives` lists the others. | Warning style plus the alternatives. |

## Primary sources

1. **MMRDA, Metro Line 12 project page.** Length, stations, depot, interchanges, cost, 2031 ridership, monthly progress (as of 31 Aug 2026).
   https://mmrda.maharashtra.gov.in/en/projects/transport/metro-line-12/overview
2. **Detailed Project Report, Mumbai Metro Line 12, Kalyan to Taloja.** Prepared by DMRC for MMRDA. Final, April 2019. Design basis, station chainages, alignment coordinates, cost, rolling stock assumptions.
   https://mmrda.maharashtra.gov.in/sites/default/files/2021-10/Metro%20Line%2012.pdf

Note: the MMRDA server has an incomplete TLS certificate chain. Some tools refuse to fetch it. Browsers load it normally.
3. **MMRDA, Metro Line 12 approved alignment (KMZ), final 20 Mar 2025.** Published on the Metro Influence Zone for NOC page. Centre line (22.166 km from the start point at Kalyan to the end point past Amandoot), the 1.229 km Nilje depot connection, and a point for each of the 19 stations. Used for the route line and every station position.
   https://mmrda.maharashtra.gov.in/en/division/metro-piu/metro-influence-zone-noc (file: https://mmrda.maharashtra.gov.in/sites/default/files/2025-03/metro_line_12_4.kmz)
4. **MMRDA, Invitation of Expression of Interest for a Rs 14,100 Cr loan for Metro Lines 10 and 12, March 2026.** Page 7: MMRDA approval (146th Authority Meeting, 21 Nov 2018), State approval (GR dated 6 Sep 2019), civil contract awarded March 2024, estimated cost Rs 11,516 Cr plus IDC, loan requirement Rs 7,800 Cr, about 45 minutes saved, interchanges at Kalyan and Amandoot. It also repeats the 2019 DPR length and station count (20.756 km plus 0.5 km, 17 stations).
   https://mmrda.maharashtra.gov.in/sites/default/files/2026-03/tender_document.pdf
   Superseded on 21 Dec 2026 by two new invitations: Rs 21,411 Cr for Lines 5A (Rs 3,250 Cr), 12 (Rs 9,071 Cr) and 12A (Rs 9,090 Cr), and Rs 19,550 Cr for Lines 10 (Rs 6,256 Cr) and 13 (Rs 13,294 Cr). The first gives Line 12 as 23.5 km, 19 stations, Rs 11,516 Cr including taxes and IDC.
   https://mmrda.maharashtra.gov.in/sites/default/files/2026-12/eoi_metro_line_5a_12_and_12a.pdf
   https://mmrda.maharashtra.gov.in/sites/default/files/2026-12/eoi_metro_line_10_and_13.pdf

## Secondary sources (reputable news and trade press)

| Outlet | Date | Used for | URL |
|---|---|---|---|
| The Metro Rail Guy | 15 Feb 2022 | GC bids invited | https://themetrorailguy.com/2022/02/15/mumbai-metro-line-10-line-12s-general-consultant-bids-invited/ |
| The Metro Rail Guy | 29 Jul 2022 | GC preferred bidder | https://themetrorailguy.com/2022/07/29/systra-db-wins-mumbai-metro-line-10-12s-general-consultancy/ |
| The Metro Rail Guy | 26 Dec 2022 | GC award, Rs 265.10 cr, 54 months | https://themetrorailguy.com/2022/12/26/systra-db-awarded-mumbai-metro-line-10-12s-general-consultancy/ |
| The Metro Rail Guy | 31 May 2023 | First civil tender CA-185, CA-186, bidders | https://themetrorailguy.com/2023/05/31/11-bidders-for-mumbai-metro-line-12-kalyan-talojas-civil-work/ |
| The Metro Rail Guy | 9 Jun 2023 | Design consultant award | https://themetrorailguy.com/2023/06/09/lkt-enia-jv-wins-mumbai-metro-line-12s-design-consultant-work/ |
| The Metro Rail Guy | 9 Feb 2024 (updated) | CA-240 bids, scope, 19 stations, LoA 27 Mar 2024 for Rs 1,971.77 cr | https://themetrorailguy.com/2024/02/09/gawar-wins-mumbai-metro-line-12s-construction-contract-ca-240/ |
| Metro Rail Today | 9 Feb 2024 | CA-240 lowest bid Rs 2,037.20 cr | https://metrorailtoday.com/news/gawar-constructions-wins-2037-crore-civil-contract-for-mumbai-metro-line-12 |
| Swarajya | Mar 2024 | Foundation stone, 3 Mar 2024 | https://swarajyamag.com/infrastructure/mumbai-metro-foundation-stone-laid-to-progress-with-22-km-line-12-enhancing-transit-between-kalyan-and-navi-mumbai |
| Biltrax Media | Mar 2024 | Foundation stone, 3 Mar 2024 | https://media.biltrax.com/maharashtra-cm-lays-foundation-of-metro-line-12-in-mmr/ |
| Free Press Journal | 25 Dec 2024 | Dec 2027 target, depot details, contract periods (MMRDA statement) | https://www.freepressjournal.in/mumbai/navi-mumbai-orange-metro-line-12-to-connect-kalyan-taloja-set-for-completion-by-december-2027 |
| Construction World | 19 Aug 2025 | Operations claims (unverified) | https://www.constructionworld.in/transport-infrastructure/metro-rail-and-railways-infrastructure/mumbai-metro-line-12-to-connect-kalyan--taloja---nm-airport/77782 |
| Free Press Journal | Dec 2025 | 100th U-girder, May 2028 target | https://www.freepressjournal.in/mumbai/mumbai-metro-update-kalyantaloja-line-key-link-to-navi-mumbai-airport-crosses-100th-u-girder-milestone-target-completion-may-2028 |
| Rail Analysis India | 15 Dec 2025 | 100th U-girder, long spans, station heights | https://railanalysis.in/metro/mmrdas-mumbai-metro-line-12-marks-major-milestone-with-100th-u-girder-launch-near-dombivli/ |
| Re-Mumbai | 17 Feb 2026 | 200th U-girder near Golavali | https://remumbai.in/2026/02/17/metro-line-12-achieves-key-construction-milestone-in-kalyan-dombivli-taloja-corridor/ |
| Newsband | 20 Feb 2026 | Line 12A approval (related project) | https://www.newsband.in/article_detail/kalyantaloja-metro-12a-corridor-gets-state-approval |
| Metro Rail News | 1 Jun 2026 | Systems and rolling stock tender, about Rs 4,882 cr | https://metrorailnews.in/mmrda-invites-bids-for-rolling-stock-and-signalling-systems-for-mumbai-metro-line-12/ |
| Urban Acres | 1 Jun 2026 | Same tender, about Rs 4,900 cr | https://urbanacres.in/mumbai-metro-line-12-tender-advances-network/ |
| Loksatta (Marathi) | 27 Sep 2026 | 53.87% overall progress (unnamed MMRDA sources), May 2028 target, 19-station list with Kalyan, Nilje depot about 45 ha | https://www.loksatta.com/mumbai/kalyan-taloja-metro-12-construction-status-mmrda-mumbai-print-news-rnb-99-6159080/ |
| Loksatta (Marathi) | 27 Oct 2026 | Line 12A approved; 12-station list (Manpada to Khutari Gaon), 18.4 km including the car shed link, integrated elevated roads | https://www.loksatta.com/thane/kalyan-shilphata-metro-12a-project-approved-traffic-relief-rub-99-6216027/ |
| Financial Express (PTI) | 28 Oct 2026 | Line 12A cleared by the Cabinet Infrastructure Committee on Tuesday 27 Oct 2026, Rs 13,856.37 cr, 3.5-year deadline, MMRDA implements, interchanges, 4.74 lakh riders a day | https://www.financialexpress.com/business/infrastructure-mumbai-metro-line-12ars-13856-crore-project-to-connectkalyan-dombivli-navi-mumbai-andcut-travel-time-by-50-4371131/ |
| Metro Rail News | 28 Oct 2026 | Same Line 12A approval | https://metrorailnews.in/mumbai-metro-line-12a-approved-3-5-year-deadline/ |
| Times of India | 28 Oct 2026 | Same Line 12A approval; 15.62 km of flyovers (6.93 km four-lane, 8.69 km six-lane) | https://timesofindia.indiatimes.com/city/mumbai/mumbais-13856-crore-metro-line-12a-project-gets-cabinet-approval-with-an-18-4-km-elevated-corridor-connecting-manpada-katai-naka-to-taloja-via-kalyan-phata-heres-a-look-at-the-route-12-elevated-stations-integrated-road-flyovers-and-expected-connectivity-benefits/photostory/135260632.cms |
| Wikipedia, Orange Line | read 28 Sep 2026 | Approval dates and claims marked unverified | https://en.wikipedia.org/wiki/Orange_Line_(Mumbai_Metro) |

## Derived data

Since 2026-09-29 the route line (`src/data/alignment-mmrda-2025.geojson`) and every station position come from MMRDA's approved alignment of 20 Mar 2025 (primary source 3), built by `scripts/build-alignment.py`. Station points are graded verified. Each station's distance along the line (`along_m`) is measured along the centre line from MMRDA's start point at Kalyan; every station point lies within 8 m of the line. The earlier positions below are kept in `stations.json` under `location.earlier`. Compared with them, most stations moved 5 to 35 m; Nilje Gaon moved 561 m (the 2025 line runs straight where the 2019 line curved east through the wetlands), Sonarpada 111 m, Pisarve 107 m, Hedutane and Manpada about 60 m, and Amandoot 963 m (see below).

### Before 2026-09-29: the 2019 DPR

`src/data/alignment-dpr-2019.geojson` (kept for history) and the earlier station coordinates came from DPR Table 4.3 (213 alignment points, chainage -403.688 m to 20,645.678 m).

- Method: parse the table, convert easting and northing to latitude and longitude, and interpolate each station at its DPR chainage.
- Assumption: WGS84, UTM zone 43N. The DPR does not state the datum. If it is Everest 1830, positions can be off by a few hundred metres.
- Check: consecutive points agree with their chainage spacing, and the start point falls at APMC Kalyan. Still, treat all positions as approximate.
- Check (Phase 3, 2026-09-28): drawn over OpenStreetMap roads, the DPR line runs along Kalyan-Shilphata Road and leaves it near Manpada, and the Dombivli MIDC point falls on the road in Esri imagery that shows the new viaduct. The UTM 43N / WGS84 assumption holds at map scale. Positions stay marked approximate.
- Limit: this is the 2019 alignment. It does not include Kalyan station (added later) or any later realignment.
- Kalyan station: 19°14'19.2"N 73°07'38.5"E (19.238667, 73.127361), supplied by the site owner on 2026-09-28. No published source gives this position; it is graded reported.
- Amandoot check (2026-09-29): the DPR alignment's last point (point 213, ch. 20,645.678 m, E 299156.552, N 2110184.877) converts to 19.074685, 73.091173, about 45 m from the Navi Mumbai Metro Line 1 station OpenStreetMap calls Panchanand, and the route line ends there exactly. The DPR station position (ch. 20,492.296 m) sits 153 m before it, as expected. But Line 12 is being built elsewhere: the site owner's photos of 26 Aug 2026 show station piers SP01 to SP05 beside the Line 1 station that Google Maps and [a post on X](https://x.com/Maha7Arindam/status/2092489255948025861) call Amandoot (OpenStreetMap: Sector 34), 959 m west. The owner's reading (19.07378, 73.081859) was 36 m from the point MMRDA's 2025 alignment gives for Amandoot, which the site now uses. The 2025 line ends about 350 m further west, past the station.

## Map and imagery sources

| Source | Used for | Licence / terms |
|---|---|---|
| [OpenFreeMap](https://openfreemap.org) vector tiles, [OpenMapTiles](https://openmaptiles.org) schema | Base map | Free, no key. Attribution shown on the map. |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors | Map data; places near each station (`nearby.json`) | ODbL, attribution shown |
| [Esri World Imagery Wayback](https://livingatlas.arcgis.com/wayback/) | Before and after imagery (Maxar 10 May 2022, Vantor 12 Oct 2025) | Esri terms of use, attribution shown. Capture dates from Esri's imagery metadata service. |
| [Mapillary](https://www.mapillary.com) (optional) | Street-level photos with capture dates | CC BY-SA 4.0, needs `PUBLIC_MAPILLARY_TOKEN` |

## Items that need your review

1. **Target completion date (countdown).** Sources conflict: 31 Dec 2027 (MMRDA statement, Dec 2024) and May 2028 (reported Dec 2025). MMRDA's page gives no date. I set the countdown to 31 May 2028, labelled "reported target". Do you accept that, or do you want the countdown hidden until MMRDA publishes a date?
2. **Funding.** Resolved 2026-09-29: MMRDA's loan invitation (primary source 4) seeks Rs 7,800 Cr for Line 12. No lender named yet, and still no primary source ties the AIIB or OPEC Fund loans to Line 12.
3. **Approval dates.** Resolved 2026-09-29 by primary source 4: MMRDA approval 21 Nov 2018 (146th Authority Meeting) and State approval by GR dated 6 Sep 2019. Wikipedia's 23 Jul 2019 may be the Cabinet decision.
4. **Cost figures.** Two MMRDA figures now conflict: Rs 11,516 Cr plus IDC (loan invitation, March 2026, shown first) and Rs 5,865 Cr (project page, the 2019 DPR figure). Trade press also quotes Rs 4,132 Cr and Rs 5,494 Cr without sources; those are not used.
5. **Length.** MMRDA says 23.57 km. Older figures (20.756 km in the DPR, 22.17 km in CA-240) are kept as history.
6. **Station coordinates.** Resolved 2026-09-29: MMRDA's approved alignment (primary source 3) gives every station point.
7. **Systems tender number.** "CA-315" and the EMD come from a search snippet of a paywalled page. Marked unverified.
8. **General Consultant value.** Rs 265.10 crore covers Lines 10 and 12 together. There is no source for the Line 12 share.
9. **Line 12A.** Separate 18.4 km project approved in Feb 2026. It is listed under `related_projects` and kept out of Line 12 totals. Resolved 2026-10-28: Line 12A has its own page at /line-12a/ (see "Line 12A" below). Update 2026-10-28: the state Cabinet Infrastructure Committee cleared it on 27 Oct 2026 at Rs 13,856.37 crore (with integrated flyovers; the Feb 2026 figure was Rs 8,414.53 crore), with a deadline of three and a half years. Reported only; no MMRDA document yet.
10. **Nearby landmarks.** Station context comes only from DPR text (roads, chowks, villages) and engineering reports. I did not add landmarks from maps, to avoid invented facts. Resolved 2026-11-11: a separate "Nearby" row on each station page lists railway stations, bus stops, chowks and nakas, colleges, malls, offices and IT parks, and hospitals from OpenStreetMap (ODbL, credited, graded reported, each place linked to its OpenStreetMap entry). Distances are straight-line. Built by `scripts/fetch-nearby.mjs`; the idea came from a reader on X (ketan_jn, 11 Nov 2026). "Around the station" still holds only sourced context.
11. **Social posts.** `social.json` has no posts yet. There is one candidate for you to review.

## Leads to verify (supplied by the owner, 2026-09-28, no source URL yet)

Origin: posts on X by @hadilal and @bodkeitis, which say they come from official tender details. That makes them useful leads but not primary sources: grade them `reported` at best once the specific posts are linked, and `verified` only when the tender document itself is found (mahatenders.gov.in or MMRDA).

Nothing below is on the site yet.

1. **Package "CA-316" line diagram.** It shows revised centre-line chainages: Kalyan -739.050 m, APMC Kalyan -100.650 m, Ganesh Nagar 788.251 m, Pisavali Gaon 2,265.152 m, Golavli 3,353.052 m, Dombivli MIDC 4,520.952 m, Sagaon 5,528.852 m, Sonarpada 6,539.752 m, Manpada 7,592.652 m. After Manpada it shows a new **Katai Naka** station (ch. 9,695.783 m) "to Amandoot" and a branch via **Kolegaon** to **Nilje depot**. The chainages differ from the 2019 DPR by 40 m to 90 m. If confirmed, they replace the DPR chainages in `stations.json`. Check (2026-09-29): MMRDA's approved alignment of 20 Mar 2025 (primary source 3) has the same 19 stations as CA-240 and no Katai Naka station on Line 12, so the Katai Naka leads most likely belong to Line 12A. Its station spacing (Kalyan to Manpada) agrees with this diagram within 25 m. Update 2026-10-19: the diagram is the key plan of MMRDA's trackwork tender CA-316 (ballastless track from Kalyan to Katai Naka and the Nilje depot tracks), posted by @bodkeitis on 16 Sep 2026; on 19 Oct 2026 he reported 5 bidders, not disclosed (https://x.com/bodkeitis/status/2112166374789284190). The diagram also marks a line "to Badlapur" at the Manpada junction. In tenders.json as CA-316 (reported); the route and station list are unchanged until the tender document is found.
2. **Line 12A overlap.** The diagram fits the Line 12A corridor (Manpada, Katai Naka, Kalyan Phata, Dahisar Mori, joining Line 12 near Khutari). No source yet says whether 12A replaces the original Line 12 stations from Hedutane to Pisarve. Checked: [ThePrint/PTI, 20 Feb 2026](https://theprint.in/india/metro-rail-line-12-to-be-extended-along-kalyan-shilphata-road-at-cost-of-rs-8-4k-cr-sena-mp/2859716/) (does not say). Update 2026-10-28: [Loksatta, 27 Oct 2026](https://www.loksatta.com/thane/kalyan-shilphata-metro-12a-project-approved-traffic-relief-rub-99-6216027/) lists the 12 Line 12A stations as Manpada, Katai Naka, Growth Centre, Desai Naka, Padle Gaon, Kalyan Phata, Gothegar Gaon, Dahisar Mori, Dahisar Gaon, Kiravali Gaon, Rohinjan and Khutari Gaon, and Financial Express (PTI) puts the Line 12 interchange at Katai Naka. This confirms Katai Naka is a Line 12A station. It still does not say whether 12A replaces any Line 12 stations.
3. **Summary line "22.17 km, 12 stations, Rs 8,416 crore+".** Conflicts with MMRDA (23.57 km, 19 stations, Rs 5,865 crore). 22.17 km is the CA-240 scope; 12 stations and about Rs 8,415 crore match Line 12A; Rs 8,416 crore is Line 5's cost. Not used.
4. **Nilje depot layout drawing.** Shows stabling and inspection sheds, internal roads, a 2.22 ha TOD green area and 2.30 ha staff quarters land. Not used until sourced.
5. **Station elevation, section and render (Dombivli).** Useful as a description for the stylized 3D station in Phase 4 (cantilevered roof over the platform, patterned side cladding). The drawings themselves are not reproduced.
6. **Train render with "LINE 5" livery.** This is a Line 5 train, not Line 12. The Line 12 trains are not ordered yet. Not used.
7. **Station finishing tenders (posts on X, 8 Sep 2026).** @bodkeitis and @Maha7Arindam report two MMRDA tenders for architectural finishing, roofing, facade and plumbing at 11 stations from Kalyan to **Katai Naka** (Kalyan, APMC Kalyan, Ganesh Nagar, Pisavali Gaon, Golavali; Dombivli MIDC, Sagaon, Sonarpada, Manpada, Kolegaon, Katai Naka). This supports lead 1. The posts are shown in Updates as reported; the station list changes only when the tender document is found.

## Not found

- Per-station construction progress (MMRDA publishes corridor-wide figures only).
- Trial run or opening dates.
- Rolling stock supplier (tender open since June 2026).
- Official station architecture descriptions for the 3D models.

---

## TenderKart search for missed tenders (2026-12-30, all lines with a tender table)

TenderKart copies the Maharashtra e-procurement portal, so its rows are graded reported. It gives the winner but not the award value or date.

- **Added:** footbridges, station finishing, signs, lifts, fare collection, multi-modal integration works and consultants on Lines 2B, 4, 5, 6, 7A, 9, 12 and the Thane Ring.
- **Left out, line not named:** 6,900 t of head-hardened rails (11 Dec 2024, awarded to Mitsui), and technical experts for system works on all lines (9 Dec 2024).
- **Left out, record not clear:** footbridge Packages 2A and 2B for Lines 4, 4A and 9 (13 Oct 2023). TenderKart says awarded, but shows no bids, no winner and no papers.
- **Left out, minor:** forest clearance consultants, a median contract on Line 9, a road contract at Cheetah Camp, and staff, cleaning, spares and retail tenders.
- **Winner not shown:** Mandale depot E&M (TenderKart names no company) and Line 9 finishing, Dahisar (E) to Kashigaon (no winner given).
- **Not searched to the end:** the smaller works of 2024, and the last pages of the 2026, consultant, footbridge and Thane lists. The monthly search limit was reached.

# Line 5 (Thane-Bhiwandi-Kalyan)

Research started 2026-10-09. Data in `src/data/lines/line-5/`. Figures follow MMRDA's press release of 28 May 2026 (primary source 4); phase names follow the post on X by @bodkeitis (31 Aug 2026). Both by the owner's decision of 2026-10-09. Not shown on the site yet (see MULTI-LINE-PLAN.md, step 7). The status values above apply.

## Primary sources

1. **MMRDA, Metro Line 5 project page.** Length 24.9 km, 15 stations (Balkum Naka to Kalyan APMC), cost Rs 8,416.51 Cr, 2031 ridership 3.025 lakh, car size and capacity, interchanges with Lines 4 and 12 and the Central Railway, and a progress table (as of 31 Aug 2026, every activity 100%). Page last updated 7 Oct 2026, but it still shows the 2017 plan.
   https://mmrda.maharashtra.gov.in/en/projects/transport/metro-line-5/overview
   The Marathi page gives the Marathi station names. Its progress table is headed "Metro Line 7A" and is not used.
   https://mmrda.maharashtra.gov.in/mr/projects/transport/metro-line-5/overview
2. **MMRDA, Line 5 alignment file (KML), uploaded March 2025.** Published on the Metro Influence Zone for NOC page. Unlike Line 12's file, it has no centre line: it has the corridor as one polygon about 50 m wide, and 17 station points from Kapurbawdi to APMC Kalyan.
   https://mmrda.maharashtra.gov.in/en/division/metro-piu/metro-influence-zone-noc (file: https://mmrda.maharashtra.gov.in/sites/default/files/2025-03/metro_line-5.kml)
3. **MMRDA, Phase 1 draft final Environmental Impact Assessment for AIIB, 11 Sep 2023.** Phase 1 is 11.88 km and 6 elevated stations from Kapurbawdi to Dhamankar Naka; Kapurbawdi station is built as part of Line 4. Station chainages, Kasheli depot (27.134 ha), design speeds, station length 145 m, platforms about 13.5 m above the road, and the cost breakdown from the March 2016 DPR.
   https://mmrda.maharashtra.gov.in/sites/default/files/2023-12/mmrda-aiib-mml5-final-draft-eia-11-sep-2023.pdf

4. **MMRDA press release PRC/PR/31/2026, "Extended Metro Line 5 to Strengthen Connectivity Across Thane, Bhiwandi, Kalyan and Ulhasnagar", 28 May 2026.** Corridor 34.21 km and Rs 18,130 Cr. Phase 1, Thane to Dhamankar Naka: 11.9 km, 6 stations, Rs 6,741 Cr. Phase 2, Dhamankar Naka to Durgadi: 10.48 km, 6 stations (Bhiwandi underground; Temghar, Rajnoli, Gove Gaon, Kon Gaon, Kongaon West elevated), Rs 7,326 Cr. Phase 5A, Durgadi - Khadakpada - Bhoirwadi - Kalyan with a spur to Ulhasnagar from Bhoirwadi: 11.83 km, 7 elevated stations, Rs 4,063 Cr. Interchanges with Line 4 at Balkhum (Kapurbawadi) and Line 12 at Kalyan Junction; Phase 1 preparing for the CMRS inspection. No map: its images are construction photos.
   https://mmrda.maharashtra.gov.in/sites/default/files/2026-05/extended_metro_line_5_to_strengthen_connectivity_across_thane_bhiwandi_kalyan_and_ulhasnagar.pdf

5. **Press Information Bureau, "Cabinet approves Thane integral Ring Metro Rail Project", 16 Aug 2024 (Release ID 2046082).** 29 km (26 elevated, 3 underground), 22 stations, Rs 12,200.10 Cr, Maha-Metro to build, due by 2029. Names no interchange stations.
   https://www.pib.gov.in/PressReleasePage.aspx?PRID=2046082

6. **Thane Integral Ring Metro Rail Project, official website, route map (read 9 Oct 2026).** Lists the 22 stations and embeds the project's Google My Maps map ("Thane Metro Route Map"), which also draws Line 5 ("METRO LINE -5(MMRDA)") with its stations. The ring line's Balkum Naka is at 19.2224, 72.9977; the map's Line 5 Balkum Naka is 18 m from MMRDA's point, and the two are 976 m apart. It does not call them an interchange. Site footer: "Thane Integral Ring Metro Rail Project", with RTI and disclaimer pages; Wikipedia lists it as the project's website (Maha-Metro). Found by the owner, 2026-10-09.
   https://thanemetrorail.com/route-map (map: https://www.google.com/maps/d/u/0/embed?mid=1YNvo8fqUuYUWJqEiwstEdGWJTZMJbEQ)

7. **MMRDA, civil tender notices CA-317, CA-318 and CA-314 on the Maharashtra e-procurement portal, published 29 and 30 Oct 2026 (read 30 Oct 2026).** Organisation chain "Mumbai Metropolitan Region Development Authority||Metro PIU". Each notice gives the package's chainage, its works and its station count, but not the station names. CA-317 (2026_MMRDA_1348568_1): ch. 12,200 to 17,860, Dhamankar Naka to Rajnouli Junction, viaduct, cut and cover, open ramp and tunnel, 1 underground and 1 elevated station, EMD Rs 90 lakh. CA-318 (2026_MMRDA_1348585_1): ch. 17,860 to 26,140, Rajnouli Junction to Bhoirwadi, viaduct, viaduct integrated with a road flyover, creek bridge, road ramps and 7 elevated stations, EMD Rs 72 lakh. CA-314 (2026_MMRDA_1348591_1, ref ML5A): Part A ch. 3,596 to 6,521, viaduct and 1 elevated station; Part B ch. 383 to 5,272, viaduct with an integrated road flyover and 3 double-decker elevated stations; EMD Rs 67 lakh. All three: lump-sum, 2 covers, tender fee Rs 11,800 plus Rs 500; a date corrigendum moved the document download start to 5 Nov 2026 3:00 PM; bids close 30 Nov 2026 3:00 PM. The notice pages have session links, so the source URL is the portal's list by organisation (no CAPTCHA). Tender documents (drawings, chainage tables) not read yet.
   https://mahatenders.gov.in/nicgep/app?page=FrontEndTendersByOrganisation&service=page
8. **MMRDA, Contract Award Notice for CA-241, signed 6 Nov 2025 (MMRDA tender archive).** Titagarh Rail Systems at Rs 2,481 crore (INR 1,725.91 crore plus USD 89.46 million); Larsen & Toubro bid Rs 2,994.00 crore; CRRC Nanjing Puzhen technically non-responsive. Ready for operation in 108 weeks (Phase 1) and 200 weeks (Phase 2), GoA4 in 217 weeks. Phase 2 is still named Dhamankar Naka to Kalyan APMC. The archive also holds the General Procurement Notice of 25 Aug 2023 (AIIB and OPEC Fund finance component 2: rolling stock and systems) and the Rs 9,950 crore loan tender for Lines 5A and 12A (2026_MMRDA_1305222_1, Jul to Aug 2026).
   https://mmrda.maharashtra.gov.in/sites/default/files/2025-11/contract_award_notice_of_ca-241.pdf (archive: https://mmrda.maharashtra.gov.in/en/tenders/tender-notices/archive)
9. **MMRDA, Specific Procurement Notice for CA-242 (automatic fare collection), 20 Mar 2024, published by AIIB.** Ref MMRDA/5/AFC/CA-242; documents 20 Mar to 6 Jun 2024; bids due 26 Jun 2024; tender security Rs 1.744 crore; 46 months to build, 17 years of maintenance.
   https://www.aiib.org/en/opportunities/business/project-procurement/_download/India/SPN-for-Package-3-20240318.pdf
10. **Maharashtra e-procurement portal, Results of Tenders and Cancelled lists (searched 30 Oct 2026, with the owner typing the CAPTCHAs).** Results of Tenders: the multi-modal integration works at the 6 Phase 1 stations (TnC/MMI/ML5/WORK/PH1/2024, 2024_MMRDA_1049498_1, K R Construction, Rs 52.33 crore, contract date 4 Dec 2024) and their consultant (TC/ML-5/MMI/PMC/2024, 2024_MMRDA_1073724_1, Dhruv Consultancy Services, Rs 1.35 crore, 22 Sep 2025). Cancelled: CA-293 (2026_MMRDA_1283742_1). Keywords tried: Line 5, Line-5, ML5, Kasheli, Bhiwandi, Dhamankar (Results); Durgadi, Rajnouli (Cancelled). Findings on the portal itself: "Tenders in Archive" returns nothing for MMRDA (not even CA-241); Results of Tenders has none of Metro PIU's own packages; the keyword matches whole words of the title only (not the reference number), and a list stops at 100 rows.
   https://mahatenders.gov.in/nicgep/app?page=ResultOfTenders&service=page
11. **MMRDA, bid documents for CA-317, CA-318 and CA-314 (Volumes I to IX, with the Volume V drawings by Tata Consulting Engineers and SMEC), October 2026, and Corrigenda 1 and 2 (Corrigendum 2 dated 4 Nov 2026). Downloaded from the portal on 5 Nov 2026; not kept in the repo.** Station names and centre chainages for all 14 stations past Dhamankar Naka; coordinates (UTM 43N, WGS84) for Temghar, Rajnouli, Gove Gaon, Kon Gaon West, Kon Gaon East and Durgadi on the CA-317 and CA-318 plan sheets; the tunnel (twin bored tunnels, 5.8 m inside, ch. 13,500 to 15,960; Bhiwandi station box 225 m by 24 m at ch. 14,220); the shared road-and-metro structures (CA-318 ch. 17,860 to about 22,000; CA-314 Part B from spur ch. 1,860); the Ulhas creek bridge (69 + 105 + 69 m, ch. 22,173 to 22,553); bid security (CA-317 Rs 8.96 crore, CA-318 Rs 7.20 crore, CA-314 Rs 6.66 crore; the notices' figures are only the online part); 48 months to build; the key plan of the whole extension (drawing MMRDA-MML-05-MTR-GAD-TD-1000). Corrigendum 2 moves the dates: pre-bid 20 Nov 2026, bids close 8 Dec 2026 3:00 PM, open 10 Dec 2026 12:00 noon. Graded verified. The tenders do not print the estimates; their qualification limits are 80, 50, 40 and 30% of about Rs 1,793 crore (CA-317), Rs 1,439 crore (CA-318) and Rs 1,332 crore (CA-314), shown as our working (derived).
   https://mahatenders.gov.in/nicgep/app?page=FrontEndTendersByOrganisation&service=page
12. **MMRDA, tender for the general consultant of Phase 3 and the Line 5A spur, CA-328 (tender ID 2026_MMRDA_1356857_1), notice published 20 Nov 2026 on the Maharashtra e-procurement portal; tender document of November 2026 read 20 Nov 2026 (supplied by the owner; not kept in the repo).** Re-tender of the cancelled CA-293. Section V gives the route of Phase 3 (Durgadi to Kalyan, ch. 0 to 6,557.19, zero 696.09 m past Kon Gaon East) and of the spur, station by station, with station centres that agree with CA-318 and CA-314 within 15 m (Phase 3 zero at about main-line ch. 22,544). New: Kalyan, the Line 12 station where Line 5 ends, at Phase 3 ch. 6,484.49 in the station table, but 72.7 m past the corridor end (about 6,629.89) in the text and the inter-station distance (conflict, shown on the page); all seven stations side-platform; the metro at level 3 over MMRDA's two-level elevated road at Bhawani Chowk; properties affected at Shivaji Chowk. Bid security Rs 1.30 crore, term 96 months, pre-bid 30 Nov 2026, technical bids open 16 Dec 2026. Graded verified.
   https://mahatenders.gov.in/nicgep/app?page=FrontEndTendersByOrganisation&service=page
13. **MMRDA, work order for the elevated road from Kalyan-Murbad Road (Palms Water Resort) to Badlapur Road (Jagdish Dughdhalaya) to Pune Link Road, 11 Oct 2024 (e-tender 2024_MMRDA_1058714_1, ref ED/KDMC/ERROB/TN2/2024), from the portal's Results of Tenders (AOC uploaded 21 May 2025; downloaded by the owner and read 20 Nov 2026; not kept in the repo).** Ashoka Buildcon, Rs 474.10 crore without GST and provisional sums; letter of acceptance 30 Sep 2024; 30 months from 11 Oct 2024 plus 24 months defect liability; PMC Lion Engineering Consultants. Graded verified. Lengths, junctions, the Rs 642.98 crore approval and the 11.45% progress come from MMRDA project text the owner pasted; its page and date are not known (reported). An older search snippet of node/5796 (SMC Infrastructure, Rs 191.17 crore, 2021) does not match and is not used.
   https://mahatenders.gov.in/nicgep/app?page=ResultOfTenders&service=page

## Secondary sources

| Outlet | Date | Used for | URL |
|---|---|---|---|
| The Metro Rail Guy | 28 Jan 2020 | CA-28 civil contract to Afcons, 7 Jan 2020, 12.811 km | https://themetrorailguy.com/2020/01/28/afcons-awarded-mumbai-metro-line-5s-thane-bhiwandi-section/ |
| The Metro Rail Guy | 8 May 2020 | AIIB loan concept, USD 236 million, 21 Apr 2020 | https://themetrorailguy.com/2020/05/08/aiib-to-lend-236-million-for-mumbai-metro-line-5-thane-kalyan/ |
| The Metro Rail Guy | 12 Mar 2023, updated 14 Sep 2023 | CA-151 Kasheli depot to Rithwik, Rs 589.56 Cr | https://themetrorailguy.com/2023/03/12/rithwik-wins-mumbai-metro-line-5-kasheli-depots-civil-contract/ |
| The Metro Rail Guy | 30 Jun 2025 | CA-241: Titagarh lowest bidder (not yet awarded); MMRDA estimate Rs 2,640.72 Cr (Feb 2024); 22 six-car trains; 15 years of maintenance after a 2-year defect period | https://themetrorailguy.com/2025/06/30/titagarh-wins-mumbai-metro-line-5s-132-coach-signaling-contract-ca-241/ |
| Free Press Journal | 1 Nov 2025 | CA-241 award: Titagarh's letter of acceptance, Rs 2,481 Cr, 132 coaches, built at Uttarpara near Kolkata; 5 years of comprehensive maintenance | https://www.freepressjournal.in/business/titagarh-rail-systems-secures-2481-crore-contract-from-mmrda-to-manufacture-132-coaches-associated-systems-for-mumbai-metro-line-5 |
| Bajaj Broking | 3 Nov 2025 | CA-241: Titagarh's exchange filing of 31 Oct 2025, Phases 1 and 2 | https://www.bajajbroking.in/share-market-news/titagarh-rail-systems-wins-rs-2481-crore-mumbai-metro-order |
| Motilal Oswal | 1 Nov 2025 | CA-241: commissioning within 217 weeks, built in Kolkata | https://www.motilaloswal.com/news/stocks/108209 |
| Titagarh Rail Systems (the maker) | read 9 Oct 2026 | Its own project page: 132 coaches for Line 5, about Rs 2,481 Cr; execution from 62 weeks after signing, complete within the next 154 weeks. Its picture is all rights reserved and not shown as the Line 5 train, so the site links to it only | https://www.titagarh.in/project/mumbai-metro |
| machinist.in | 28 Jan 2026 | ABB India's traction and train control order from Titagarh: 22 six-car trains for Line 5, 25 kV AC, GoA2 upgradable to GoA4 | https://machinist.in/2026/01/abb-india-wins-traction-and-control-systems-order-for-metro-trainsets-from-titagarh-rail-systems/ |
| Construction World | 13 Mar 2026 | Route shape past Durgadi: from Kon Gaon through Durgadi, Khadakpada and Bhoirwadi, then two arms, to Kalyan (Line 12 interchange) and to Ulhasnagar; DPR ready, not published | https://www.constructionworld.in/transport-infrastructure/metro-rail-and-railways-infrastructure/mmrda-advances-metro-line-five-a-from-kalyan-to-ulhasnagar/88025 |
| The Metro Rail Guy | 17 Aug 2024 | Thane Integral Ring Metro approved; passenger interchanges with Lines 4 and 5 and Thane station (no station named) | https://themetrorailguy.com/2024/08/17/thane-metros-ring-line-approved-by-central-government/ |
| housing.com | 4 Nov 2025 | Thane Integral Ring Metro station list (cited to Maha-Metro's site): interchange with Line 5 at Balkum Naka, with Line 4 at Raila Devi and Dongripada | https://housing.com/news/thane-internal-ring-metro-project/ |
| India Infra Hub | 4 Aug 2023 | MMRDA: all 1,098 precast station elements of Phase 1 erected (spines, wings, U-girders, pier arms, L-structures); roof, facades and finishes next | https://indiainfrahub.com/featured/mumbai-metro-line-5-73-per-cent-station-work-completed-in-first-phase-of-thane-bhiwandi-kalyan-corridor/ |
| Free Press Journal | 9 Feb 2026 | Phase 1 civil work 95%, December 2026 target | https://www.freepressjournal.in/mumbai/mmrda-nears-completion-of-metro-line-5-phase-1-thanebhiwandi-services-set-for-december-2026-launch |
| Indian Infrastructure | 23 Apr 2026 | State approval of revised Lines 5 and 5A, 22 Apr 2026 | https://indianinfrastructure.com/2026/04/23/maharashtra-government-approves-mumbai-metro-line-5-5a/ |
| Metro Rail News | 27 Apr 2026 | Revised plan, underground sections, APMC Kalyan dropped | https://metrorailnews.in/mumbai-metro-line-5-gets-state-approval/ |
| Metro Rail News | 2 Sep 2026 | Union approval, 2030-31 target for the rest | https://metrorailnews.in/center-approved-mumbai-metro-line-5-and-5a/ |
| Indian Infrastructure | 3 Sep 2026 | Union approval, 29 Aug 2026; Line 5A Rs 4,063 Cr | https://indianinfrastructure.com/2026/09/03/union-government-approves-mumbai-metro-line-5-5a-project/ |
| Free Press Journal | 7 Sep 2026 | Overhead wires energised, 12.6 km; work beyond Bhiwandi not begun | https://www.freepressjournal.in/mumbai/mumbai-metro-line-5-trial-run-preparations-gain-momentum-as-mmrda-begins-25000-volt-overhead-wire-energisation |
| Construction World | 8 Sep 2026 | Station lists of the revised Lines 5 and 5A | https://www.constructionworld.in/transport-infrastructure/metro-rail-and-railways-infrastructure/centre-approves-mumbai-metro-line-five-and-five-a/97055 |
| Swarup Bodke (@bodkeitis) on X | 31 Aug 2026 | Union approval split into Phase 2 (Dhamankar Naka to Durgadi, 10.48 km), Phase 3 (Durgadi to Kalyan, 11.82 km) and Line 5A (Bhoirwadi to Ulhasnagar spur, 5.27 km); tenders to follow. Lead, graded reported. Its two map images are a Google Earth view of MMRDA's 2025 file and an unlabelled sketch, not used. | https://x.com/bodkeitis/status/2094307767142244544 |
| The Metro Rail Guy, Orange Line page | updated 14 Sep 2025 | Contractor list: CA-159 and CA-203 (rails for Lines 5 and 9, both cancelled, JSPL sole bidder), CA-219 (Phase 2 GC, cancelled), CA-246 (finishing, NACPL-Mansi-UCC JV), CA-256 (Phase 2 GC, bidding), CA-239 and CA-242 status. Its CA-185, CA-186 and CA-240 are Line 12 packages | https://themetrorailguy.com/mumbai-metro-orange-line-information-route-map-fares-timings-tenders-status-updates/ |
| The Metro Rail Guy | 27 May 2023 | CA-166 track: Paras Railtech, Rs 97.40 Cr (Feb 2024 update) | https://themetrorailguy.com/2023/05/27/paras-wins-mumbai-metro-line-5as-track-work-contract-ca-166/ |
| The Metro Rail Guy | 21 Feb 2025 | CA-239: IRCON lowest bidder | https://themetrorailguy.com/2025/02/21/ircon-wins-mumbai-metro-line-5s-electrification-em-contract-ca-239/ |
| Free Press Journal | Jun 2026 | CA-303 Kasheli depot track, about Rs 84.35 Cr, 20 months | https://www.freepressjournal.in/mumbai/mmrda-floats-8434-crore-tender-for-track-works-at-kasheli-depot-of-thane-bhiwandi-kalyan-metro-line-5 |
| Free Press Journal | 13 Jul 2026 | First call for Phase 2 and 3 civil bids, 11 Jul 2026: Phase 2 split at Rajnoli Junction (package 1 with a 3 km underground section, 1 underground and 1 elevated station; package 2 with 4 elevated stations and a creek bridge); 48 months to complete. No map | https://www.freepressjournal.in/mumbai/mumbai-metro-line-5-extension-to-ulhasnagar-to-be-completed-in-48-months-mmrda-invites-bids-for-next-phases |
| Artful Dodger (@RahulChels) on X | 24 Sep 2025 | Photo of MMRDA's newspaper notice for CA-293, general consultant for Line 5A (Durgadi to Kalyan with spur to Ulhasnagar): EMD Rs 37 lakh, 48 months, pre-bid 10 Oct 2025, last date 14 Nov 2025. Shows CA-293 was first floated in 2025, before the 2026 issue with the key plan. No map. Found by the owner, 2026-10-30 | https://x.com/RahulChels/status/1970707510278721681 |
| Arindam Mahapatra (@Maha7Arindam) on X | 5 Mar 2026, reply 31 Aug 2026 | Key plan from MMRDA's tender documents for the general consultant of "Metro Line 5A Durgadi to Kalyan with spur to Ulhasnagar", which he calls the tentative route: Phase 3 (6,557.185 m, stations Durgadi 550 m, Khadakpada 2,060 m, Bhoirwadi 3,330 m, Shivaji Path 5,290 m, Kalyan at the end) and the spur (5,272.630 m, Shanti Nagar 2,050 m, Shivaji Chowk 3,430 m, Ulhasnagar 4,680 m). His reply: the tender was cancelled by a notice dated 19 Aug 2026. Graded reported. The image is not kept in the repo. | https://x.com/Maha7Arindam/status/2029366179580772677 |
| Wikipedia, Orange Line | read 9 Oct 2026 | Line colour only (unverified) | https://en.wikipedia.org/wiki/Orange_Line_(Mumbai_Metro) |

## Derived data

`scripts/build-alignment-line5.py` derives the centre line from the corridor polygon in primary source 2: it takes the polygon's two tips (at Kapurbawdi, and 119 m past APMC Kalyan), and draws the line midway between the two long sides. The result is 24.14 km. Every one of the 17 station points lies within 11 m of it, and they fall in order, so the line is graded verified like the points. Each station's `along_m` is measured along it from Kapurbawdi.

The station chainages in primary source 3 are kept under `eia_chainage_m` as published and not used for drawing. They once seemed not to match the map (Kalher to Purna: 0.83 km in the report, about 2 km apart). On 2026-10-12 satellite imagery showed that the report was right and MMRDA's alignment file was wrong for Kalher and Purna (see below): with those two moved to the built stations, every Phase 1 chainage sits 420 to 460 m short of along_m, a constant offset from a different zero.

Since 2026-10-09 the GeoJSON has three parts. "Line 5 centre line" runs from Kapurbawdi to Durgadi Fort (21.9 km): Phase 1 (built) and Phase 2, which MMRDA's revised plan keeps on the same stations except Gopal Nagar (dropped) and Kongaon West (new, no published position). "Line 5 underground stretch" marks Dhamankar Naka to Temghar, drawn on the 2025 route above ground because the tunnel's route is not published. "Line 5 route past Durgadi, 2017 plan" keeps the dropped route to APMC Kalyan for history.

Check (2026-10-09): between Dhamankar Naka and Durgadi Fort, 10,150 of 10,251 m of the derived line lies within 20 m of a main road in OpenStreetMap: Agra Road (NH848) through Bhiwandi, the Bhiwandi bypass flyover (about 13.4 to 16.0 km from Kapurbawdi), Kalyan-Bhiwandi Road (NH61), and the Chhatrapati Shivaji Maharaj Bridge over the Ulhas into Durgadi. So Phase 2 runs on the road medians, as Phase 1 does. The flyover stretch is the clash that the underground section avoids (Metro Rail News, Sep 2026). The station-to-station distance from Dhamankar Naka to Durgadi Fort on this line is 10.23 km; MMRDA gives 10.48 km for Phase 2.

Kapurbawdi (2026-10-09): MMRDA's file puts its "Kapurbawdi" point on the curve east of Ghodbunder Road, where satellite imagery shows no station (the owner on Google Maps, and Esri imagery). The station is on the Line 4 viaduct over Ghodbunder Road, about 760 m north-west, where OpenStreetMap has Kapurbawdi Station (node 8342841400) and Line 5's two tracks running beside Line 4 (ways 1484919196 and 1484919198). MMRDA's corridor stops at the curve. So the line now starts on OpenStreetMap's tracks north of the station, joins MMRDA's line at the curve, and Kapurbawdi takes OpenStreetMap's point (graded reported; ODbL; `scripts/data/line5-kapurbawdi-osm.json`), with MMRDA's point kept under `location.earlier`. Check: Kapurbawdi to Balkum Naka is now 1.86 km along the line, against 1.767 km in MMRDA's Phase 1 environmental report (before the fix: 0.9 km).

Dhamankar Naka (2026-10-12): the owner reported the before-and-after view as wrong. MMRDA's file puts its "Dhamankar Naka (M) Station" point on Agra Road about 250 m north-east of the end of the built Phase 1 viaduct, where Esri imagery of 12 Oct 2025 shows only the road. The built station, a deck of about 145 m with platforms on both sides and stair blocks, is the last stretch of the viaduct; the station now takes its centre on that imagery (19.285912, 73.052414; reported), 256 m from MMRDA's point, which stays under location.earlier. Set in scripts/build-alignment-line5.py, so a rerun keeps it. The owner then reported that Kalher and Purna show no station either. A closer look, walking the viaduct on the same imagery, found both: MMRDA's Kalher point is about 430 m south-west of the built station and its Purna point about 740 m north-east, each beside a single-width viaduct. Both now take the centre of the built station (reported), and they fit the environmental report's chainages. Balkum Naka, Kasheli and Anjurphata sit on their station decks. All three fixes are in scripts/build-alignment-line5.py.

Since 2026-10-09 the route past the Ulhas river bridge, Phase 3 to Kalyan and the Line 5A spur, is traced from Arindam Mahapatra's key plan (see the table). Method (also in `scripts/data/line5-extension-keyplan.json`): the red and green lines and yellow station markers were separated by colour; the image was placed on the map by a similarity transform from two control points, the centre of Kala Talao and the east end of the Chhatrapati Shivaji Maharaj Bridge, then refined within 70 m, 1 degree and 3% scale so the route sits closest to OpenStreetMap's main roads. Checks: the two control points end 37 m and 26 m off; the scale, 6.37 m per pixel, agrees with the chainages (about 6.25 m per pixel between stations) and with the lake's area (5.9); 79% of Phase 3 and 78% of the spur lie within 20 m of a main road; Kalyan station falls 131 m from Line 12's Kalyan station. The traced lines measure 6.73 km and 4.88 km against the key plan's 6.56 km and 5.27 km; distances along the line use the chainages. Positions are good to about 50 m and graded reported. The key plan's Kongaon station falls 480 m from the Kon Gaon point in MMRDA's 2025 file; it is not used.

Tender chainages (2026-10-30, primary source 7). The packages use two chainage systems, and both fit the data above:
- Main line, from the same zero as the Phase 1 environmental report. CA-317 starts at ch. 12,200. The report puts Dhamankar Naka's centre at ch. 12,125.6, and the deck is about 145 m, so its east end is at about ch. 12,198: the package starts where the built Phase 1 station ends.
- Line 5A, the system of the March 2026 key plan. CA-314 Part B ends at ch. 5,272, the spur's length on the key plan (5,272.630 m), so its 3 double-decker stations are Shanti Nagar, Shivaji Chowk and Ulhasnagar. Part A runs from ch. 3,596 (past Bhoirwadi, 3,330) to ch. 6,521 (short of Kalyan, 6,557.185), so its one station is Shivaji Path, and Kalyan station is in another package.
- Station counts agree with MMRDA's press release (primary source 4): CA-317 has Bhiwandi (underground) and Temghar; CA-318 has Rajnoli, Gove Gaon, Kon Gaon, Kongaon West, Durgadi, Khadakpada and Bhoirwadi.
- CA-318 ends at main-line ch. 26,140 where CA-314 Part A starts at ch. 3,596, so the Phase 3 zero is at about main-line ch. 22,544. On our line, the same point (the east end of the Ulhas bridge) is at along_m 22,602, which is about ch. 22,160 with the Phase 1 offset of about 440 m. The new route is about 400 m longer than the 2025 route to the bridge, which fits a different line through the tunnel (MMRDA gives Phase 2 as 10.48 km; our line measures 10.23 km). Not used for drawing until the tender drawings are read.

Tender route (2026-11-05, primary source 11). Past Dhamankar Naka the line, the underground stretch and the spur now follow the civil tenders, built by `scripts/line5-tenders/` into `scripts/data/line5-tender-route-2026.geojson` and read by `scripts/build-alignment-line5.py`. Method:
- The key plan's route lines are vector shapes, one colour per line. Each colour is traced to a centre line (`keyplan_lines.py`).
- The key plan is placed on the map by one similarity transform (`georef.py`), fitted by least squares to MMRDA's Line 12 file (the key plan's Line 12) and to the six stations whose coordinates the plan sheets print. Result: 8.65 m per drawing point, rotation 0.01 degrees; the six stations are 1 to 6 m from the traced route. Those six points are themselves 1 to 6 m from the main road in OpenStreetMap (Kalyan-Bhiwandi Road, Kalyan-Murbad Road), which confirms the coordinate system.
- The pieces are joined in order (`assemble.py`). Where the tender says the road flyover and the metro share one structure (CA-318 ch. 17,860 to 22,145; CA-314 Part B from spur ch. 1,860), the line is put on the road centre line in OpenStreetMap (`scripts/data/line5-osm-roads.json`, ODbL). Check: the spur then measures 5,290 m against the tender's 5,272 m.
- Chainage is pinned to Dhamankar Naka and the six stations; the other stations are placed by their tender chainage (reported, good to about 50 m). Bhiwandi, in the tunnel, is furthest from the pinned points: two fits 0.05 m per point apart moved it 67 m.
- Changes from before: Temghar moves 1.2 km south, where the tunnel comes up (the tunnel runs from Bhiwandi Junction south-west through Fene, not under the Temghar flyover road); Bhiwandi 0.7 km; Rajnouli, Gove Gaon and Kon Gaon East 0.4 to 0.7 km onto the Kalyan-Bhiwandi road; Durgadi to Ulhasnagar 30 to 230 m. MMRDA's 2025 route past Dhamankar Naka is kept as the superseded part.
- Names: the tender has Kon Gaon West (ch. 20,805) then Kon Gaon East (ch. 21,921). Our 'kon-gaon' (MMRDA's 2025 point between the two) becomes Kon Gaon East; 'kongaon-west' gets its first position.
- Kalyan station is past the end of CA-314 Part A and in none of the three tenders; it keeps its March 2026 key plan point.

Line 5's Kalyan point (2025 file) is 14 m from Line 12's, and its APMC Kalyan point 30 m from Line 12's. In the 2025 files the two lines share both stations.

## Items that need your review

1. **Which plan to show.** Decided 2026-10-09 by the owner. Figures: MMRDA's press release of 28 May 2026 (34.21 km, 19 stations, Rs 18,130 Cr, the spur included). Names: Phase 1 Kapurbawdi to Dhamankar Naka, Phase 2 Dhamankar Naka to Durgadi, Phase 3 Durgadi to Kalyan, Line 5A the Bhoirwadi to Ulhasnagar spur. MMRDA calls Phase 3 and the spur together 'Phase 5A'. Phase 3 and the spur follow the tentative key plan of March 2026 (see Derived data); its tender was cancelled on 19 Aug 2026, so watch for a newer plan.
2. **Phase 1 opening date.** Decided 2026-10-09: show a countdown to 31 Dec 2026, labelled as a target. MMRDA's press release (28 May 2026) quotes the Chief Minister: open by the end of 2026; no exact date.
3. **Line 5A.** Decided 2026-10-09: the Bhoirwadi to Ulhasnagar spur is shown on the Line 5 page, not on its own page. It is inside MMRDA's Line 5 totals.
4. **Kongaon West.** Resolved 2026-11-05: the CA-318 tender names Kon Gaon West (ch. 20,805) and Kon Gaon East (ch. 21,921), with coordinates for both. West comes first from Rajnouli. MMRDA's press release order (Kon Gaon, Kongaon West) does not match; the tender drawings are used.
5. **Kapurbawdi.** Decided 2026-10-09: Line 5's station 1 and its interchange with Line 4. It is built under Line 4, so MMRDA does not count it in Line 5's 19 stations.

## Leads to verify

1. **Approval dates 2016 to 2018.** Wikipedia gives MMRDA approval on 19 Oct 2016, State Cabinet approval on 24 Oct 2017 and the foundation stone on 18 Dec 2018, citing The Hindu, Livemint and the Indian Express. Those articles were not read yet.
2. **More packages.** Done 2026-10-30: CA-166, CA-239, CA-242 and CA-246 now come from The Metro Rail Guy and MMRDA's AIIB notice (see the tables), with CA-159, CA-203, CA-219, CA-256, CA-303 and the two multi-modal integration contracts. Update 2026-12-30, from TenderKart: CA-239 awarded to IRCON (values differ), CA-242 cancelled, CA-303 price bids opened. Still open: CA-256 (TenderKart has a cancelled call of April 2024 and a second call of October 2024 with price bids opened, neither with a package number); the value and date of CA-246; and what became of the first call for Phase 2 and 3 civil bids of 11 Jul 2026 (not on the portal's Cancelled list under "Rajnouli" or "Durgadi").
3. **AIIB and OPEC Fund final loan amounts.** The OPEC Fund lists approval on 29 Apr 2024 and signing on 13 Oct 2025; GTAI lists an AIIB loan of USD 186.5 million. Neither page was read.
4. **The revised plan's Government Resolution (April 2026) and the Union notification of 28 August 2026.** Either may describe the route.
5. **Phase 3 and spur route.** Traced from the key plan posted by @Maha7Arindam (tender ID 2026_MMRDA_1283742_1, ref MMRDA/MMRP/L-5A/GC/CA293, first floated Sep 2025, cancelled 19 Aug 2026). A re-tender, or a new file on MMRDA's Metro Influence Zone page, would replace it. Update 2026-10-30: the civil tenders CA-318 and CA-314 (primary source 7) use the key plan's chainages, so the route still stands. Their drawings open for download on 5 Nov 2026 and can replace the traced route and the 2025 route through the tunnel. MMRDA's Metro Influence Zone page still has only the March 2025 file (checked 2026-10-30).
6. **Train render with "LINE 5" livery** (owner's lead of 2026-09-28, see Line 12 lead 6). Now relevant for Line 5. Not used until sourced.

## Not found

- Marathi names for Kapurbawdi, Durgadi Fort and Sahajanand Chowk.
- A trial-run start date or CMRS inspection date.
- A published route for the underground stretch at Bhiwandi. Not in OpenStreetMap, Wikipedia (a schematic only) or the news (checked 2026-10-09).
- A position for Kongaon West.

# Line 4 and Line 4A (Wadala-Thane-Kasarvadavali-Gaimukh)

Research started 2026-10-19. Data in `src/data/lines/line-4/`. Figures follow MMRDA's Line 4 page (primary source 1). Line 4A is kept in the same files, as Line 5A is in Line 5's. Shown at /line-4/ since 2026-10-19 (see MULTI-LINE-PLAN.md, step 8). The status values above apply.

## Primary sources

1. **MMRDA, Metro Line 4 project page.** Wadala to Kasarvadavali, 32.32 km, fully elevated, 30 stations (listed), Green Line, base cost Rs 14,549 Cr including taxes, 2031 ridership 12.13 lakh (PHPDT 33,417), travel time cut by 50% to 75%, connections (Eastern Express Highway, Central Railway, Monorail, Lines 2B, 5 and 6), and a progress table as of 31 Aug 2026 (piers 95%, U-girders 94%, deck slab 92%, other items 93% to 98%). Page last updated 19 Oct 2026. No depot, trains, phases or dates. MMRDA has no Line 4A page (the URL returns 404).
   https://mmrda.maharashtra.gov.in/en/projects/transport/metro-line-4/overview
   The Marathi page gives the Marathi station names, in the same order; Mulund Fire Station is फायर स्टेशन there.
   https://mmrda.maharashtra.gov.in/mr/projects/transport/metro-line-4/overview
2. **MMRDA, Line 4 alignment file (KML), uploaded March 2025.** On the Metro Influence Zone for NOC page. One corridor polygon from Bhakti Park to Gaimukh, Line 4A included, and 34 station points: the 30 on MMRDA's list, Suman Nagar and Amar Mahal Junction (dropped), and Line 4A's "Gownipada" and Gaimukh.
   https://mmrda.maharashtra.gov.in/en/division/metro-piu/metro-influence-zone-noc (file: https://mmrda.maharashtra.gov.in/sites/default/files/2025-03/line_4.kml)
3. **Detailed project report (updated), Wadala-Ghatkopar-Mulund-Thane-Kasarvadavali, DMRC for MMRDA, May 2016.** 32.322 km, 32 elevated stations with chainages from Bhakti Park, 1435 mm gauge, 25 kV AC, design speed 90 km/h, operating 80 km/h, twin U-girders, side platforms, depot near Kasarvadavali with stabling near Ghatkopar (30 ha), Rs 11,115 Cr at March 2016 prices, Rs 14,502 Cr by completion.
   https://mmrda.maharashtra.gov.in/sites/default/files/2021-10/Metro%20Line%204.pdf
4. **Detailed project report, extension of Line 4 from Kasarvadavali to Gaimukh, DMRC for MMRDA, October 2017.** 2.668 km, 2 elevated stations (Gowniwada ch. 32,807 m, Gaimukh ch. 34,090 m), depot near Gaimukh (23.1 ha), Rs 786 Cr at June 2017 prices, Rs 940 Cr by completion; 13,43,979 daily trips in 2031 for Wadala to Gaimukh.
   https://mmrda.maharashtra.gov.in/sites/default/files/2021-10/Metro%20Line%204A.pdf
5. **MMRDA release, "KfW approves loan of EUR 545 Million for Metro Line 4 and 4 A", 6 Nov 2021.** A development loan of EUR 345 million (EUR 255 million for trains and integrated ticketing, EUR 90 million for multimodal integration) and a promotional loan of EUR 200 million.
   https://www.mmrda.maharashtra.gov.in/sites/default/files/2021-12/news%20(20).pdf
6. **MMRDA, "Reminiscence of MMRDA's Monumental Achievements in 2023" (Feb 2024).** Lines 4 and 4A are 35.2 km together, civil works 65% at the end of 2023; in October 2023 the State approved the transfer of 174.01 ha at Mogharpada for Lines 4, 4A, 10 and 11, of which 41.5 ha is for the depot.
   https://mmrda.maharashtra.gov.in/sites/default/files/2024-02/reminiscence_of_mmrda_s_monumental_achievements_in_2023.pdf
7. **MMRDA, environmental report for the Mogharpada depot approach, spur line and Kavesar casting yard (May 2019).** Car shed 27.50 ha at Mogharpada; casting yard 7.72 ha at Kavesar.
   https://mmrda.maharashtra.gov.in/sites/default/files/2023-05/4.pdf
8. **MMRDA, minutes of the public consultation on Line 4A, 5 Feb 2020.** Not used for a fact yet.
   https://mmrda.maharashtra.gov.in/sites/default/files/2023-05/4a.pdf

## Secondary sources

| Outlet | Date | Used for | URL |
|---|---|---|---|
| The Metro Rail Guy | 7 Jun 2016 | MMRDA approved the project report on 3 Jun 2016 (not State approval) | https://themetrorailguy.com/2016/06/07/mmrda-approves-mumbais-32-32-km-wadala-kasaradavali-line/ |
| Free Press Journal (PressReader) | 28 Sep 2016 | State Cabinet approval of Metro 4 and 2B, 27 Sep 2016 | https://www.pressreader.com/india/the-free-press-journal/20160928/281655369560710 |
| The Metro Rail Guy | 13 Feb 2018 | CA-08 to CA-12: stretches, stations, lowest bids and estimates; awarded 3 Mar 2018 | https://themetrorailguy.com/2018/02/13/tata-reliance-lowest-bidders-for-mumbai-metros-line-4/ |
| Indian Infrastructure | 13 May 2018 | Reliance-Astaldi's three packages, Rs 1,584 Cr; opening then expected 2022 | https://indianinfrastructure.com/2018/05/13/rinfra-astaldi-to-construct-mumbai-metro-line-4/ |
| The Metro Rail Guy | Green Line page, updated 14 Sep 2025 | Line 4A civil contract CA-54 (J Kumar, Rs 342 Cr, Sep 2019), Line 4A approval (Dec 2018), the package list, Lines 10 and 11 | https://themetrorailguy.com/mumbai-metro-green-line-information-route-map-fares-timings-tenders-status-updates/ |
| The Metro Rail Guy | 3 Nov 2020 | L4-C02 rails: 9,800 t, estimate Rs 80.46 Cr, 15 months | https://themetrorailguy.com/2020/11/03/mmrda-invites-bids-for-mumbai-metro-line-4s-head-hardened-rails/ |
| The Metro Rail Guy | 9 Mar 2021 | CA-76 telecom tender, 133 weeks; KfW's EUR 545 million loan pays for the systems | https://themetrorailguy.com/2021/03/09/mmrda-invites-bids-for-mumbai-metro-line-4s-telecom-contract/ |
| The Metro Rail Guy | 19 Apr 2021 | CA-72 signalling and platform doors: bids of Alstom (Rs 443 Cr), Hitachi (568) and Siemens (599); floated April 2020, 137 weeks | https://themetrorailguy.com/2021/04/19/alstom-wins-mumbai-metro-line-4s-signaling-psd-contract/ |
| The Metro Rail Guy | 30 May 2021 | L4-C01 depot tender (Aug 2020, Rs 596.60 Cr, 36 months) cancelled | https://themetrorailguy.com/2021/05/30/mmrda-cancels-mumbai-metros-tender-for-mogharpada-depot/ |
| The Metro Rail Guy | 14 Feb 2023 | CA-150 rails: JSPL only compliant bidder, Rs 110.32 Cr | https://themetrorailguy.com/2023/02/14/jindal-wins-mumbai-metro-line-4s-head-hardened-rails-contract/ |
| The Metro Rail Guy | 7 Apr 2023 (updated 26 Sep 2023) | CA-160 depot: estimate Rs 711.34 Cr, bids of SEW-VSE (905.77) and NCC (944.25), letter of award 26 Sep 2023 | https://themetrorailguy.com/2023/04/07/sew-vse-jv-wins-mumbai-metro-line-4-mogharpada-depots-work/ |
| The Metro Rail Guy | 10 Jun 2023 (updated 26 Sep 2023) | CA-161 track, Mulund Fire Station to Gaimukh: five bids, Apurvakriti Rs 121.56 Cr, awarded 26 Sep 2023 | https://themetrorailguy.com/2023/06/10/apurvakriti-wins-mumbai-metro-line-4s-track-work-contract-ca-161/ |
| The Metro Rail Guy | 18 Oct 2023 (updated 13 Feb 2024) | CA-202 rails (estimate Rs 78.09 Cr): JSPL only bidder; cancelled | https://themetrorailguy.com/2023/10/18/mumbai-metro-line-4-4a-5-9-jspl-only-bidder-for-head-hardened-rails/ |
| Construction World | 18 Dec 2023 | Suman Nagar and Amar Mahal Junction dropped; 30 stations; Siddharth Colony to connect with Line 2B | https://www.constructionworld.in/transport-infrastructure/metro-rail-and-railways-infrastructure/suman-nagar-amar-mahal-metro-stations-dropped-for-space-cost-reasons/48209 |
| The Metro Rail Guy | 8 Feb 2024 | CA-194 finishing, 7 stations: estimate Rs 198.19 Cr, Eagle Infra lowest at Rs 245.64 Cr | https://themetrorailguy.com/2024/02/08/eagle-infra-wins-mumbai-metro-line-4-stations-finishing-contract-ca-194/ |
| The Metro Rail Guy | 29 Feb 2024 | CA-222 finishing, 7 stations: estimate Rs 200.83 Cr, Godrej & Boyce lowest at Rs 251.02 Cr | https://themetrorailguy.com/2024/02/29/godrej-wins-mumbai-metro-line-4-stations-finishing-peb-contract-ca-222/ |
| The Metro Rail Guy | 15 Feb 2025 | CA-234: L&T with Alstom lowest, 14 Feb 2025; 39 six-car trains; estimate Rs 4,297.49 Cr | https://themetrorailguy.com/2025/02/15/lt-alstom-win-mumbai-metro-line-4s-rolling-stock-signaling-contract-ca-234/ |
| The Metro Rail Guy | 16 Feb 2025 | CA-236 power and E&M (Package 2): estimate Rs 1,212 Cr; IRCON-Jakson Rs 1,526 Cr, L&T Rs 1,646 Cr | https://themetrorailguy.com/2025/02/16/ircon-jakson-jv-wins-mumbai-metro-line-4s-power-supply-em-contract-ca-236/ |
| Metro Rail News | 17 Jun 2025 | Mogharpada depot layout | https://metrorailnews.in/174-hectares-of-land-acquired-for-mogarpada-depot/ |
| Free Press Journal | 5 Jul 2025 | Tender to transport the cars of Lines 4 and 4A: Rs 8.28 Cr, 24 months, bids due 30 Jul 2025 | https://www.freepressjournal.in/mumbai/mmrda-floats-tender-to-transport-metro-cars-for-lines-4-4a-paving-way-for-trial-runs |
| Metro Rail News | 18 Aug 2025 | CA-237 fare collection: Aurionpro, Rs 250 Cr | https://metrorailnews.in/?p=74861 |
| Metro Rail News | 22 Aug 2025 | CA-168 track: bids of L&T (Rs 188.5 Cr), Rahee (195.4), IRCON (201.7); letter of acceptance 21 Aug 2025; 720 days | https://metrorailnews.in/?p=74912 |
| Metro Rail News | 5 Sep 2025 | Multi-modal integration at 16 stations: NA Construction, letter of acceptance 3 Sep 2025, estimate Rs 140.2 Cr, 540 days | https://metrorailnews.in/?p=75071 |
| Metro Rail News | 20 Sep 2025 | CA-234: estimate Rs 4,279.49 Cr; bids of L&T (Rs 4,788 Cr) and NCC (5,115); letter of acceptance after 19 Sep 2025. Also CA-237: Aurionpro Rs 249.9 Cr, MSI Global 256.1 (https://metrorailnews.in/?p=75308) | https://metrorailnews.in/?p=75305 |
| Free Press Journal | 22 Sep 2025 | First trial run, Gaimukh to Vijay Garden (4.4 km); three opening stretches and targets; Rs 949 Cr for Line 4A; trains start with six cars, platforms for eight | https://www.freepressjournal.in/mumbai/thane-enters-metro-era-trial-run-of-line-4-and-4a-marks-historic-milestone-in-mumbais-transit-future |
| Metro Rail News | 25 Sep 2025 | CA-290 finishing tender, 6 stations Gandhi Nagar to Sonapur, 2025_MMRDA_1220864_1, closes 13 Oct 2025 | https://metrorailnews.in/?p=75690 |
| Construction World (from Mid-day) | 26 Sep 2025 | Targets December 2025 and April 2026 (passed); trial trains borrowed from the Yellow Line | https://www.constructionworld.in/transport-infrastructure/metro-rail-and-railways-infrastructure/phase-1-of-thane--wadala-metro-line-4-to-open-by-december-2025/79274 |
| Metro Rail News | 29 Oct 2025 | CA-298 tender 2025_MMRDA_1218677_1, Package 2, about Rs 1,155 Cr, three bids opened 24 Oct 2025 | https://metrorailnews.in/?p=76174 |
| L&T | 24 Dec 2025 | CA-298 power and traction, Bhakti Park to Cadbury Junction | https://www.lntecc.com/news-room/press-releases/l-t-wins-significant-order-for-its-transportation-infrastructure-business-dec-2025/ |
| Metro Rail News | 22 Jan 2026 | CA-298: L&T Rs 1,260 Cr, IRCON Rs 1,410 Cr; 2,556 days; letter of acceptance | https://metrorailnews.in/?p=77180 |
| News On AIR | 15 Feb 2026 | Mulund parapet collapse, 14 Feb 2026: one dead, three hurt; penalties; suspension | https://www.newsonair.gov.in/metro-parapet-section-collapse-in-mulund-cm-eknath-shinde-orders-suspension-of-executive-engineer |
| Free Press Journal | 26 Mar 2026 | MMRDA's inquiry findings on the Mulund collapse; consultants ended 18 Feb 2026; work cut back to safety work | https://www.freepressjournal.in/mumbai/mumbai-news-mmrda-blames-contractor-negligence-for-fatal-metro-line-4-slab-collapse-incident |
| Free Press Journal | 22 Aug 2026 | CMRS inspected the Gaimukh pit line; 8 stations named for the first stretch; target around Diwali or end of 2026 | https://www.freepressjournal.in/mumbai/mumbai-infra-update-metro-4-pit-line-clears-cmrs-inspection-mmrda-awaits-safety-report-ahead-of-diwali-launch |
| Swarajya | 30 Aug 2026 | Gaimukh pit line layout; six rakes for the first stretch | https://swarajyamag.com/news-brief/thanes-metro-4-gaimukh-cadbury-metro-stretch-inches-towards-launch-with-rolling-stock-safety-clearance |
| Free Press Journal | 10 Sep 2026 | Trial runs resumed; RDSO certification 2 Jun 2026; no opening date | https://www.freepressjournal.in/mumbai/thane-metro-4-4a-trial-runs-resume-as-gaimukh-cadbury-stretch-moves-closer-to-launch |
| Metro Rail Today | undated (2026) | Univastu India, Rs 391.76 Cr E&M subcontract from L&T on CA-298 | https://metrorailtoday.com/news/univastu-india-bags-39176-crore-em-contract-for-mumbai-metro-line-4-4a |
| Metro Rail News | 14 Oct 2026 | First Alstom train unveiled at Sri City | https://metrorailnews.in/alstom-rolls-out-first-driverless-metropolis-trainset-for-mumbai-metro-lines-4-and-4a/ |
| Railway Gazette | 19 Oct 2026 | Same; L&T holds the integrated systems contract and the power and track packages | https://www.railwaygazette.com/india/2026/10/19/mumbai-metro-line-4-4a-train-rolled-out-in-record-time/ |
| PSU Watch (PTI interview) | 14 Oct 2026 | Champak Panda, Alstom India: first train ships by end of November, reaches Mumbai in the first or second week of December; RDSO and CMRS tests; signalling done; MMRDA to open with Line 2 and Line 7 trains; Alstom's passenger-service milestone August 2027 | https://psuwatch.com/newsupdates/alstom-to-deliver-first-metro-line-4-train-in-mumbai-by-december-official |
| Rajendra B. Aklekar (blog) | 16 Oct 2026 | GoA4 driverless, Urbalis Forward CBTC; trains kept at Mandale (20) and Kasheli (19), control centre at Mandale, backup at Mogharpada, "no dedicated depot yet" (conflicts with Mogharpada; graded conflicting). Its nine photos carry no credit or licence and are not used. Supplied by the owner, 2026-10-19 | https://rajendrabaklekar.in/2026/10/16/here-are-the-metro-trains-for-mumbais-lbs-road/ |
| Alstom India on X | Oct 2026 | Supplied by the owner, 2026-10-19; could not be read (X needs sign-in) | https://x.com/AlstomIndia/status/2110453455399825467 |
| Alstom (the maker), press release | 14 Oct 2026 | First of 39 Metropolis trains unveiled at Sri City, built in 14 months; designed in Bengaluru, propulsion from Coimbatore, bogies from Savli; 90 km/h safe speed, 80 km/h operating; cooling, wheelchair access, bicycle racks; green and blue identity; five years of maintenance to L&T. Its HD photo of car D4P001 is the Line 4 train picture, credited to Alstom (owner's request, 2026-10-19) | https://www.alstom.com/press-releases-news/2026/10/alstom-unveils-its-first-trainset-mumbai-metro-line-4-4a |
| Rajendra B. Aklekar (@rajtoday) on X | 16 Oct 2026 | "First look" post with 4 photos of the first train; no credit or reuse terms, so not used | https://x.com/rajtoday/status/2111073265640968263 |
| Saurabh Raut (@saurabh5620) on X | 29 Oct 2026 | Reply to the owner: Mandale for Line 4 trains; the Alstom trains are received at Mandale first, then at Kasheli, and move to Mogharpada when it is ready. Supports the Mandale and Kasheli report and adds the order. Lead, graded reported. Supplied by the owner, 2026-10-29 | https://x.com/saurabh5620/status/2115699483623497754 |

## Derived data

`scripts/build-alignment-line4.py` derives the centre line from the corridor polygon in primary source 2, as for Line 5: the two tips (south of Bhakti Park and past Gaimukh), then the line midway between the two long sides. It then starts the line at Bhakti Park station, cutting the 492 m of polygon south of it (the end of line), so along_m counts from the first station. The result is 34.89 km. All 34 station points lie within 19 m of it and fall in MMRDA's order, so the line is graded verified. It is split 450 m past Kasarvadavali, where the project reports end Line 4 and start Line 4A: Line 4 31.94 km from Bhakti Park (MMRDA: 32.32 km, which may count the end of line), Line 4A 2.95 km (2.88 reported; 2.668 in the 2017 report).

Check: along_m is within 100 m of the 2016 report's chainage at every Line 4 station (rebuilt 2026-10-19). Gaimukh is 357 m ahead, so Line 4A's route or its last station has moved since 2017.

Kapurbawdi: MMRDA's Line 4 point is 74 m from the OpenStreetMap point that Line 5 uses for the same station.

## Items that need your review

Decided by the owner on 2026-10-19 (all as proposed):

1. **Countdown.** To 31 Dec 2026 for the first stretch, labelled as a reported target. MMRDA has announced no date; news reports say MMRDA aims for "around Diwali or by the end of 2026".
2. **Line 4A on the Line 4 page**, as for Line 5A. MMRDA has no Line 4A page; its 2023 review treats the two together.
3. **Phases.** MMRDA names none. The data uses the three opening stretches reported in September 2025 (Gaimukh to Cadbury Junction, then to Gandhi Nagar, then to Wadala).
4. **First stretch: 8 or 10 stations.** Manpada and Gowniwada are on the stretch but left out of the August 2026 report. Both are shown as built, graded conflicting.
5. **The Mulund collapse (14 Feb 2026)** is shown under Progress, from project.json `incidents`, with its sources.

## Leads to verify

1. **Foundation stone, 24 Dec 2016**, by the Prime Minister with Line 2B (several news sites; none read).
2. **Tender search, 31 Oct 2026** (method as for Lines 5 and 6). MMRDA's tender archive has no Line 4 notice (searched: Line 4, Wadala, Kasarvadavali, Gaimukh, Mogharpada, Ghatkopar, Mulund, Thane, Kapurbawdi, Bhakti, CA-234, CA-298 and others), and MMRDA's 19 active notices on mahatenders have none, so all 27 packages in tenders.json come from trade press and are graded reported. Update 2026-12-30, from TenderKart: CA-194, CA-222, CA-243 and CA-257 awarded, CA-290 cancelled; CA-236 is not there. The multi-modal integration works are four packages of 8 stations, not one of 16: Metro Rail News's contract (estimate Rs 140.2 Cr) matches Package 3. Open: (a) the award values of CA-243 and CA-257, and the award dates of CA-222, CA-243 and CA-257; (b) the result of CA-302 and CA-310, two 2026 finishing tenders (added 2026-12-30 from TenderKart), and two 2026 maintenance tenders, seen only in aggregator excerpts (contractors.json excluded_claims); (c) whether CA-236 was cancelled before CA-298 (both "Package 2"); (d) the portal's Results of Tenders list, which needs the owner to type a CAPTCHA, may answer (a) and (b) (keywords: Wadala, Kasarvadavali, Gaimukh, Mulund, Bhandup).
3. **KfW notices.** KfW pays for the systems (CA-234 design and build, CA-237, multimodal integration). Its notices (CA-237 is KfW511103, seen in a German trade agency listing) could give verified dates and values.
4. **Which station meets which line.** Checked 2026-10-19. Found: the Monorail at Bhakti Park (2016 project report: opposite Bhakti Park Monorail station; 155 m apart in MMRDA's files, verified); Line 6 at Gandhi Nagar (MMRDA's Line 6 page; Line 6's side is Kanjur Marg (W); 161 m apart, verified); Line 2B at Siddharth Colony (Construction World, reported; 635 m from Line 2B's EEH station in MMRDA's files); Line 11 at Anik Nagar Bus Depot (The Metro Rail Guy, proposed); the Thane Integral Ring Metro's Dongripada, 186 m from Dongari Pada on the ring line's official map file (reported; neither project calls it an interchange); Line 10 at Gaimukh (approved). Still open: the Central Railway, which MMRDA names without a station, and MMRDA's Line 11 and Line 10 pages (both URLs return 404).
5. **Mogharpada depot progress.** CA-160: SEW-VSE's bid was Rs 905.77 Cr and the letter of award came on 26 Sep 2023 (The Metro Rail Guy); a negotiated value was not found.
6. **Line 4A cost, Rs 949 Cr**, from an MMRDA document.

## Not found

- An MMRDA page or press release for Line 4A.
- An opening date, CMRS approval, fares or timetable.
- Marathi names for Gowniwada and Gaimukh.

# Line 12A (Manpada-Katai Naka to Taloja via Kalyan Phata)

Research started 2026-10-28. Data in `src/data/lines/line-12a/`. Shown at /line-12a/ since 2026-10-28 (owner: "Now we would need Line 12 A tracker also"). Line 12A is a separate project from Line 12; its figures stay out of Line 12's. The status values above apply.

## Primary sources

MMRDA has published no Line 12A project page (the URL returns 404), report or alignment file (checked 2026-10-28). Its Metro Influence Zone for NOC page lists route files for 11 lines, not 12A.

1. **MMRDA on X, 31 Oct 2026.** Approval post with a route map: twelve stations, Manpada, Katai Naka, Desai Naka, Padle, Kalyan Phata, Gotheghar, Dahisar Mori, Dahisar Gaon, Kiravali, Rohinjan, Khutali, Amandoot. No Growth Centre. Interchanges at Katai Naka (Line 12, bullet train connector), between Katai Naka and Kalyan Phata (Line 14) and at Amandoot (Navi Mumbai Metro Line 1). Used for the station list, order, end and interchanges (verified). Reader tip from the owner, 2026-11-17. https://x.com/MMRDAOfficial/status/2116486575437869115
2. **MMMOCL on X, 28 Oct 2026.** Same approval: 18.40 km, 12 stations, the same interchanges, Amandoot named. https://x.com/MMMOCL_Official/status/2115474295317283326

Other facts are graded reported at best.

## Secondary sources

| Outlet | Date | Used for | URL |
|---|---|---|---|
| Swarajya | 20 Feb 2026 | Announcement: 18.4 km, Manpada to Khutari, a project report prepared, via Kalyan-Shilphata Road and NH 48, 10 to 12 stations, a possible spur to the Thane bullet train station, track shared with Line 14 | https://swarajyamag.com/news-brief/mumbais-metro-web-grows-wider-new-18km-corridor-to-link-kalyan-dombivli-with-navi-mumbai |
| Free Press Journal | 20 Feb 2026 | Administrative approval Rs 8,414.53 cr; joins Line 12 near Khutari before Amandoot; about 10.5 km already under construction; Line 14 shares Katai Naka to Kalyan Phata; Nilje depot link; twin U-girders on single piers; Kalyan Phata to Rajnoli double-decker (19.40 km, Rs 5,909.21 cr) | https://www.freepressjournal.in/mumbai/metro-12a-extension-approved-at-8414-cr-to-boost-kalyan-connectivity |
| Metro Rail News | 21 Feb 2026 | Same announcement | https://metrorailnews.in/mumbai-metro-line-12-extension/ |
| Newsband | Feb 2026 | Same announcement, station names | https://www.newsband.in/article_detail/kalyantaloja-metro-12a-corridor-gets-state-approval |
| Newsband | Oct 2026 | 12 station names, integrated elevated roads, funding (MMRDA, State interest-free subordinate loans, financial institutions) | https://www.newsband.in/article_detail/state-approves-metro-12a-and-integrated-double-decker-corridor |
| Loksatta (Marathi) | 27 Oct 2026 | 12 station names in Marathi (its list has Growth Centre and ends at Khutari Gaon; MMRDA's map has no Growth Centre and ends at Amandoot), 18.4 km including the car shed link | https://www.loksatta.com/thane/kalyan-shilphata-metro-12a-project-approved-traffic-relief-rub-99-6216027/ |
| Financial Express (PTI) | 28 Oct 2026 | Cabinet Infrastructure Committee, 27 Oct 2026: Rs 13,856.37 cr, 3.5-year deadline, MMRDA implements, interchanges, 4.74 lakh riders, 40 to 50% shorter, land transfer | https://www.financialexpress.com/business/infrastructure-mumbai-metro-line-12ars-13856-crore-project-to-connectkalyan-dombivli-navi-mumbai-andcut-travel-time-by-50-4371131/ |
| Metro Rail News | 28 Oct 2026 | Same approval; no start date for the deadline | https://metrorailnews.in/mumbai-metro-line-12a-approved-3-5-year-deadline/ |
| Times of India | 28 Oct 2026 | Same approval; 15.62 km of flyovers (6.93 km four-lane, 8.69 km six-lane) | https://timesofindia.indiatimes.com/city/mumbai/mumbais-13856-crore-metro-line-12a-project-gets-cabinet-approval-with-an-18-4-km-elevated-corridor-connecting-manpada-katai-naka-to-taloja-via-kalyan-phata-heres-a-look-at-the-route-12-elevated-stations-integrated-road-flyovers-and-expected-connectivity-benefits/photostory/135260632.cms |

Not used: Thane Real Estate News and Native Planet (22 and 21 Feb 2026) repeat the February reports.

## Derived data

The route and seven station points are the site's own indicative drawing (owner's decision, 2026-10-28), built by `scripts/build-alignment-line12a.py`:

- Manpada and Amandoot take Line 12's station points from MMRDA's approved alignment of 20 Mar 2025. No source says whether Line 12A uses the same stations.
- Katai Naka (Katai Gao Toll Plaza, node 1712272441), Desai Naka (node 10717689044), Padle Gaon (bus stop, node 10247438117), Kalyan Phata (node 344399096) and Rohinjan (bus stop, node 13703628282) take their OpenStreetMap point, moved onto the road with OSRM's nearest service.
- The route is OSRM's road route through those seven points: 17.07 km from Manpada to Amandoot (rebuilt 2026-11-17; it ended at Rohinjan before).
- Gotheghar Gaon, Dahisar Mori, Dahisar Gaon, Kiravali Gaon and Khutari Gaon have no point. OpenStreetMap, Nominatim and GeoNames do not name them, and Esri's imagery labels do not show them (checked 2026-10-28). The schematic spaces them evenly between placed neighbours.
- Growth Centre was dropped on 2026-11-17: it is on Loksatta's list but not on MMRDA's map. Its old page redirects to the station list.

Every point is graded unverified. Replace them when MMRDA publishes an alignment file.

## Items that need your review

1. **Countdown.** The State set a deadline of three and a half years; no source gives its start. The site counts from the approval of 27 Oct 2026, to 27 Apr 2030, labelled as reported. Keep it, or hide the countdown until a date is announced?
2. **Line 12 and 12A at Manpada and Katai Naka.** Line 12A starts at Manpada (a Line 12 station), but the interchange with Line 12 is reported at Katai Naka. MMRDA's Line 12 trackwork tender CA-316 also shows a Katai Naka station after Manpada (Line 12 leads, item 1). Whether Line 12 itself now runs through Katai Naka is not published.
3. **The 10.5 km under construction.** Free Press Journal (Feb 2026) says about 10.5 km of the 18.4 km was already under construction. No source says which part.
4. **Station positions.** Five stations have no position. Photos or local knowledge of where Gotheghar, Dahisar Mori, Dahisar Gaon, Kiravali and Khutari sit on the Mumbra-Panvel road would place them (still graded unverified until MMRDA publishes).

## Not found

- An MMRDA page, press release, project report or alignment file for Line 12A.
- A tender, a depot plan beyond the Nilje link, a colour, or a start date for the deadline.

# Line 2B (D N Nagar-Bandra-Kurla-Chembur-Mandale)

Research of 2026-10-30 for `src/data/lines/line-2b/`. Line 2B is the first line on the site with stretches open to riders, so it uses opening mode (`stages.sections[].service`).

## Primary sources

| Source | Checked | Used for |
|---|---|---|
| MMRDA, Metro Line 2B page (`/en/projects/transport/metro-line-2b/overview`), last updated 27 Oct 2026 | 2026-10-30 (progress as of 31 Aug 2026) | Length 23.643 km, 20 stations listed (its table says 19), Yellow, Rs 10,986 crore, 10.5 lakh riders in 2031 (PHPDT 38,509), Mandale depot 31.4 ha, connections, Phase I open 7 Apr 2026 (5.5 km, 5 stations), Phase IA open 13 Aug 2026 (0.29 km, 1 station), progress table |
| MMRDA, Metro Line 2B page in Marathi | 2026-10-30 | Marathi station names |
| MMRDA alignment file `line_2b.kml` (Metro Influence Zone NOC page, March 2025) | 2026-10-30 | Route line and 21 station points (the 20 listed and Kurla Terminus) |

MMRDA's site fails a certificate check in some tools; Python's standard library fetches it with normal verification.

## Secondary sources

| Source | Date | Used for |
|---|---|---|
| Indian Infrastructure | 14 May 2016 | MMRDA approves the draft plan: 23.6 km, 22 stations, Rs 109.7 billion, ADB funding, end-2019 target |
| Free Press Journal (PressReader) | 28 Sep 2016 | State Cabinet approval with Line 4, 27 Sep 2016 |
| The Metro Rail Guy | 24 Dec 2016 | Foundation stone by the Prime Minister |
| The Metro Rail Guy | 18 Feb 2018 | CA-04B (Simplex, 20 Dec 2017), CA-06 (RCC-MBZ) and CA-07 (Neeraj-Guan) bids and awards; Kurla Terminus in CA-06 |
| The Metro Rail Guy | 27 Jan 2020 | CA-07 to NCC in April 2019; first U-girders |
| The Metro Rail Guy | Oct and Nov 2020 | Mandale depot balance works (L2B-C103) to Ahluwalia, Rs 530.32 crore; 72 eight-car trains |
| The Metro Rail Guy | 24 Nov 2020, 28 May 2021 | Terminations of January 2020; L2B-C101 to J Kumar, Rs 1,307.88 crore |
| The Metro Rail Guy | 24 Apr 2023 | L2B-C102 to NCC, letter of award 6 Apr 2023 (maybe 2022) |
| Construction World | 21 Sep 2023 | Extension to Cheetah Camp, about 1 km, Rs 205 crore |
| The Metro Rail Guy | 31 Jul 2024 | CA-249 E&M works to Colossus; CA-250 and CA-251 to Johnson Lifts |
| Indian Infrastructure | 17 Apr 2025 | Trial runs from 16 Apr 2025 |
| Oneindia | 17 Apr 2025 | Interchange stations |
| Indian Infrastructure | 11 Sep 2025 | Safety commissioner's final inspection begins |
| Swarajya (Hindustan Times) | 15 Oct 2025 | BEML six-car trains; earlier targets; October 2022 original date |
| Free Press Journal | 7 Apr 2026 | Opening: timings, frequency, 209 trips, fares Rs 10 to Rs 20 |
| FS Engineering press release | 17 Apr 2026 | Project management consultant (with Ayesa and CEG); full station names on Phase I |
| Free Press Journal | 25 Apr 2026 | About 300 riders a day; next stretch Diamond Garden to Saraswat Nagar due 2027 |
| Business Today, Free Press Journal | 13 Aug 2026 | Chembur opens at 5 pm; 200 m to Chembur station, 100 m to the Monorail |

## Derived data

- `scripts/build-alignment-line2b.py` derives the centre line from MMRDA's corridor polygon. The halfway-round pairing of the Line 4 script drifts here (the two sides differ by about 3 km), so the tips are set at the northernmost and easternmost points and each point on one side pairs with the nearest point on the other. All 21 station points are within 23 m of the line and in MMRDA's order. Distances count from ESIC Nagar; the line from D N Nagar to ESIC Nagar (1.35 km) is not drawn.
- The hub's network map (`build-network-geometry.py`) still draws Line 2B through the station points; it could use this line instead.

## Items that need your review

1. **Countdown.** The site counts to 31 Dec 2027 for "Diamond Garden to Saraswat Nagar, 2027" (Free Press Journal, Apr 2026), labelled a reported target with no month.
2. **Hub chapter.** Done 2026-10-30: the owner's own photo of the Shunya bridge pylon (24 May 2026) is Line 2B's cover tile and chapter art.
3. **Trains.** Trains section added 2026-11-10 (owner): six-car BEML trains (Swarajya, Oct 2025) from MMRDA's order MRS1, 378 cars for Rs 3,015 crore, which Free Press Journal (29 May 2019) gives for Lines 2A, 2B and 7; The Metro Rail Guy (23 Nov 2020) gives the order and its two additions (126 and 72 cars, 576 in all) for Lines 2A and 7 and does not name 2B. The number of trains on Line 2B is not found.
4. **Riders.** "About 300 a day" (Free Press Journal, citing Loksatta, Apr 2026) seems very low; shown as reported, in the riders answer only.
5. **Kurla Terminus.** Graded reported as dropped; the reason (an airport approach funnel) is from a property site only.
6. **National College.** InfraUnfiltered's video of 21 Jul 2026 (969MlryaIKg) lists "National College Metro Station Cancellation" in its description. MMRDA's list (checked 30 Oct 2026) still has the station. Not changed; find a news or MMRDA source.
7. **Phase names.** InfraUnfiltered's videos and an X post (@Hrishix_, Oct 2026) call D N Nagar (ESIC Nagar) to Saraswat Nagar "phase 2" and Saraswat Nagar to Chembur "phase 3". MMRDA names only Phases I and IA, so the site keeps one section, Chembur to D N Nagar. Free Press Journal (Apr 2026) instead names Diamond Garden to Saraswat Nagar as the next stretch.

## Not found

- MMRDA's project report for Line 2B, and design values (gauge, traction, speed).
- A revised cost, a loan agreement, the train order, the track (CA-273), power and signalling contracts.
- An MMRDA date for the rest of the line.

# Line 6 (Swami Samarth Nagar-Jogeshwari-Powai-Vikhroli)

Research of 2026-10-30 for `src/data/lines/line-6/`, including the tender search done for Line 5 (MMRDA tender archive, MMRDA's active list on mahatenders.gov.in, trade press). No stretch is open; the line is one section, as MMRDA names no phases.

## Primary sources

| Source | Checked | Used for |
|---|---|---|
| MMRDA, Metro Line 6 page (`/en/projects/transport/metro-line-6/overview`), last updated 30 Oct 2026 | 2026-10-30 (progress as of 31 Aug 2026) | 15.31 km, 13 stations, fully elevated, Rs 6,716 crore, 7.69 lakh riders in 2031 (PHPDT 29,658), Kanjurmarg depot 15.02 ha, interchanges, 2.58 km road flyover with BMC, 30 to 45 minutes saved, car size, progress table |
| MMRDA, Metro Line 6 page in Marathi | 2026-10-30 | Marathi station names (12 of 13) |
| MMRDA alignment file `line-6.kml` (Metro Influence Zone NOC page, March 2025) | 2026-10-30 | Route line and the 13 station points |
| MMRDA tender archive (`/en/tenders/tender-notices/archive?title=Line+6`) | 2026-10-30 | CA-130 train tender (notice 13 Jun 2023, cancelled 18 Oct 2023), signalling tender (notice 28 Apr 2023), CA-232 and CA-233 notices and corrigenda (2024), CA-232 maintenance 15 years (corrigendum 1, Feb 2024) then 5 years (corrigendum 9, 30 Sep 2024) |
| mahatenders.gov.in, MMRDA's active tenders | 2026-10-30 | Foot over bridges at Vikhroli and Jogeshwari Line 6 stations, tender 2026_MMRDA_1345405_1, published 17 Oct 2026, closes 12 Nov 2026 |

## Secondary sources

| Source | Date | Used for |
|---|---|---|
| The Metro Rail Guy, Pink Line page | updated 14 Sep 2025 | Pink Line name, DMRC report Dec 2016, state approval 24 Oct 2017, package list, Rs 6,672 crore, 15.18 km, gauge, power, speeds, end-2026 target |
| The Metro Rail Guy | 3 Oct 2020 | BC-01R1 (J Kumar, Rs 444.98 crore, 13 Feb 2019, 4.771 km, 3 stations); BC-03 (J Kumar-CRTG, 6.079 km) |
| The Metro Rail Guy | 17 Mar 2021 | BC-02R (MBZ-EIIL, Rs 372.22 crore, Sep 2018, 30 months); first U girders 2020 |
| The Metro Rail Guy | 5 Feb 2024 (update 12 Mar 2024) | CA-209 depot to Sam India, Rs 547.45 crore; Ahluwalia Rs 608.28 crore; estimate Rs 508.57 crore |
| The Metro Rail Guy | 4 Feb 2025 | Station finishing CA-264, CA-265, CA-266, notice to proceed 1 Feb 2025, 24 months |
| The Metro Rail Guy | 29 Mar 2025 (updates Jun, Aug 2025) | CA-232: Titagarh lowest, award to NCC Rs 2,269.66 crore, estimate Rs 2,064.63 crore, NDB loan USD 241 million, 18 six-car trains, 52 and 104 week schedule |
| NBM&CW | 14 Jul 2025 | NCC receives the CA-232 letter of acceptance, about Rs 2,269 crore |
| NBM&CW | Jul 2025 | CA-233 to IRCON, Rs 642.44 crore, letter of acceptance 18 Jul 2025 |
| The Week (PTI) | 4 Aug 2025 | NCC's Rs 1,598.55 crore train order to Titagarh, 108 coaches |
| Machinist | Jan 2026 | ABB traction for the 18 Line 6 trains |
| Free Press Journal (Hindustan Times) | 21 Jan 2026 | Open in the second half of 2026 without the Kanjurmarg depot; elevated pit lines beside the EEH; overhauls at Mandale |
| Lokshahi | 4 Aug 2026 | Target 2027; about 88% complete; depot land history (collector 19 Apr 2023, status quo 24 Oct 2024, proposal to DPIIT) |
| Free Press Journal | 1 Sep 2026 | Elevated pit line at the Vikhroli end; salt pan land still pending with the Union government |
| Free Press Journal | 11 Nov 2026 | Pahadi Goregaon car shed (the fallback for Kanjurmarg, owner's note) dropped; pit line; may share Line 4's maintenance works (MMRDA official) | https://www.freepressjournal.in/mumbai/mmrda-scraps-uttan-dongri-and-pahadi-goregaon-car-shed-plans-12000-trees-to-be-spared |

## Derived data

- `scripts/build-alignment-line6.py` derives the centre line from MMRDA's corridor polygon, as for Line 2B, with the tips at the westernmost and easternmost points. All 13 station points are in MMRDA's order and within 27 m of the line (IIT Powai 27 m, Vikhroli (EEH) 26 m, the rest 21 m or less), so the stop is 30 m, not 25. Distances count from Swami Samarth Nagar; the 833 m west of it is not drawn.
- Kanjur Marg (W) and Line 4's Gandhi Nagar are linked as one site (`same_site_as`, 161 m apart in MMRDA's files).

## Items that need your review

1. **Countdown.** The site counts to 31 Dec 2027 for "by 2027" (Lokshahi, Aug 2026), labelled a reported target with no month. The earlier target, second half of 2026, has passed.
2. **Hub chapter.** Not added: the hub's cover and chapters need key art, and no Line 6 photo exists. Line 6 shows on the hub's network map, linked to its page. A ground or drone photo (owner's own, or with permission) would add the chapter.
3. **Train image.** Titagarh's render (car D6A001) is on the Line 5 page, graded unverified, and may show Line 6. Not shown on Line 6; the Trains section shows the generic drawing with a link to Titagarh's page.
4. **CA-232 maintenance.** MMRDA's own notices say 15 years (Feb 2024) and then 5 years (Sep 2024) after the 2-year defect period; The Metro Rail Guy says 15. Graded conflicting.
5. **CA-233 value.** Rs 642.44 crore (NBM, Metro Rail News) against Rs 668.15 crore (The Metro Rail Guy). Graded conflicting.
6. **Mahakali Caves in Marathi.** MMRDA's Marathi page gives "महाकाली काव", which looks cut short; name_mr is null until a source gives the full name.
7. **Line colour.** Pink is from The Metro Rail Guy (reported); MMRDA's page names no colour.

## Not found

- MMRDA's project report for Line 6 and its design values.
- The BC-03 contract value; the track packages (CT-38, MT-08, MT-09R, MT-13) and AFC (CA-238) were seen only in a list, not read. TenderKart (2026-12-30) has three fare collection calls: 2023 and 2024 cancelled, 2026 is CA-307; none shows the number CA-238.
- Any report that the first Line 6 train has been built or delivered.
- An MMRDA date for the opening.

# Line 7A (Andheri (E)-Gundavali to the airport, CSIA)

Research of 2026-10-30 for `src/data/lines/line-7a/`, with the tender search. 7A is Line 7's extension; MMRDA covers it on one page with Line 9. No stretch is open; one section.

## Primary sources

| Source | Checked | Used for |
|---|---|---|
| MMRDA, "Metro Line - 9 & 7A" page (`/en/projects/transport/metro-line-9/overview`) | 2026-10-30 (progress as of 31 Aug 2026) | 2 stations (Airport Colony elevated, CSIA underground), 2.195 km underground, Rs 6,607 crore and 11.12 lakh riders for both lines, car size, the progress table headed "Metro Line 7A" |
| MMRDA, the same page in Marathi | 2026-10-30 | Marathi station names |
| MMRDA alignment file `line_7a_1_3.kmz` (Metro Influence Zone NOC page, March 2025) | 2026-10-30 | A CAD drawing: the two tracks ("Horiz Linear" layer, 3.52 km from Gundavali) and both station points |
| MMRDA tender archive (`?title=7A`) | 2026-10-30 | Sewer diversion notice (2 Dec 2021), CRZ clearance consultant notice for Lines 9 and 7A (28 Sep 2022) |
| MMRDA, Line 7 page | 2026-10-29 | Line 7's colour, Red |

## Secondary sources

| Source | Date | Used for |
|---|---|---|
| Ummid | 11 Sep 2018 | Cabinet approval with Line 9; 3.17 km, 0.98 km elevated and 2.19 km underground |
| The Metro Rail Guy | 29 Feb 2020 | Colour list: Red for Lines 7, 7A and 9; Blue for Line 1 (no official colour announced; the operator's colour) |
| The Metro Rail Guy | 18 Apr 2025, 15 Jul 2025 | TBMs Disha and Dhruv, about 1.65 km each; CA-48 to J Kumar, Rs 1,998 crore, Sep 2019; Line 3 at Terminal 2; opening "no sooner than Q3 2027" |
| Oneindia | 18 Apr 2025 | 3.4 km; December 2026 target (passed) |
| The Metro Rail Guy | 24 Jul 2024 (update Jun 2025) | CA-176 power package for Lines 9 and 7A: estimate Rs 108.01 crore, Leena-Umesh JV lowest at Rs 122.09 crore, awarded |
| Free Press Journal | 27 Aug 2026 | Airport height limit: ramp needs 2.4 m more, others 0.025 to 2.244 m; more than Rs 260 crore at risk; consultant SYSTRA-CEG-SMCIPL |
| Re-Mumbai | 27 Aug 2026 | 3.42 km; 7A costs Rs 812 crore; AAI permits 2 Jan 2024 and March 2024; work stopped in the affected areas |
| Construction World | 8 Oct 2026 | AAI final assessment pending; ramp 95% by Feb 2026 |
| Free Press Journal | 11 Nov 2026 | 7A to share the Charkop depot with Lines 7 and 9 (MMRDA official) | https://www.freepressjournal.in/mumbai/mmrda-scraps-uttan-dongri-and-pahadi-goregaon-car-shed-plans-12000-trees-to-be-spared |

## Derived data

- `scripts/build-alignment-line7a.py` takes the midpoint of the file's two tracks as the centre line. Airport Colony is 6 m from it and CSIA 29 m. Distances count from Airport Colony; the 455 m from Gundavali is not drawn. The underground stretch is MMRDA's 2.195 km measured back from the end of the tracks (from 0.87 km after Airport Colony); where the ramp goes below ground is not published exactly. The bend sits where the line turns east off the Western Express Highway (0.42 km).
- The hub map still draws 7A from all the file's line pieces; it could use this line instead.
- Before and after (2026-11-11): `scripts/build-wayback.mjs line-7a`, Esri World Imagery Wayback, Airport Colony only (25 Oct 2018 against 11 Nov 2025). Construction counts from CA-48 (September 2019). CSIA is left out: its 2018 imagery already shows the Line 3 station dig beside it, which would read as 7A work.

## Items that need your review

1. **Countdown.** No MMRDA date and no reported target: the site counts to 31 Dec 2027 from The Metro Rail Guy's "no sooner than Q3 2027" (Jul 2025), labelled "earliest reported".
2. **Length.** 3.42 km (Re-Mumbai), about 3.4 km (Construction World, Oneindia) or 3.17 km (2018 approval, The Metro Rail Guy). Graded conflicting.
3. **Cost.** MMRDA gives Rs 6,607 crore for Lines 9 and 7A together; Re-Mumbai gives Rs 812 crore for 7A, below the reported Rs 1,998 crore civil contract. Shown as MMRDA's joint figure.
4. **Colour.** Red, Line 7's (MMRDA's Line 7 page; The Metro Rail Guy's 2020 list names 7A Red too).
5. **Trains.** No Trains section: no source names 7A's trains (it is to run with Line 7's).
6. **Hub chapter.** Not added: needs key art (a photo of Airport Colony or the airport works).
7. **Line 1 Blue (owner's request, 2026-10-30).** Shown on the hub map and on Line 1 marks, graded reported: The Metro Rail Guy says no official colour was announced; blue is the operator's colour. MMRDA's Line 1 page names none. An official Mumbai Metro One or MMRDA source would make it verified.

## Not found

- An MMRDA length, cost or rider figure for 7A alone.
- The telecom (Efkon) and radio contracts for Lines 9 and 7A, read in full; any signalling award. Fare collection: awarded to L&T Technology Services (TenderKart, added 2026-12-30), value and date not found.
- The Airports Authority's decision on the height limit.

# Line 9 (Dahisar (E) to Mira-Bhayandar)

Research of 2026-11-10 for `src/data/lines/line-9/` (a viewer noted the site had no Line 9). Line 9 extends Line 7 north; MMRDA covers it on one page with 7A. Phase I, Dahisar (E) to Kashigaon, open 7 Apr 2026; the rest under construction. Two sections.

## Primary sources

| Source | Checked | Used for |
|---|---|---|
| MMRDA, "Metro Line - 9 & 7A" page | 2026-11-10 | 8 stations (all elevated), Phase I opening (4.7 km, 4 stations, 7 Apr 2026), Rs 6,607 crore and 11.12 lakh riders for both lines, the Line 9 progress tables (no date of their own; the page's date, 31 Aug 2026, heads the 7A table) |
| MMRDA, the same page in Marathi | 2026-11-10 | Marathi station names |
| MMRDA alignment file `line-9_2.kml` (Metro Influence Zone NOC page, March 2025) | 2026-11-10 | Corridor polygon and 8 station points (Amar Palace = Miragaon, Zankar Company = Kashigaon, Deepak Hospital = Meditiya Nagar) |
| MMRDA, Line 7 page | 2026-10-29 | Line 7's colour, Red |

## Secondary sources

| Source | Date | Used for |
|---|---|---|
| Ummid | 11 Sep 2018 | Cabinet approval; 10.41 km elevated |
| Business Standard | 13 Sep 2019 | J Kumar, Rs 1,998 crore letter of acceptance for Lines 9 and 7A |
| The Metro Rail Guy | 22 Sep 2023 | CA-167 track bids; CA-48 to J Kumar; 11.38 km; Dongri depot land |
| The Metro Rail Guy | 12 Jul 2024 (update 8 Aug 2024) | CA-207 Dongri depot, Rs 701.94 crore; 4.9 km extension to the depot |
| Free Press Journal | 14 Jun 2025 | 65 m girder over the Western Railway at Bhayandar; double-decker; 10.54 km |
| Indian Infrastructure | 8 Jul 2025 | Safety inspection of Dahisar to Kashigaon |
| Free Press Journal | 23 Jan 2026 | Safety clearance for Phase I; trains kept at Charkop |
| Free Press Journal | 7 Apr 2026 (two reports) | Opening; hours 5:50 am to 11 pm; under 6 min at peak; trips; fares |
| Free Press Journal | 1 Aug 2026 | Power on from Kashigaon from 29 Jul 2026; 10.5 km; 5.8 km left |
| Swarajya; Construction World | 21 and 23 Oct 2026 | Rest of the line expected in December 2026; 96% |
| Free Press Journal | 11 Nov 2026 | Dongri depot dropped; trains of Lines 7, 7A and 9 to share Charkop; about 12,000 trees spared (MMRDA official) | https://www.freepressjournal.in/mumbai/mmrda-scraps-uttan-dongri-and-pahadi-goregaon-car-shed-plans-12000-trees-to-be-spared |

## Derived data

- `scripts/build-alignment-line9.py` derives the centre line from the corridor polygon (as for Line 2B). All 8 points within 13 m, in order. Drawn from Dahisar (E) to Subhash Chandra Bose Stadium: 8.26 km. The 1.9 km of corridor past the last station is not drawn.

- Before and after (2026-11-11): `scripts/build-wayback.mjs line-9`, Esri World Imagery Wayback, all eight stations (25 Oct 2018 against 10 Oct 2025). Construction counts from the civil contract of 13 Sep 2019.

## Items that need your review

1. **Countdown.** To 31 Dec 2026, reported target for Kashigaon to Subhash Chandra Bose Stadium. Check if MMRDA gives a date.
2. **Length.** 10.5 km (FPJ 2026), 10.41 km (2018), 11.38 km (The Metro Rail Guy). Graded conflicting.
3. **Names.** "Dahisar (E)" (MMRDA's list says Dahisar); "Pandurang Wadi" (MMRDA's English list spells Pandhurang Wadi; its file and Marathi page do not).
4. **Package CA-48.** The 7A page calls CA-48 7A's package; the sources read say one J Kumar contract covers both lines. Both pages now say it is shared.
5. **Trains.** Trains section added 2026-11-10 (owner): Line 9 runs through from Line 7 on BEML trains of the Line 2A and 7 fleet (Free Press Journal, Apr 2026), kept at Charkop (Jan 2026); RDSO speed and brake trials to 90 km/h (Metro Rail Today, Sep 2025); order MRS1 as for Line 2B. Car size from MMRDA's Line 9 and 7A page. No source gives how many trains run on Line 9 or which order they came from. Still missing: hub chapter art, X posts.
7. **Line 10 at Miragaon.** Metro Rail Today (Sep 2025) says Miragaon will connect to Line 10; Rohan Shanbhag's table says Shivaji Chowk (Mira Road). Not shown until a primary source names the station.
6. **Line 10 at Shivaji Chowk (Mira Road).** Rohan Shanbhag's table puts the Red Line with Line 10 there; no source names the Line 9 station. Not shown.

## Not found

- Signalling and telecom contracts for Line 9. Fare collection: added 2026-12-30 from TenderKart, value and date not found.
- When the depot extension (Murdha, Rai Gaon) will be built.

# Thane Integral Ring Metro (Raila Devi round west Thane to New Thane, and back)

Research of 2026-11-03 for `src/data/lines/thane-ring/`, with the tender search. MahaMetro builds it, not MMRDA, so its primary sources are the Union Cabinet's release and MahaMetro's own Thane Metro website. One section; MahaMetro has published no phases. Page at `/thane-ring/`.

## Primary sources

| Source | Checked | Used for |
|---|---|---|
| Union Cabinet release, "Cabinet approves Thane integral Ring Metro Rail Project", 16 Aug 2024 (PIB Release ID 2046082; read on pmindia.gov.in) | 2026-11-03 | 29 km (26 elevated, 3 underground), 22 stations, Rs 12,200.10 crore, equal equity from the Centre and the State with part-funding from bilateral agencies, riders 6.47, 7.61 and 8.72 lakh a day in 2029, 2035 and 2045, MahaMetro to build, due 2029 |
| MahaMetro, Thane Metro website, route map page (thanemetrorail.com/route-map) | 2026-11-03 | The 22 stations in order, from Raila Devi to New Thane; Thane Junction and New Thane underground |
| The project's map file ("Thane Metro Route Map", Google My Maps, embedded on the route map page; KML export) | 2026-11-03 | A CAD drawing: the ring's closed centre line (PROPOSED_CL, 27.45 km), a point for each station, the ramp between New Thane and Raila Devi, the depot tracks at Kasarvadavali and the depot link. It also draws Lines 4 and 5 |
| MahaMetro, Thane Metro website, tenders page | 2026-11-03 | Every notice and award it lists (see tenders.json): the station packages C-02, DDC-04, DDC-05, DDC-03 and DDC-06 (underground section "approx 3.0 km including ramps"), the general consultant (AECOM-Nippon Koei, Rs 179.85 crore), the TOD plan (Techcomm), the power line shifts with chainages, the driverless consultant shared with Pune Line 4, the PR agency |
| MahaMetro, Thane Metro website, home page photos | 2026-11-03 | Test pile 1 (1 May 2026), coastal zone team visit (1 May 2026), ADB and KfW visits (28 and 29 Apr 2026); the news list date for the AECOM award (4 Jul 2026) |
| MahaMetro, Thane Metro website, project update and milestones pages | 2026-11-03 | Both read "Data Not Available": no progress table |

## Secondary sources

| Source | Date | Used for |
|---|---|---|
| ThePrint (PTI) | 5 Oct 2024 | The Prime Minister lays the foundation stone |
| The Metro Rail Guy | 17 Aug 2024 | Passenger interchanges with Lines 4 and 5 and Thane station (no station named) |
| housing.com | Nov 2025 | Interchanges: Line 4 at Raila Devi and Dongripada, Line 5 at Balkum Naka |
| Metro Rail Today, NBMCW, Construction World | Nov and Dec 2025 | C-01 viaduct: Rs 1,415 crore to the HG Infra (40%) and Kalpataru (60%) JV, letter of acceptance 10 Dec 2025, 20.527 km from the end of the underground ramp to Balkum Naka with the depot approach; estimate Rs 1,424 crore; six bidders |
| Construction World, Metro Rail News | early 2026 | C-02: one bid, BBG Infrastructure |
| Free Press Journal | 10 Feb 2026 | Cost revised from Rs 10,893 crore to Rs 12,200.10 crore; earlier target 2025; bid terms of 5 years for the underground stations and 2.5 for the elevated |
| Free Press Journal | 15 Apr 2026 | Works begin in the Ghodbunder area; 3,000 trees sanctioned for felling |
| Free Press Journal | 16 Oct 2026 | MahaMetro's MD Shravan Hardikar: target September 2029, about 3,200 trees removed and 37,000 planted, six-car driverless trains, route objections near Manorama Nagar and Azad Nagar |
| Posts on X picked by the owner (social.json): @RahulChels, @Sunny29223375, @bodkeitis | Jan to Nov 2026 | Underground station design bids; two design bidders (STUP, SYSTRA MVA); CRZ clearance (22 Jul 2026); soil testing at Raila Devi (10 Sep 2026); piling begun (2 Nov 2026) |

## Derived data

- `scripts/build-alignment-thane-ring.py` reads the map file's closed centre line, starts it at Raila Devi (the first station on MahaMetro's list) and runs it in the list's order back to Raila Devi, so the drawn line closes the ring. Every station point is 2 to 37 m from the line (the points sit on the station's side of the road). The stations fall in MahaMetro's order.
- Underground stretch: it ends where the file's ramp meets the line (26.70 km round, between New Thane and Raila Devi) and starts 3.0 km before it (23.70 km, past Shivaji Chowk): MahaMetro's "approx 3.0 km including ramps". The other ramp is not drawn on the map.
- Check: from the end of the ramp round to Balkum Naka is 20.24 km on the line, against the viaduct contract's 20.527 km with the depot approach.
- The strip and the ride draw the ring opened out at Raila Devi: alignment property `ring` with `length_m`; both ends read Raila Devi.

## Items that need your review

1. **Stage.** Moved from "approved, not started" to "under construction": the viaduct contract was awarded (reported), MahaMetro's photos show a test pile (1 May 2026), and piling was reported begun on 2 Nov 2026. Station contracts are not awarded.
2. **Colour.** MahaMetro publishes none. The site uses violet (#6a3fb0), its own choice: the Thane Metro website's blue and orange are already Line 1's and Lines 5 and 12's on this site. Graded unverified. Change it if you prefer another.
3. **Countdown.** To 30 Sep 2029, from the MD's "September 2029" (reported); the Cabinet said 2029.
4. **Start of the ring.** Raila Devi, as MahaMetro's list starts there and a post on X calls it the start of phase 1. Thane Junction would be the other natural start.
5. **Station names.** Shivai Nagar (route map page: "Shivaji Nagar"), Dr. Kashinath Ghanekar Natyagruha ("Natyagraha"), Manorama Nagar ("Manorma Nagar"), Vijay Nagari ("Vijaynagari"): the site follows the map file and the tenders. No Marathi names: MahaMetro publishes none.
6. **Interchanges.** None is official. Shown as reported: Line 4 at Dongripada (186 m) and Raila Devi (about 0.8 km), Line 5 at Balkum Naka (976 m), Central Railway at Thane Junction.
7. **Hub art and lead picture.** None: the map-first hub needs no chapter art; a ground photo of the piling would make a lead picture.

## Not found

- MahaMetro's own notice of the C-01 award, and the C-02 award.
- Any MahaMetro progress figure.
- The proposed extensions to Bhiwandi, Kalyan, Kalwa, Mumbra and Diva (reported on MahaMetro's news list, Sep 2026; not read in full).
- A travel-time figure.

# The network (hub map, all MMR lines)

Research of 2026-10-29 for `src/data/network.json` (first draft). The four tracked lines take their facts from their own files; this section covers the other 17 entries.

## Primary sources

| Source | Checked | Used for |
|---|---|---|
| MMRDA line pages (`/en/projects/transport/metro-line-<n>/overview`) for Lines 1, 2A, 2B, 6, 7, 9 and 7A | 2026-10-29 (status as of 31 Aug 2026) | Length, stations, colour, opening dates of each phase, progress |
| MMRDA has no page for Lines 7A (it shares Line 9's), 8, 10, 11, 13 or 14 (each URL returns 404) | 2026-10-29 | |
| MMRCL, Project Reports & Documents, Line 11 (corporate.mmrcl.com/en/corporate/pages/project-reports-documents; the owner's link) | 2026-11-11 | Line 11: agency, length, stations (see "Line 11 documents" below) |

### Line 11 documents (MMRCL, read 2026-11-11)

- **EIA, Building Environment (India), Dec 2024** (`EIA_Report_-_Line-11_Anik_Depot-_Gateway_of_India.pdf`): 17.51 km, 16.39 km underground (16.833 km in another table of the same report), 14 stations: Anik Bus Depot (at grade, chainage 0), Wadala Depot, CGS Colony, Ganesh Nagar, BPT Hospital, Sewri, Hay Bunder, Darukhana, Byculla, Nagpada Junction, Bhendi Bazaar, CSMT Metro, Horniman Circle, Gateway of India. Station chainages in its Table II. Design speed 90 km/h, operating 80 km/h, schedule 35 km/h, all "as per DPR". An earlier option was Wadala (Bhakti Park) to CSMT, 12.774 km, partly elevated.
- **JICA supplementary EIA, Nov 2025**: calls the route "Corridor 1 of Line 11". Line 4 meets it at Anik Depot; Line 11 is underground and Line 4 elevated, so no through trains. It assumes opening in 2031. One page says 15 stations but lists 14.
- **Notices**: stakeholder consultations on 22 and 23 Aug 2025 and 23 Sep 2025. The Government of Maharashtra implements the line through MMRCL; "fully underground".
- **Interim consultant RFP**, e-tender MMRC/PLN/L11/TP-05/IC/2025/01, 20 Oct 2025; bids due 3 Dec 2025; addenda 2 and 3 and pre-bid answers also posted. No award found yet.
- **Chainage file** links to a KMZ of the alignment on Google Drive (drive.google.com/drive/folders/1jTjTVYGkqTeHlBDEb6en51lGo5gAAWXJ). Use it for the Line 11 page.
- **Alignment KMZ** (`250721_Alignment_Line 11.kmz`, 21 Jul 2025, 482 KB; downloaded 2026-11-17 with the owner's OK). A CAD export: two track layers (`Polyline [3336]` and `[9881]`), each about 2,400 short pieces, and station labels "<NAME> (UG)" beside the line. Each track joins into one 17.4 km line, Anik Depot to Gateway of India (MMRCL gives 17.51 km). `scripts/build-line11.py` takes the midpoint of the two tracks as the centre line and puts each station where its three labels, moved onto that line, meet (they agree within about 30 m). Drawn on the hub map since 2026-11-17, graded verified.
- **Extension map** (MMRC, "Line 11 Extension", shared by the owner 2026-11-17; maybe the alignment map PNG above): Anik Depot, Chunabhatti, Sion, Central Dharavi, Bandra, Bandra Terminus. Fitted to the ground with five points (Anik Depot and Wadala Depot from the KMZ; Line 3's Dharavi, BKC and Shitala Devi Mandir from OpenStreetMap), all within 35 m; the traced line is 6.9 km, as Free Press Journal reports. On the hub map as an indicative proposed line, graded unverified.
- **Alignment map** PNG (28 MB) and the SIA reports: not read yet.

## Secondary sources

| Source | Date | Used for |
|---|---|---|
| Free Press Journal | 9 Oct 2025 | Line 3: 33.5 km, 27 stations, fully open 9 Oct 2025 |
| Outlook Traveller | Oct 2025 | Line 3 called the Aqua Line |
| Free Press Journal | 28 Jan 2025 | Line 8: state resolution 27 Jan 2025, CIDCO nodal, PPP, 35 km, Gold Line |
| Oneindia | 17 Oct 2025 | Line 8: project report sent to the state, 34.89 km, 20 stations, Rs 23,000 crore |
| Free Press Journal | 20 Aug 2026 | Line 10: revised approval Rs 8,535.49 crore, 9.676 km, 5 stations |
| Free Press Journal | 26 Oct 2025 | Line 11: state approval Sep 2025, 17.4 km, sent to the Centre |
| Free Press Journal | 8 Mar 2026 | Line 11: 6.9 km extension to Bandra Terminus, 19 stations |
| Free Press Journal | 19 Aug 2026 | Line 13: approval, 25.03 km, 16 stations, Rs 17,724.99 crore |
| Mumbai Live | 2026 | Line 14: project report restarted, 43.69 km |
| IANS | 17 Nov 2023 | Navi Mumbai Metro Line 1 opening, 11.1 km, 11 stations |
| Free Press Journal | 2025 | Navi Mumbai Metro Line 2 (merged 2, 3, 4), about 16 km |
| Free Press Journal | 10 Feb 2026 | Thane ring: 29 km, 22 stations, Rs 12,200.10 crore, station bids |
| NBM&CW | 2024 | Virar to Alibaug metro feasibility study (MSRDC), 136 km |

## Items that need your review

1. **Stage definitions** (HUB-PLAN.md). Line 4's first stretch and Line 5's Phase 1 are built but not open, so they stay "under construction" until passengers ride.
2. **Thane ring.** Now tracked in full at `/thane-ring/` and moved to "under construction" (2026-11-03); see "Thane Integral Ring Metro" above.
3. **Line 8.** A Jan 2026 approval by the state's Cabinet Infrastructure Committee at Rs 22,862 crore is reported (Lokmat Times), but the page refused the fetch.
4. **Line 11.** Is it one line from Bandra Terminus to Gateway, or Line 4's extension plus a branch? Sources differ. Partly answered 2026-11-11: MMRCL's documents treat Anik Depot to Gateway as its own underground line that meets Line 4 at Anik Depot, with no through trains. The Bandra Terminus extension is still news only.
5. **Line 2B stations.** MMRDA says both 19 and 20. Line 2B now has its own page; see Line 2B above.
6. **Future prospects.** Only Virar to Alibaug is in. Other ideas you know of (with a source) can join.

## Not found

- Line 1, 3, 9, 10, 11, 13 and 14 colours from a primary source.
- A works contract or start for Lines 8, 10, 11 and 13.
- CIDCO's own page for Navi Mumbai Metro Line 2.

# Interchange table (all lines)

Added 2026-11-04 on the owner's request.

**Rohan Shanbhag ([@rohanshanbhag](https://x.com/rohanshanbhag) on X)** made a table of where the region's rail lines meet and shared it with the owner: a grid of every pair of lines (suburban, Monorail, Mumbai Metro, Navi Mumbai Metro, Thane Ring) with the stations where they meet, and a station list (not complete yet). Sheet: https://docs.google.com/spreadsheets/d/1yvLBn_Ue0Nm9KGzqtCHhWRz3nrRFL9UUBEqUxPW12DQ/edit (read 2026-11-04). The table names lines by colour: Blue 1, Yellow 2A and 2B, Aqua 3, Green 4, Orange 5 and 12, Pink 6, Red 7, 7A and 9, Gold 8, Green branch 11, Magenta 14, Thane Metro the ring.

Every station page of a line the table covers credits it. Interchanges that only the table names are in stations.json `interchanges_table` and project.json `interchanges.table`, graded `reported`, with his X profile as the source:

| Line | Station | Adds |
|---|---|---|
| 12 | Kalyan | Central Railway (Kalyan Junction) |
| 4 | Gandhi Nagar | Metro Line 14 |
| 4 | Garodia Nagar | Metro Line 8 |
| 2B | Bandra Metro | Harbour line, Bandra |
| 2B | EEH | Metro Line 4, at Siddharth Colony |
| 2B | SG Barve Marg | Metro Line 8 |
| 2B | Mankhurd | Metro Line 8 |
| 6 | JVLR | Metro Line 3, at Aarey JVLR |
| 6 | Kanjur Marg (W) | Metro Line 14 |
| 7A | CSIA | Metro Line 8 |
| Thane Ring | Thane Junction | Trans-Harbour line |

## Items that need your review

- Kept, though the table does not name them (each has its own source): Line 2B's Central Railway at Kurla (E) and Harbour line at Chembur; Line 6's Western Railway at Jogeshwari (W) and Central Railway at Kanjur Marg (W) (MMRDA); the ring's Line 4 at Raila Devi and Line 5 at Balkum Naka (housing.com); Line 5's planned ring link at Balkum Naka.
- Not added, unclear: the table puts Orange (Lines 5 and 12) with the Vasai-Diva-Panvel line and with Navi Mumbai Metro at "Taloja" (the other cell says Amandoot). Line 12 has no station named Taloja.
- Not added, unclear: the table puts the ring with the Central line at "Thane, Kopri". The ring has no Kopri station.
- Line 12A is not in the table.

# Hub map: planned lines without a tracker (added 2026-11-17)

Lines 8, 11 and 13 are drawn on the hub map from their own files, built by `scripts/build-line8.py`, `build-line11.py` and `build-line13.py`. Their stations, with names for the hub's station cards, are in `src/data/planned-stations.json`. Line 11 is described under "Line 11 documents" above.

- **Line 13.** MMRDA's post on X of 31 Aug 2026 (https://x.com/MMRDAOfficial/status/2094370679206629747) has a route map that names all 16 stations: Naigaon, Chhatrapati Shivaji Maharaj Chowk, Juchandra, Rajvali, Golani Naka, Vasai, VVMC Fire Brigade Station (UG), Achole Gaon (UG), Nallasopara East (UG), Nallasopara West, Morya Nagar, Yashwant Nagar, Virar, VIVA College, Yazoo Park, Dongarpada. The line starts beside Line 9's Subhash Chandra Bose Stadium. Names and order: verified. The line was read from the image's pixels and fitted to the ground on six points (Line 9's station; the Naigaon, Nalasopara and Virar railway stations, which MMRDA names as interchanges; VIVA College and Yazoo Park in OpenStreetMap). Worst fit about 730 m; 24.4 km against MMRDA's 25.03 km. Positions: unverified (indicative).
- **Line 8.** No route map or station list from CIDCO or MMRDA (checked 2026-11-17). The 20 names and their order come from HomeBazaar's Line 8 page (https://www.homebazaar.com/knowledge/?p=25764, 21 Oct 2026), a real estate blog, used at the owner's choice and graded unverified. Free Press Journal (9 Dec 2025) confirms the 11 Navi Mumbai stations and the roads. Each station sits at the place its name points to (OpenStreetMap; Line 2B's MMRDA points for SG Barve Marg and Mankhurd). ISBT, Sagar Sangam and NMIA Terminal 2 have no map source and sit where the news describes. Straight lines between stations: 34.9 km, against a reported 34.89 km. Replace it when CIDCO or MMRDA publishes a map.
- **Context under the lines (owner's choice D at /lab/context/, 2026-11-17).** Suburban and main-line rail (a hairline, no sidings), railway stations (small rings, named from street zoom; metro stations left out) and airports (outline, runways, IATA code) come from the map tiles (OpenMapTiles, OpenStreetMap). The bullet train is left out of the tiles while it is built, so `scripts/build-context-hsr.py` takes it from OpenStreetMap (Overpass): the highspeed=yes ways in the MMR, one track of each pair, clipped at 19.75 N, with BKC (the station box at the Mumbai end), Thane and Virar (station nodes "under construction"). Graded reported, like other OpenStreetMap data. Context never takes a hover or a click.

# Mumbai Water Metro (proposed; added 2026-12-09)

The Maharashtra Maritime Board (MMB) plans it; Kochi Metro Rail Ltd (KMRL) did the study. Page: `/water-metro/`; hub map layer (owner's choice B at /lab/water-metro/, 2026-12-09). Facts: `src/data/water-metro.json`. Routes and terminals: `src/data/water-metro.geojson`.

## Primary sources

- **KMRL, "Proposed routes and Locations" (Figure 1)**, with the KMRL and MMB marks, as posted on X by @AmeyKulkarni_21 (https://x.com/AmeyKulkarni_21/status/2130496852135158159, Dec 2026; the post itself could not be read by our tools, the owner supplied the image). 10 routes, 21 terminals. Names and order: from the figure. The document it comes from is not named in the post. Graded unverified until the document is found.

## Secondary sources

- ThePrint, 17 Jun 2026 (https://theprint.in/india/mumbai-water-metro-gamble-past-ferry-failures-pose-challenge-to-ambitious-rs-6066-cr-transport-plan/2962012/): 340.68 km (125.40 km in use, 215.28 km new), 20 terminals upgraded and 24 new, 203 boats (197 passenger, 6 emergency), Rs 6,066 Cr (about 3,078 infrastructure, 2,988 boats), phases 2029/2030/2031, 7.39 crore riders a year by 2031, MMB implements, KMRL pre-feasibility, DPR being prepared. Read 2026-12-09.
- Free Press Journal, 23 Apr 2026 (https://www.freepressjournal.in/mumbai/maharashtra-maritime-board-invites-bids-for-mumbai-water-metro-phase-1-project-management-consultant): Phase 1 PMC tender of 17 Apr 2026: 16 routes (8 new, 8 existing), 26 terminals, about Rs 1,621 Cr civil works, by 2029, PPP. Route list copied to water-metro.json. Read 2026-12-09.
- Swarajya, 19 Nov 2026 (https://swarajyamag.com/news-brief/mumbai-water-metro-timeline-under-review-as-maharashtra-board-warns-of-project-cancellations): MMB's 89th board meeting (18 Nov) asked to speed up; PMC bids closed in May; Hyke AS MoU (May). The headline's "cancellations" is not in the body text.
- Swarajya, 6 Dec 2026 (https://swarajyamag.com/news-brief/maharashtra-launches-devyaan-hydrofoil-water-taxi-in-mumbai-with-expansion-routes-to-elephanta-and-navi-mumbai-airport-planned): Devyaan, a 16-seat Candela P-12 electric hydrofoil, Gateway (Jetty 5) to Mandwa in about 25 minutes, launched 5 Dec by the CM; MMB operates; CM: select routes of the 340 km network by 2028. A water taxi, not the Water Metro.

## Derived data

- Terminal points: OpenStreetMap ferry terminals and jetties where they exist (ids in `scripts/build-water-metro.py`); otherwise placed on the shore nearest the place the figure names. Every terminal is then moved to the water's edge of the main water body by `scripts/trace-water-metro.mjs`.
- Routes: traced over water between terminals by `scripts/trace-water-metro.mjs` (OpenFreeMap tiles, OpenMapTiles water areas and river/canal lines, zoom 14 and 12, 0.001 deg grid, cost rising near the shore, then the fewest straight runs on water, then rounded corners where they stay on water). Output `scripts/data/water-metro-trace.json`; run it, then `python scripts/build-water-metro.py`. Indicative: graded unverified.
- North of Airoli, Thane creek is mapped as mangrove with a channel line; the route follows that line (about 1 km of short gaps cross mapped mangrove). The hub and the page draw the channel lines as water.

## Items that need your review

- Find the document Figure 1 comes from (likely the KMRL DPR or MMB's PMC tender) and cite it directly.
- Figure routes 3 (Kalher – NMIA), 8 (Vasai – Marve) and 9 (Borivali – Bandra) are not in FPJ's Phase 1 list. The figure has 10 new routes; ThePrint says 12.
- NMIA water terminal site: not published; placed at the creek mouth nearest the airport.
- Nagale: the figure puts it north of the creek; FPJ lists both Nagla Bunder and Nagale. Only Nagale is drawn.
- Conflicting counts across sources: annual riders today (1.6 crore FPJ vs 1.8 crore ThePrint), "18 million a year" (Swarajya, Nov) vs 7.39 crore by 2031.

## Not found

- No MMB or KMRL web page for the project (checked 2026-12-09).
