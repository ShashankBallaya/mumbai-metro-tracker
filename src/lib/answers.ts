/**
 * Each line's status page: the questions people search for, answered from the line's data files,
 * each answer with its grades. The same answers feed the page's FAQPage structured data.
 * A line without a set here has no status page (hasStatusPage).
 */
import { formatDate, inr, lineBase, openedOf, announcedOf, sectionName, sectionSubject, clock, frequencyText, type Line } from './data';

export interface Answer {
  id: string;
  q: string;
  a: string;
  grades: { status: string; source: string | null }[];
  more?: { href: string; label: string };
}

function line12(line: Line): Answer[] {
  const { project, stations, contractors } = line;
  const rollingstock = line.rollingstock!;
  const p = project;
  const t = p.target_completion;
  const prog = p.progress;
  const overall = prog.overall_reported;
  const civil = contractors.find((c) => c.id === 'gawar-constructions')!;
  const line12a = p.related_projects[0];
  const pct = (n: number) => n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  // "Pile works" -> "pile works" mid-sentence, but "U-girder works" keeps its capital.
  const lower = (t: string) => (/^[A-Z][a-z]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);
  const aliases = p.name.also_known_as.filter((n) => !n.startsWith('Orange Line'));
  const answers: Answer[] = [
    {
      id: 'opening',
      q: 'When will Mumbai Metro Line 12 open?',
      a: `No official opening date has been published. The latest reported target is ${formatDate(t.value)} (reported in December 2025). An earlier reported target was ${formatDate(t.alternatives[0].value)}, and the 2019 project report had assumed ${formatDate(t.alternatives[1].value)}. MMRDA's project page gives no date.`,
      grades: [{ status: t.status, source: t.source_url }],
    },
    {
      id: 'progress',
      q: 'How much of Line 12 is built?',
      a: `MMRDA's progress table for ${formatDate(prog.as_of)} puts ${prog.items.map((i) => `${lower(i.activity)} at ${pct(i.percent_complete)}%`).join(', ')}. Loksatta reported on ${formatDate(overall.as_of)}, quoting unnamed MMRDA sources, that ${pct(overall.percent_complete)}% of the whole line is complete; MMRDA itself publishes no overall figure.`,
      grades: [
        { status: prog.status, source: prog.source_url },
        { status: overall.status, source: overall.source_url },
      ],
    },
    {
      id: 'route',
      q: 'What is the route of Metro Line 12?',
      a: `${p.route.value}. The line is ${p.length_km.value} km long, fully elevated, with ${p.stations_count.value} stations. It runs above Kalyan-Shilphata Road from Kalyan to Sonarpada.`,
      grades: [{ status: p.route.status, source: p.route.source_url }],
      more: { href: `${lineBase(line.id)}#map`, label: 'See the route on the map' },
    },
    {
      id: 'stations',
      q: 'Which stations are on Line 12?',
      a: `${stations.length} stations, in order: ${stations.map((s) => s.name).join(', ')}.`,
      grades: [{ status: p.stations_count.status, source: p.stations_count.source_url }],
      more: { href: `${lineBase(line.id)}stations/`, label: 'A page for every station' },
    },
    {
      id: 'interchanges',
      q: 'Where does Line 12 connect with other lines?',
      a: `${p.interchanges.value.map((x) => `At ${x.station}, with ${x.connects_to}`).join('. ')}. Line 12 continues Metro Line 5 (Thane-Bhiwandi-Kalyan) south from Kalyan.`,
      grades: [{ status: p.interchanges.status, source: p.interchanges.source_url }],
    },
    {
      id: 'cost',
      q: 'How much does Metro Line 12 cost?',
      a: `MMRDA's loan invitation of December 2026 gives an estimated cost of Rs ${inr(p.completion_cost_crore_inr.value)} crore, with taxes and interest during construction. MMRDA's project page still gives Rs ${inr(p.completion_cost_crore_inr.alternatives[0].value)} crore, the 2019 report's completion cost. To pay for it, MMRDA invited banks in December 2026 to lend Rs 9,071 crore, up from Rs 7,800 crore in March; no lender has been named yet.`,
      grades: [
        { status: p.completion_cost_crore_inr.status, source: p.completion_cost_crore_inr.source_url },
        { status: p.funding.status, source: p.funding.source_url },
      ],
    },
    {
      id: 'builder',
      q: 'Who is building Line 12?',
      a: `MMRDA (Mumbai Metropolitan Region Development Authority) is building the line. ${civil.name} holds the civil contract for the viaduct and all ${p.stations_count.value} stations (package CA-240, awarded in March 2024).`,
      grades: [
        { status: p.implementing_agency.status, source: p.implementing_agency.source_url },
        { status: civil.status, source: civil.source_url },
      ],
    },
    {
      id: 'depot',
      q: 'Where is the Line 12 depot?',
      a: `At ${p.depot.value}, on about ${p.depot.area_ha} hectares.`,
      grades: [{ status: p.depot.status, source: p.depot.source_url }],
    },
    {
      id: 'trains',
      q: 'Which trains will run on Line 12?',
      a: `No train maker has been chosen yet. The trains are part of the systems tender MMRDA floated in June 2026. The 2019 project report plans ${rollingstock.dpr_design_assumptions.initial_formation_cars}-car air-conditioned trains, growing to ${rollingstock.dpr_design_assumptions.future_formation_cars} cars, with a top operating speed of ${rollingstock.dpr_design_assumptions.max_operating_speed_kmph} km/h.`,
      grades: [
        { status: rollingstock.procurement.status, source: rollingstock.procurement.source_url },
        { status: rollingstock.dpr_design_assumptions.status, source: rollingstock.dpr_design_assumptions.source_url },
      ],
    },
    {
      id: 'riders',
      q: 'How many people will use Line 12?',
      a: `About ${p.daily_ridership_2031.display} riders a day by 2031, as projected. MMRDA says the line saves about ${p.travel_time_benefit.minutes_saved} minutes between Kalyan and Taloja, cutting road travel time by 50% to 75% depending on traffic.`,
      grades: [
        { status: p.daily_ridership_2031.status, source: p.daily_ridership_2031.source_url },
        { status: p.travel_time_benefit.status, source: p.travel_time_benefit.source_url },
      ],
    },
    {
      id: 'line-12a',
      q: 'Is Line 12A the same as Line 12?',
      a: `No. ${line12a.name} is a separate project: ${line12a.summary} Its figures are not counted in Line 12's.`,
      grades: [{ status: line12a.status, source: line12a.source_url }],
      more: { href: lineBase('line-12a'), label: 'Line 12A' },
    },
    {
      id: 'names',
      q: 'What else is Metro Line 12 called?',
      a: `${p.name.value} is also called ${aliases.join(' or ')}. It is part of the ${p.line_color.value}, as the southern extension of Metro Line 5.`,
      grades: [{ status: p.name.status, source: p.name.source_url }],
    },
  ];
  return answers;
}

function line5(line: Line): Answer[] {
  const { project: p, stations, spurStations, droppedStations, contractors } = line;
  const rs = line.rollingstock as unknown as {
    procurement: { manufacturer: string; trains: number; coaches: number; package: string; date: string; built_at: string; status: string; source_url: string };
    specs: { status: string; source_url: string };
  };
  const base = lineBase(line.id);
  const t = p.target_completion as typeof p.target_completion & {
    rest_of_line: { value: string; status: string; source_url: string };
    scope: string;
  };
  const prog = p.progress;
  const cur = p.current_phase;
  const extra = p as unknown as { phases: unknown; underground_section: unknown };
  const phases = extra.phases as {
    value: string; length_km: number; stations?: number; cost_crore?: number; status: string; source_url: string;
  }[];
  const firm = (id: string) => contractors.find((c) => c.id === id)!;
  const phase1 = stations.filter((s) => s.phase === 1);
  const spur = (p.related_projects as { name: string; status: string; source_url: string }[])[0];
  const under = extra.underground_section as { status: string; source_url: string };
  const funding = p.funding as { status: string; source_url: string };
  const cost = p.completion_cost_crore_inr as unknown as { value: number; status: string; source_url: string; history: { value: number }[] };
  const travel = p.travel_time_benefit as { status: string; source_url: string };
  const colour = p.line_color as { status: string; source_url: string };
  const list = (names: string[]) => `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
  const planned = (p.interchanges as { planned?: { station: string; connects_to: string; status: string; source_url: string }[] }).planned ?? [];
  return [
    {
      id: 'opening',
      q: 'When will Mumbai Metro Line 5 open?',
      a: `Phase 1, Kapurbawdi to Dhamankar Naka, has a reported target of January 2027. The safety commissioner (CMRS) began its final inspection on 12 Dec 2026, and Lokmat (16 Dec 2026) reports that Phase 1 is expected to open the next month, once the safety certificate comes. There is no exact date. The earlier target, the end of 2026, came from MMRDA's press release of May 2026, quoting the Chief Minister. The rest of the line, Phases 2 and 3 and the Line 5A spur, has a reported target of ${t.rest_of_line.value}.`,
      grades: [
        { status: t.status, source: t.source_url },
        { status: cur.status, source: cur.source_url },
        { status: t.rest_of_line.status, source: t.rest_of_line.source_url },
      ],
    },
    {
      id: 'first-stations',
      q: 'Which stations open first?',
      a: `The ${phase1.length} stations of Phase 1: ${list(phase1.map((s) => s.name))}. Kapurbawdi is built as part of Metro Line 4 and is the interchange with it, so MMRDA counts the other ${phase1.length - 1} as Phase 1's stations.`,
      grades: [{ status: phases[0].status, source: phases[0].source_url }],
    },
    {
      id: 'progress',
      q: 'How much of Line 5 is built?',
      a: `Phase 1's civil work is done: MMRDA's progress table for ${formatDate(prog.as_of)} shows all ${prog.items.length} of its activities at 100%, from piling to the deck slab. The table does not name the stretch it covers, but its items match Phase 1. Work beyond Bhiwandi, towards Kalyan, has not begun, as reported in September 2026.`,
      grades: [
        { status: prog.status, source: prog.source_url },
        { status: cur.status, source: cur.source_url },
      ],
    },
    {
      id: 'route',
      q: 'What is the route of Metro Line 5?',
      a: `${p.route.value}. MMRDA gives ${p.length_km.value} km including the spur, and ${p.stations_count.value} stations. To the Ulhas river bridge at Durgadi it follows the road medians of Agra Road through Bhiwandi, the Bhiwandi bypass and Kalyan-Bhiwandi Road. Bhiwandi station is underground; every other station is elevated.`,
      grades: [
        { status: p.route.status, source: p.route.source_url },
        { status: under.status, source: under.source_url },
      ],
      more: { href: `${base}#map`, label: 'See the route on the map' },
    },
    {
      id: 'stations',
      q: 'Which stations are on Line 5?',
      a: `${stations.length} on the line, in order from Kapurbawdi: ${stations.map((s) => s.name).join(', ')}. The Line 5A spur adds ${list(spurStations.map((s) => s.name))}. Kongaon West has no published position yet.`,
      grades: [{ status: p.stations_count.status, source: p.stations_count.source_url }],
      more: { href: `${base}stations/`, label: 'A page for every station' },
    },
    {
      id: 'interchanges',
      q: 'Where does Line 5 meet other lines?',
      a: `${p.interchanges.value.map((x) => `At ${x.station}, with ${x.connects_to}`).join('. ')}. ${planned.map((x) => `At ${x.station}, a planned interchange with ${x.connects_to}, as reported; the ring line's official route map puts its Balkum Naka station about 1 km east of Line 5's, and does not call the two an interchange. `).join('')}The 2017 plan also had a stop at APMC Kalyan, near Line 12's APMC Kalyan station; the revised plan drops it.`,
      grades: [{ status: p.interchanges.status, source: p.interchanges.source_url }, ...planned.map((x) => ({ status: x.status, source: x.source_url }))],
    },
    {
      id: 'past-bhiwandi',
      q: 'What happens past Bhiwandi?',
      a: `Phase 2, ${phases[1].value}, ${phases[1].length_km} km with ${phases[1].stations} stations, was approved by the Union Government on 29 Aug 2026, as reported, and has not started. It goes underground at Bhiwandi station. Past the Ulhas river bridge, Phase 3 loops north through Durgadi and Khadakpada, east to Bhoirwadi, then back west through Shivaji Path to Kalyan, on a tentative key plan of March 2026. The 2017 plan's stops at ${list(droppedStations.map((s) => s.name))} are dropped.`,
      grades: [
        { status: phases[1].status, source: phases[1].source_url },
        { status: phases[2].status, source: phases[2].source_url },
      ],
    },
    {
      id: 'spur',
      q: 'Where does the Line 5A spur go?',
      a: `From just past Bhoirwadi to Ulhasnagar, about 5.27 km, with stations at ${list(spurStations.map((s) => s.name))}, on the tentative key plan of March 2026. MMRDA counts it with Durgadi to Kalyan as Phase 5A: 11.83 km, 7 stations and Rs 4,063 crore together.`,
      grades: [{ status: spur.status, source: spur.source_url }],
    },
    {
      id: 'cost',
      q: 'How much does Metro Line 5 cost?',
      a: `MMRDA's press release of May 2026 gives Rs ${inr(cost.value)} crore for the expanded corridor: Phase 1 Rs 6,741 crore, Phase 2 Rs 7,326 crore and Phase 5A Rs 4,063 crore. The 2017 plan's cost was Rs ${inr(cost.history[0].value)} crore. AIIB approved a loan concept for the trains, signalling and power in April 2020; the final loan amounts are not published. In December 2026 MMRDA invited banks to lend Rs 3,250 crore for Phase 5A.`,
      grades: [
        { status: cost.status, source: cost.source_url },
        { status: funding.status, source: funding.source_url },
      ],
    },
    {
      id: 'builder',
      q: 'Who is building Line 5?',
      a: `MMRDA (Mumbai Metropolitan Region Development Authority) is building the line. ${firm('afcons').name} built Phase 1's viaduct and stations (package CA-28, awarded in January 2020), ${firm('rithwik').name} the Kasheli depot, and ${firm('titagarh').name} is building the trains and signalling (package CA-241, announced on ${formatDate(rs.procurement.date)}).`,
      grades: [
        { status: p.implementing_agency.status, source: p.implementing_agency.source_url },
        { status: firm('afcons').status, source: firm('afcons').source_url },
        { status: firm('titagarh').status, source: firm('titagarh').source_url },
      ],
    },
    {
      id: 'depot',
      q: 'Where is the Line 5 depot?',
      a: `At ${p.depot.value}, on about ${p.depot.area_ha} hectares, on Phase 1.`,
      grades: [{ status: p.depot.status, source: p.depot.source_url }],
    },
    {
      id: 'trains',
      q: 'Which trains will run on Line 5?',
      a: `${rs.procurement.manufacturer} is building ${rs.procurement.trains} six-car trains (${rs.procurement.coaches} coaches) at ${rs.procurement.built_at}, under package ${rs.procurement.package}, with the signalling and platform screen doors. MMRDA's figures: cars 3.2 m wide, and 1,756 people in a six-car train.`,
      grades: [
        { status: rs.procurement.status, source: rs.procurement.source_url },
        { status: rs.specs.status, source: rs.specs.source_url },
      ],
    },
    {
      id: 'riders',
      q: 'How many people will use Line 5?',
      a: `About ${p.daily_ridership_2031.display} riders a day by 2031, as projected. MMRDA's figures of 2026 put travel time 40 to 50% below the road; its Line 5 page, from the 2017 plan, still says 50 to 75%.`,
      grades: [
        { status: p.daily_ridership_2031.status, source: p.daily_ridership_2031.source_url },
        { status: travel.status, source: travel.source_url },
      ],
    },
    {
      id: 'names',
      q: 'What else is Metro Line 5 called?',
      a: `${p.name.value} is also called ${[p.name.also_known_as[0], ...p.name.also_known_as.slice(1).map((n) => `the ${n}`)].join(', ').replace(/, (?=[^,]*$)/, ' or ')}. Trade press treats Lines 5 and 12 as one Orange Line, a colour MMRDA announced in 2020; MMRDA's Line 5 page names no colour.`,
      grades: [
        { status: p.name.status, source: p.name.source_url },
        { status: colour.status, source: colour.source_url },
      ],
    },
  ];
}

function line4(line: Line): Answer[] {
  const { project: p, stations, timeline, tenders } = line;
  const base = lineBase(line.id);
  type Graded = { value: string; status: string; source_url: string };
  const x = p as unknown as {
    target_completion: Graded & { scope: string; rest_of_line: Graded };
    phases: (Graded & { length_km: number; stations: number; stations_note: string; alternatives: { value: string }[] })[];
    line_4a: { length_km: number; cost_crore: number; status: string; source_url: string; alternatives: { value: number }[]; cost_history: { value: number }[] };
    length_km: { value: number; with_4a_km: number; with_4a_source_url: string };
    completion_cost_crore_inr: { value: number; status: string; source_url: string; history: { value: number }[] };
    funding: Graded;
    depot: { value: string; area_ha: number; status: string; source_url: string; contract: Graded; interim: Graded };
    interchanges: { value: { station: string; connects_to: string }[]; lines: string[]; planned: { station: string; connects_to: string; status: string; source_url: string }[]; status: string; source_url: string };
    rolling_stock: { trains: number; cars_per_train: number; status: string; source_url: string; trial_trains: Graded };
    technical: { status: string; source_url: string };
    line_color: Graded;
    related_projects: { name: string; status: string; source_url: string }[];
  };
  const t = x.target_completion;
  const prog = p.progress;
  const cur = p.current_phase;
  const [ph1, ph2, ph3] = x.phases;
  const event = (id: string) => timeline.find((e) => e.id === id)!;
  const tender = (id: string) => tenders.find((e) => e.id === id)!;
  const list = (names: string[]) => `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
  const pcts = prog.items.map((i) => i.percent_complete);
  const main = stations.filter((s) => (s as { section?: string }).section === '4');
  const ext = stations.filter((s) => (s as { section?: string }).section === '4A');
  const dropped = event('stations-dropped');
  const rs = x.rolling_stock;
  return [
    {
      id: 'opening',
      q: 'When will Mumbai Metro Line 4 open?',
      a: `The first stretch, ${ph1.value}, is expected to open in January 2027, as reported. The safety commissioner (CMRS) began its final inspection of it on 12 Dec 2026, Lokmat reported on 16 Dec 2026, and the stretch opens once the safety certificate comes. MMRDA has announced no date. Three of its ten stations are not finished, Lokmat says; Metro Rail News (13 Dec 2026) says staircases were not finished at any of the ten. The site counts down to 31 Jan 2027 as a reported target. The CMRS cleared the trains in August 2026. Trial runs on this stretch began in September 2025. Earlier targets of December 2025, April 2026, around Diwali 2026 and the end of December 2026 have passed. For the rest of the line, the reported targets are ${t.rest_of_line.value}; the first of these has passed.`,
      grades: [
        { status: t.status, source: t.source_url },
        { status: cur.status, source: cur.source_url },
        { status: t.rest_of_line.status, source: t.rest_of_line.source_url },
      ],
    },
    {
      id: 'completion',
      q: 'When will all of Metro Line 4 be complete?',
      a: `MMRDA gives no completion date for the whole line. The targets reported in September 2025 are ${t.rest_of_line.value.replace(/,/, ', and')}; the first has passed, and we have found no newer date. MMRDA's progress table for ${formatDate(prog.as_of)} puts the civil work on the whole line at ${Math.min(...pcts)}% to ${Math.max(...pcts)}%.`,
      grades: [
        { status: t.rest_of_line.status, source: t.rest_of_line.source_url },
        { status: prog.status, source: prog.source_url },
      ],
    },
    {
      id: 'first-stations',
      q: 'Which stretch of Line 4 opens first?',
      a: `${ph1.value}, about ${ph1.length_km} km at the Thane end, with Line 4A. It has ${ph1.stations} stations: ${ph1.stations_note.replace(/\.$/, '')}. A report of August 2026, quoting an MMRDA official, names only 8 of them, without Manpada and Gowniwada; no source says whether those two open with the rest. Next, as reported in September 2025: ${ph2.value}, with ${ph2.stations} stations, then ${ph3.value}, with ${ph3.stations}. MMRDA itself names no phases.`,
      grades: [
        { status: ph1.status, source: ph1.source_url },
        { status: ph2.status, source: ph2.source_url },
      ],
    },
    {
      id: 'progress',
      q: 'How much of Line 4 is built?',
      a: `MMRDA's progress table for ${formatDate(prog.as_of)} covers the whole line and puts each civil activity at ${Math.min(...pcts)}% to ${Math.max(...pcts)}%: ${prog.items.map((i) => `${/^[A-Z][a-z]/.test(i.activity) ? i.activity.charAt(0).toLowerCase() + i.activity.slice(1) : i.activity} ${i.percent_complete}%`).join(', ')}. MMRDA publishes no figure by station or by stretch. The first stretch, Gaimukh to Cadbury Junction, is built and in trial runs; RDSO certified it on ${formatDate(event('rdso-certificate').date)}, as reported.`,
      grades: [
        { status: prog.status, source: prog.source_url },
        { status: cur.status, source: cur.source_url },
      ],
    },
    {
      id: 'route',
      q: 'What is the route of Metro Line 4?',
      a: `${p.route.value}. Line 4 is ${x.length_km.value} km long, fully elevated, with ${p.stations_count.value} stations; with Line 4A, MMRDA gives ${x.length_km.with_4a_km} km. The 2016 project report runs it along the Eastern Express Highway from Wadala to Mulund, then through Thane on Lal Bahadur Shastri Marg and Ghodbunder Road.`,
      grades: [
        { status: p.route.status, source: p.route.source_url },
        { status: x.technical.status, source: x.technical.source_url },
      ],
      more: { href: `${base}#map`, label: 'See the route on the map' },
    },
    {
      id: 'stations',
      q: 'Which stations are on Line 4?',
      a: `${main.length} on Line 4, in order from Wadala: ${main.map((s) => s.name).join(', ')}. Line 4A adds ${list(ext.map((s) => s.name))}. The 2016 plan also had Suman Nagar and Amar Mahal Junction; both were dropped in ${formatDate(dropped.date)}, for cost and lack of space, as reported.`,
      grades: [
        { status: p.stations_count.status, source: p.stations_count.source_url },
        { status: dropped.status, source: dropped.source_url },
      ],
      more: { href: `${base}stations/`, label: 'A page for every station' },
    },
    {
      id: 'line-4a',
      q: 'What is Line 4A?',
      a: `The extension of Line 4 from Kasarvadavali to Gaimukh, with ${list(ext.map((s) => s.name))} stations. Sources differ on its length: ${x.line_4a.length_km} km from MMRDA's figures of 2023, ${x.line_4a.alternatives[0].value} km in the 2017 project report, ${x.line_4a.alternatives[1].value} km in trade press. Its cost is reported as Rs ${inr(x.line_4a.cost_crore)} crore (Rs ${inr(x.line_4a.cost_history[0].value)} crore in the 2017 report). J Kumar holds its civil contract (package CA-54, Rs ${inr(tender('ca-54').awarded_value_crore!)} crore, ${formatDate(tender('ca-54').award_date)}). It is part of the first stretch to open, as reported.`,
      grades: [
        { status: x.line_4a.status, source: x.line_4a.source_url },
        { status: tender('ca-54').status, source: tender('ca-54').source_url },
      ],
    },
    {
      id: 'interchanges',
      q: 'Where does Line 4 meet other lines?',
      a: `${x.interchanges.value.map((i) => `At ${i.station}, with ${i.connects_to}`).join('. ')}. Planned or reported: ${x.interchanges.planned.map((i) => `at ${i.station}, ${i.connects_to}`).join('; ')}. MMRDA also names a connection with the Central Railway, but no source names the Line 4 station for it.`,
      grades: [
        { status: x.interchanges.status, source: x.interchanges.source_url },
        ...x.interchanges.planned.map((i) => ({ status: i.status, source: i.source_url })),
      ],
    },
    {
      id: 'cost',
      q: 'How much does Metro Line 4 cost?',
      a: `MMRDA gives a base cost of Rs ${inr(x.completion_cost_crore_inr.value)} crore for Line 4, including taxes and duties. With Line 4A's reported Rs ${inr(x.line_4a.cost_crore)} crore, that makes Rs ${inr(x.completion_cost_crore_inr.value + x.line_4a.cost_crore)} crore. The 2016 project report had Rs ${inr(x.completion_cost_crore_inr.history[0].value)} crore at March 2016 prices. Germany's KfW lends EUR 545 million for the systems of Lines 4 and 4A, the trains and ticketing among them; MMRDA pays the rest.`,
      grades: [
        { status: x.completion_cost_crore_inr.status, source: x.completion_cost_crore_inr.source_url },
        { status: x.line_4a.status, source: x.line_4a.source_url },
        { status: x.funding.status, source: x.funding.source_url },
      ],
    },
    {
      id: 'builder',
      q: 'Who is building Line 4?',
      a: `MMRDA (Mumbai Metropolitan Region Development Authority) is building the line. On ${formatDate(event('civil-award').date)} it gave the viaduct and stations to two joint ventures: Reliance Infrastructure and Astaldi (packages CA-08, CA-10 and CA-12) and Tata Projects and CHEC (CA-09 and CA-11). L&T holds the systems contract, with Alstom for the trains (CA-234), and the power and traction contract from Wadala to Cadbury Junction (CA-298).`,
      grades: [
        { status: p.implementing_agency.status, source: p.implementing_agency.source_url },
        { status: event('civil-award').status, source: event('civil-award').source_url },
        { status: tender('ca-234').status, source: tender('ca-234').source_url },
        { status: tender('ca-298').status, source: tender('ca-298').source_url },
      ],
    },
    {
      id: 'depot',
      q: 'Where is the Line 4 depot?',
      a: `At ${x.depot.value}, on ${x.depot.area_ha} hectares, shared with Lines 4A, 10 and 11. SEW Infrastructure and Vishwa Samudra Engineering hold its contract (package CA-160). The depot was not ready for the first stretch, so a pit line at Gaimukh serves it for now: two island platforms and four tracks. The safety commissioner inspected the pit line in August 2026.`,
      grades: [
        { status: x.depot.status, source: x.depot.source_url },
        { status: x.depot.contract.status, source: x.depot.contract.source_url },
        { status: x.depot.interim.status, source: x.depot.interim.source_url },
      ],
    },
    {
      id: 'trains',
      q: 'Which trains will run on Line 4?',
      a: `Alstom is building ${rs.trains} driverless ${rs.cars_per_train}-car Metropolis trains for Lines 4 and 4A, through L&T's systems contract (package CA-234), which also covers the signalling and platform screen doors. The first was unveiled at Alstom's factory at Sri City on ${formatDate(event('first-alstom-train').date)}, built in 14 months. It came to Mumbai by road, and MMRDA said on ${formatDate(event('first-alstom-train-at-mandale').date)} that it is at the Mandale depot. The first trial runs used two trains borrowed from Line 2A. An earlier order, for 234 cars from Bombardier, was cancelled in 2022.`,
      grades: [
        { status: rs.status, source: rs.source_url },
        { status: event('first-alstom-train-at-mandale').status, source: event('first-alstom-train-at-mandale').source_url },
        { status: rs.trial_trains.status, source: rs.trial_trains.source_url },
        { status: event('train-order-cancelled').status, source: event('train-order-cancelled').source_url },
      ],
      more: { href: `${base}#trains`, label: 'The trains' },
    },
    {
      id: 'riders',
      q: 'How many people will use Line 4?',
      a: `About ${p.daily_ridership_2031.display} riders a day by 2031, as projected. MMRDA says the line cuts travel time by 50% to 75%, depending on road conditions.`,
      grades: [
        { status: p.daily_ridership_2031.status, source: p.daily_ridership_2031.source_url },
        { status: p.travel_time_benefit.status, source: p.travel_time_benefit.source_url },
      ],
    },
    {
      id: 'names',
      q: 'What else is Metro Line 4 called?',
      a: `${p.name.value} is also called ${p.name.also_known_as[0]}, the ${p.name.also_known_as[1]} or the ${p.name.also_known_as[2]}. MMRDA gives its colour as the ${x.line_color.value}.`,
      grades: [{ status: p.name.status, source: p.name.source_url }],
    },
  ];
}

/** Line 12A: approved, not started. MMRDA has published nothing, so every answer rests on news reports. */
function line12a(line: Line): Answer[] {
  const { project: p, stations, timeline } = line;
  const base = lineBase(line.id);
  type Graded = { value: string; status: string; source_url: string };
  const x = p as unknown as {
    completion_cost_crore_inr: { value: number; status: string; source_url: string; history: { value: number }[] };
    funding: Graded;
    depot: Graded;
    interchanges: { value: { station: string; connects_to: string }[]; planned: { station: string; connects_to: string; status: string; source_url: string }[]; status: string; source_url: string };
    route: Graded;
    target_completion: Graded & { countdown_date: string };
    related_projects: { name: string; summary: string; status: string; source_url: string }[];
  };
  const event = (id: string) => timeline.find((e) => e.id === id)!;
  const approved = event('cabinet-committee');
  const announced = event('announced');
  const placed = stations.filter((s) => s.location.lat !== null);
  const list = (names: string[]) => `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
  const cost = x.completion_cost_crore_inr;
  const flyovers = x.related_projects[0];
  return [
    {
      id: 'approved',
      q: 'Is Metro Line 12A approved?',
      a: `Yes. The state Cabinet Infrastructure Committee, chaired by the Chief Minister, cleared it on ${formatDate(approved.date)} at Rs ${inr(cost.value)} crore, as reported. The State had first announced it, with an administrative approval of Rs ${inr(cost.history[0].value)} crore, in ${formatDate(announced.date)}. MMRDA will build it. No tender has been issued yet.`,
      grades: [
        { status: approved.status, source: approved.source_url },
        { status: announced.status, source: announced.source_url },
      ],
    },
    {
      id: 'opening',
      q: 'When will Line 12A be ready?',
      a: `The State set a deadline of three and a half years, as reported. No source says from which day it counts. Counted from the approval of ${formatDate(approved.date)}, it falls in ${formatDate(x.target_completion.value)}; the site counts down to ${formatDate(x.target_completion.countdown_date)}. Construction has not started.`,
      grades: [{ status: x.target_completion.status, source: x.target_completion.source_url }],
    },
    {
      id: 'route',
      q: 'What is the route of Metro Line 12A?',
      a: `${x.route.value}. It is ${p.length_km.value} km long with the link to the car shed, fully elevated, as reported. It runs on Kalyan-Shilphata Road from Manpada to Kalyan Phata, then by Dahisar Mori to Amandoot in Taloja, as MMRDA's route map shows. MMRDA has published no route file, so the map on this site is indicative.`,
      grades: [
        { status: x.route.status, source: x.route.source_url },
        { status: p.length_km.status, source: p.length_km.source_url },
      ],
      more: { href: `${base}#map`, label: 'See the indicative route on the map' },
    },
    {
      id: 'stations',
      q: 'Which stations are on Line 12A?',
      a: `${stations.length}, all elevated, in order from Manpada: ${stations.map((s) => s.name).join(', ')}, as MMRDA's route map of October 2026 shows them. MMRDA has published no station positions. On this site's map, ${list(placed.map((s) => s.name))} sit at their named places; the others are not yet mapped.`,
      grades: [{ status: p.stations_count.status, source: p.stations_count.source_url }],
      more: { href: `${base}stations/`, label: 'All Line 12A stations' },
    },
    {
      id: 'line-12',
      q: 'Is Line 12A the same as Line 12?',
      a: `No. Line 12 runs from Kalyan to Taloja and is being built. Line 12A is a separate, newer project: it starts at Manpada, a Line 12 station, runs along Kalyan-Shilphata Road to Kalyan Phata, and meets Line 12 again at Amandoot (Taloja), its last station. It also meets Line 12 at Katai Naka. Its figures are not counted in Line 12's. Between Katai Naka and Kalyan Phata it is reported to share track and stations with the proposed Line 14.`,
      grades: [
        { status: x.route.status, source: x.route.source_url },
        { status: x.interchanges.status, source: x.interchanges.source_url },
      ],
      more: { href: lineBase('line-12'), label: 'Line 12' },
    },
    {
      id: 'cost',
      q: 'How much will Line 12A cost?',
      a: `Rs ${inr(cost.value)} crore, as cleared on ${formatDate(approved.date)}. The figure includes ${flyovers.summary.split(':')[0].toLowerCase()}. No source splits it between the metro and the roads. In February 2026 the administrative approval was Rs ${inr(cost.history[0].value)} crore. ${x.funding.value}; no lender has been named yet.`,
      grades: [
        { status: cost.status, source: cost.source_url },
        { status: x.funding.status, source: x.funding.source_url },
      ],
    },
    {
      id: 'interchanges',
      q: 'Where does Line 12A connect to other lines?',
      a: `${x.interchanges.value.map((i) => `${i.station}: ${i.connects_to}`).join('. ')}. MMRDA lists these on X (October 2026). A spur to the Thane bullet train station is possible, as reported.`,
      grades: [
        { status: x.interchanges.status, source: x.interchanges.source_url },
        ...x.interchanges.planned.map((i) => ({ status: i.status, source: i.source_url })),
      ],
    },
  ];
}

/** Line 2B: Mandale to Chembur open, the rest under construction. The 'opening' answer is replaced by opening mode (withService). */
function line2b(line: Line): Answer[] {
  const { project: p, stations, timeline, tenders, droppedStations } = line;
  const base = lineBase(line.id);
  type Graded = { value: string; status: string; source_url: string };
  const x = p as unknown as {
    target_completion: Graded & { scope: string; rest_of_line: Graded };
    completion_cost_crore_inr: { value: number; status: string; source_url: string; history: { value: number }[] };
    funding: Graded;
    depot: { value: string; area_ha: number; status: string; source_url: string; contract: Graded };
    interchanges: { lines: string[]; planned: { station: string; connects_to: string; status: string; source_url: string }[]; status: string; source_url: string };
    stations_count: { value: number; status: string; source_url: string; alternatives: { value: number }[] };
    rolling_stock: { supplier: string; cars_per_train: number; status: string; source_url: string };
    line_color: Graded;
    related_projects: { name: string; summary: string; status: string; source_url: string }[];
  };
  const prog = p.progress;
  const event = (id: string) => timeline.find((e) => e.id === id)!;
  const tender = (id: string) => tenders.find((e) => e.id === id)!;
  const list = (names: string[]) => `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
  const [ph1, ph1a] = line.stages;
  const open1 = ph1.service!.opening!;
  const open1a = ph1a.service!.opening!;
  const openStations = stations.filter((s) => s.phase === 1 || s.phase === 2).reverse();
  const pct = (activity: string) => prog.items.find((i) => i.activity === activity)!.percent_complete;
  const cheetah = x.related_projects[0];
  return [
    {
      id: 'opening',
      q: 'When will Mumbai Metro Line 2B open?',
      a: 'Replaced by opening mode.',
      grades: [],
    },
    {
      id: 'open-stations',
      q: 'Which Line 2B stations are open?',
      a: `${openStations.length} of ${stations.length}: ${list(openStations.map((s) => s.name))}. MMRDA opened Phase I, Mandale to Diamond Garden (5.5 km, five stations), on ${formatDate(open1.date)}, and Phase IA, on to Chembur (0.29 km, one station), on ${formatDate(open1a.date)}. At Chembur the line meets the Harbour line, about 200 m away, and the Monorail at V N Purav Marg, about 100 m away, as reported.`,
      grades: [
        { status: open1.status, source: open1.source_url },
        { status: event('phase-1a-open').status, source: event('phase-1a-open').source_url },
      ],
      more: { href: `${base}stations/`, label: 'A page for every station' },
    },
    {
      id: 'rest',
      q: 'When will the rest of Line 2B open?',
      a: `MMRDA has announced no date. A report of April 2026 gives ${formatDate(x.target_completion.value)} as the scheduled completion of the next stretch, ${x.target_completion.scope}. The site counts down to that date. Earlier targets have passed: the end of 2019 when the plan was approved, October 2022 for the whole line, and summer 2026 for D N Nagar to Saraswat Nagar.`,
      grades: [
        { status: x.target_completion.status, source: x.target_completion.source_url },
        { status: event('mmrda-draft-plan').status, source: event('mmrda-draft-plan').source_url },
      ],
    },
    {
      id: 'progress',
      q: 'How much of Line 2B is built?',
      a: `MMRDA's progress table for ${formatDate(prog.as_of)} covers the whole line: ${prog.items.map((i) => `${/^Pi/.test(i.activity) ? i.activity.toLowerCase() : i.activity} ${i.percent_complete}%`).join(', ')}. The girders are the main work left, at ${pct('U and I girder works')}%. MMRDA publishes no figure by station or by stretch.`,
      grades: [{ status: prog.status, source: prog.source_url }],
    },
    {
      id: 'route',
      q: 'What is the route of Metro Line 2B?',
      a: `${p.route.value}. It is ${p.length_km.value} km long and fully elevated. From D N Nagar in Andheri, where it leaves Line 2A, it runs south along S V Road to Bandra, east through Bandra Kurla Complex to Kurla, then over the Central Railway and the Eastern Express Highway to Chembur and Mandale.`,
      grades: [{ status: p.route.status, source: p.route.source_url }],
      more: { href: `${base}#map`, label: 'See the route on the map' },
    },
    {
      id: 'stations',
      q: 'Which stations are on Line 2B?',
      a: `${stations.length}, all elevated, in order from ESIC Nagar: ${stations.map((s) => s.name).join(', ')}. MMRDA's feature table says ${x.stations_count.value}; its list still names 20, with National College, between Saraswat Nagar and Bandra Metro, which MMRDA's Authority dropped in 2023, as reported. An earlier plan also had Kurla Terminus, between SG Barve Marg and Kurla (E); it is not on MMRDA's list now.`,
      grades: [
        { status: x.stations_count.status, source: x.stations_count.source_url },
        ...droppedStations.map((s) => ({ status: s.construction_status.status, source: s.construction_status.source_url })),
      ],
      more: { href: `${base}stations/`, label: 'A page for every station' },
    },
    {
      id: 'interchanges',
      q: 'Where does Line 2B meet other lines?',
      a: `MMRDA names its connections: ${list(x.interchanges.lines)}. The stations, as reported: Lines 1 and 2A at D N Nagar, the suburban railway at Bandra, Kurla (E), Chembur and Mankhurd, Line 3 at Income Tax Office, the Monorail at Chembur, and Line 4 at Siddharth Colony, by EEH station.`,
      grades: [
        { status: x.interchanges.status, source: x.interchanges.source_url },
        ...x.interchanges.planned.map((i) => ({ status: i.status, source: i.source_url })),
      ],
    },
    {
      id: 'cost',
      q: 'How much does Metro Line 2B cost?',
      a: `MMRDA gives a completion cost of Rs ${inr(x.completion_cost_crore_inr.value)} crore, including state taxes, escalation and interest during construction: the project report's figure of 2016. No revised cost was found. In 2016 MMRDA planned to fund the civil works itself and the rest with the Asian Development Bank, as reported. The extension to Cheetah Camp adds Rs 205 crore, as reported.`,
      grades: [
        { status: x.completion_cost_crore_inr.status, source: x.completion_cost_crore_inr.source_url },
        { status: x.funding.status, source: x.funding.source_url },
        { status: cheetah.status, source: cheetah.source_url },
      ],
    },
    {
      id: 'builder',
      q: 'Who is building Line 2B?',
      a: `MMRDA. Three of the first civil contracts were ended in ${formatDate(event('contracts-ended').date)} for poor progress, and the work was tendered again. Today: NCC from Diamond Garden to Mandale (package CA-07, ${formatDate(tender('ca-07').award_date)}) and from MTNL Metro to Chembur (L2B-C102, ${formatDate(tender('l2b-c102').award_date)}); J Kumar Infraprojects from ESIC Nagar to ILFS (L2B-C101, Rs ${inr(tender('l2b-c101').awarded_value_crore!)} crore, ${formatDate(tender('l2b-c101').award_date)}); Ahluwalia Contracts for the Mandale depot (L2B-C103).`,
      grades: [
        { status: p.implementing_agency.status, source: p.implementing_agency.source_url },
        { status: event('contracts-ended').status, source: event('contracts-ended').source_url },
        { status: tender('l2b-c101').status, source: tender('l2b-c101').source_url },
        { status: tender('l2b-c102').status, source: tender('l2b-c102').source_url },
      ],
    },
    {
      id: 'depot',
      q: 'Where is the Line 2B depot?',
      a: `At ${x.depot.value}, on ${x.depot.area_ha} hectares (MMRDA). MMRDA shows the depot works complete. Ahluwalia Contracts built the balance works for Rs 530.32 crore; the depot is reported to take up to 72 trains of eight cars. Line 4's first trains are also reported to be kept here until Line 4's own depot is ready.`,
      grades: [
        { status: x.depot.status, source: x.depot.source_url },
        { status: x.depot.contract.status, source: x.depot.contract.source_url },
      ],
    },
    {
      id: 'trains',
      q: 'Which trains run on Line 2B?',
      a: `${x.rolling_stock.cars_per_train}-car trains made in India by ${x.rolling_stock.supplier}, as reported, with regenerative braking, CCTV, charging points and space for bicycles. No source gives how many trains run on Line 2B.`,
      grades: [{ status: x.rolling_stock.status, source: x.rolling_stock.source_url }],
    },
    {
      id: 'riders',
      q: 'How many people will use Line 2B?',
      a: `About ${p.daily_ridership_2031.display} riders a day by 2031, as MMRDA projects, with up to 38,509 an hour in the busiest direction. The open stretch started small: about 300 a day between Mandale and Diamond Garden in April 2026, before Chembur opened, as reported. MMRDA says the line cuts travel time by 50% to 75%, depending on road conditions.`,
      grades: [
        { status: p.daily_ridership_2031.status, source: p.daily_ridership_2031.source_url },
        { status: x.target_completion.status, source: x.target_completion.source_url },
      ],
    },
    {
      id: 'names',
      q: 'What else is Metro Line 2B called?',
      a: `${p.name.value} is also called ${p.name.also_known_as[0]}, the ${p.name.also_known_as[1]} or the ${p.name.also_known_as[2]}. MMRDA gives its colour as ${x.line_color.value}, the same as Line 2A, which it continues from D N Nagar.`,
      grades: [{ status: p.name.status, source: p.name.source_url }],
    },
  ];
}

/** Line 9: Dahisar (E) to Kashigaon open; the next three stations reported for January 2027. Facts shared with 7A are labelled so. */
function line9(line: Line): Answer[] {
  const { project: p, stations, timeline, tenders } = line;
  const base = lineBase(line.id);
  type Graded = { value: string; status: string; source_url: string };
  const x = p as unknown as {
    target_completion: Graded & { scope: string };
    length_km: { value: number; status: string; source_url: string; alternatives: { value: number }[] };
    completion_cost_crore_inr: { value: number; status: string; source_url: string };
    funding: Graded;
    depot: Graded;
    interchanges: { lines: string[]; status: string; source_url: string };
    rolling_stock: { status: string; source_url: string };
    line_color: Graded;
    technical: Graded;
  };
  const prog = p.progress;
  const event = (id: string) => timeline.find((e) => e.id === id)!;
  const tender = (id: string) => tenders.find((e) => e.id === id)!;
  const list = (names: string[]) => `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
  const [ph1, rest] = line.stages;
  const open1 = ph1.service!.opening!;
  const fares = ph1.service!.fares!;
  const openStations = stations.filter((s) => s.phase === 1);
  const restStations = stations.filter((s) => s.phase !== 1);
  const pct = (activity: string) => prog.items.find((i) => i.activity === activity)!.percent_complete;
  return [
    {
      id: 'opening',
      q: 'When will Mumbai Metro Line 9 open?',
      a: 'Replaced by opening mode.',
      grades: [],
    },
    {
      id: 'open-stations',
      q: 'Which Line 9 stations are open?',
      a: `${openStations.length} of ${stations.length}: ${list(openStations.map((s) => s.name))}. MMRDA opened Phase I, ${ph1.label!.replace(/^Phase I, /, '')} (4.7 km), on ${formatDate(open1.date)}; riders could board from the next day. Trains run through from Gundavali on Line 7, as reported; at the opening a ride cost Rs ${fares.min_inr} to Rs ${fares.max_inr} on Line 9 and Rs 50 from Gundavali to Kashigaon.`,
      grades: [
        { status: open1.status, source: open1.source_url },
        { status: fares.status, source: fares.source_url },
      ],
      more: { href: `${base}stations/`, label: 'A page for every station' },
    },
    {
      id: 'rest',
      q: 'When will Line 9 reach Bhayandar?',
      a: `The next stretch, ${x.target_completion.scope} (${list(restStations.slice(0, -1).map((s) => s.name))}), is reported for ${x.target_completion.value}: the Transport Minister gave the month after a visit on ${formatDate(event('phase-2-minister-visit').date)}. ${restStations.at(-1)!.name} is to follow within four to six months of that visit. The Commissioner of Metro Rail Safety began inspecting it on ${formatDate(event('phase-2-cmrs-inspection').date)} and, as reported on ${formatDate(event('phase-2-cmrs-three-stations').date)}, finished with three of the four new stations. Trains can carry riders once the safety certificate comes. Power was switched on along it from ${formatDate(event('phase-2-power').date)}. No day has been announced; the site counts down to the end of January. The earlier target was December 2026.`,
      grades: [
        { status: x.target_completion.status, source: x.target_completion.source_url },
        { status: event('phase-2-cmrs-inspection').status, source: event('phase-2-cmrs-inspection').source_url },
        { status: event('phase-2-cmrs-three-stations').status, source: event('phase-2-cmrs-three-stations').source_url },
        { status: event('phase-2-power').status, source: event('phase-2-power').source_url },
      ],
    },
    {
      id: 'progress',
      q: 'How much of Line 9 is built?',
      a: `Nearly all of it. MMRDA's table for ${formatDate(prog.as_of)} shows every viaduct item at 100% except U-girder erection (${pct('U-girder erection')}%), and the station items at 95% to 100%. The double-decker flyover's deck slab is at ${pct('Flyover, deck slab')}%. News reports of October 2026 put the rest of the line at 96%.`,
      grades: [{ status: prog.status, source: prog.source_url }],
    },
    {
      id: 'route',
      q: 'What is the route of Metro Line 9?',
      a: `${p.route.value}. It is fully elevated. From Dahisar (E), at the north end of Line 7, it runs north through Mira Road to Kashigaon, then west to Bhayandar (W). Near Bhayandar it shares a double-decker viaduct with a road flyover and crosses the Western Railway on a 65 m steel span. Sources give its length as ${x.length_km.value}, ${x.length_km.alternatives[0].value} or ${x.length_km.alternatives[1].value} km; MMRDA gives 13.581 km for Lines 9 and 7A together.`,
      grades: [
        { status: p.route.status, source: p.route.source_url },
        { status: x.length_km.status, source: x.length_km.source_url },
        { status: x.technical.status, source: x.technical.source_url },
      ],
      more: { href: `${base}#map`, label: 'See the route on the map' },
    },
    {
      id: 'stations',
      q: 'Which stations are on Line 9?',
      a: `${stations.length}, all elevated, in order from Dahisar (E): ${stations.map((s) => s.name).join(', ')}. MMRDA's alignment file of March 2025 still calls three of them by older names: Amar Palace (Miragaon), Zankar Company (Kashigaon) and Deepak Hospital (Meditiya Nagar).`,
      grades: [{ status: p.stations_count.status, source: p.stations_count.source_url }],
      more: { href: `${base}stations/`, label: 'A page for every station' },
    },
    {
      id: 'interchanges',
      q: 'Where does Line 9 meet other lines?',
      a: `At Dahisar (E), with Line 7, which its trains run through to, and Line 2A, as reported. MMRDA names the connections of Lines 9 and 7A together: ${list(x.interchanges.lines)}.`,
      grades: [{ status: x.interchanges.status, source: x.interchanges.source_url }],
    },
    {
      id: 'cost',
      q: 'How much does Metro Line 9 cost?',
      a: `MMRDA gives one cost for Lines 9 and 7A together: Rs ${inr(x.completion_cost_crore_inr.value)} crore, including state taxes and escalation. No figure for Line 9 alone was found. The civil contract for both lines is reported at Rs ${inr(tender('ca-48').awarded_value_crore!)} crore.`,
      grades: [
        { status: x.completion_cost_crore_inr.status, source: x.completion_cost_crore_inr.source_url },
        { status: tender('ca-48').status, source: tender('ca-48').source_url },
      ],
    },
    {
      id: 'builder',
      q: 'Who is building Line 9?',
      a: `MMRDA. J Kumar Infraprojects builds the viaduct, stations and flyover (package CA-48, ${formatDate(tender('ca-48').award_date)}, shared with 7A). Rahee Infratech has the track contract (CA-167, ${formatDate(tender('ca-167').award_date)}), Leena Powertech and Umesh Brothers bid lowest for the power (CA-176, with 7A), and Rithwik-Soma JV won the Dongri depot (CA-207), which MMRDA has since dropped, all as reported.`,
      grades: [
        { status: p.implementing_agency.status, source: p.implementing_agency.source_url },
        { status: tender('ca-48').status, source: tender('ca-48').source_url },
        { status: tender('ca-167').status, source: tender('ca-167').source_url },
        { status: tender('ca-207').status, source: tender('ca-207').source_url },
      ],
    },
    {
      id: 'depot',
      q: 'Where is the Line 9 depot?',
      a: `At Charkop, Line 7's depot, which is to serve Lines 7, 7A and 9 together. In November 2026 MMRDA dropped the separate depot at Dongri, near Uttan (Rs ${inr(tender('ca-207').awarded_value_crore!)} crore, awarded ${formatDate(tender('ca-207').award_date)}); about 12,000 trees there are spared. As reported.`,
      grades: [{ status: x.depot.status, source: x.depot.source_url }],
    },
    {
      id: 'riders',
      q: 'How many people will use Line 9?',
      a: `MMRDA projects ${p.daily_ridership_2031.display} riders a day by 2031 for Lines 9 and 7A together, with up to 30,389 an hour in the busiest direction. It says the lines cut travel time by 50% to 75%, depending on road conditions.`,
      grades: [{ status: p.daily_ridership_2031.status, source: p.daily_ridership_2031.source_url }],
    },
    {
      id: 'names',
      q: 'What else is Metro Line 9 called?',
      a: `${p.name.value} is also called ${p.name.also_known_as[0]} or the ${p.name.also_known_as[1]}: MMRDA calls it the extension of Line 7, whose colour is ${x.line_color.value}. ${rest.label} is called Phase II in the news.`,
      grades: [{ status: x.line_color.status, source: x.line_color.source_url }],
    },
  ];
}

/** Line 6: under construction, no stretch open; the depot land is disputed. */
function line6(line: Line): Answer[] {
  const { project: p, stations, timeline, tenders } = line;
  const base = lineBase(line.id);
  type Graded = { value: string; status: string; source_url: string };
  const x = p as unknown as {
    target_completion: Graded & { history: { value: string }[] };
    completion_cost_crore_inr: { value: number; status: string; source_url: string; history: { value: number }[] };
    funding: Graded;
    depot: { value: string; area_ha: number; status: string; source_url: string; contract: Graded; land: Graded; interim: Graded };
    interchanges: { value: { station: string; connects_to: string }[]; status: string; source_url: string };
    line_color: Graded;
    road_flyover: Graded;
    travel_time_benefit: Graded;
  };
  const prog = p.progress;
  const event = (id: string) => timeline.find((e) => e.id === id)!;
  const tender = (id: string) => tenders.find((e) => e.id === id)!;
  const pct = (activity: string) => prog.items.find((i) => i.activity === activity)!.percent_complete;
  const trains = line.rollingstock as unknown as { procurement: { trains: number; cars_per_train: number; manufacturer: string; contractor: string; status: string; source_url: string } } | undefined;
  return [
    {
      id: 'opening',
      q: 'When will Mumbai Metro Line 6 open?',
      a: `MMRDA has announced no date. The latest report, of August 2026, says MMRDA aims to run the line by ${x.target_completion.value}; no month, so the site counts down to the end of ${x.target_completion.value}. An earlier target, the second half of 2026, has passed. The Kanjurmarg depot is not built, so MMRDA plans to open with an elevated pit line at the Vikhroli end instead, as reported.`,
      grades: [
        { status: x.target_completion.status, source: x.target_completion.source_url },
        { status: x.depot.interim.status, source: x.depot.interim.source_url },
      ],
    },
    {
      id: 'progress',
      q: 'How much of Line 6 is built?',
      a: `MMRDA's progress table for ${formatDate(prog.as_of)} covers the whole line: ${prog.items.map((i) => `${/^U /.test(i.activity) ? i.activity : i.activity.toLowerCase()} ${i.percent_complete}%`).join(', ')}. The stations are the main civil work left, at ${pct('Station works')}%. MMRDA publishes no figure by station.`,
      grades: [{ status: prog.status, source: prog.source_url }],
    },
    {
      id: 'depot',
      q: 'What is the Kanjurmarg depot problem?',
      a: `MMRDA plans the depot at ${x.depot.value}, on ${x.depot.area_ha} hectares. The district collector handed about 15 ha to MMRDA in April 2023, but the Centre's salt department challenged it, and in October 2024 the High Court ordered status quo. The state has sent a proposal to the Centre; the land is still not handed over, as reported in August and September 2026. The depot contract went to Sam India Builtwell for Rs 547.45 crore in March 2024 and waits for the land. Pahadi Goregaon was the fallback site, but in November 2026 MMRDA dropped it too; the line is to run with a pit line and may share Line 4's maintenance works, as reported.`,
      grades: [
        { status: x.depot.status, source: x.depot.source_url },
        { status: x.depot.land.status, source: x.depot.land.source_url },
        { status: x.depot.contract.status, source: x.depot.contract.source_url },
        { status: 'reported', source: 'https://www.freepressjournal.in/mumbai/mmrda-scraps-uttan-dongri-and-pahadi-goregaon-car-shed-plans-12000-trees-to-be-spared' },
      ],
    },
    {
      id: 'route',
      q: 'What is the route of Metro Line 6?',
      a: `${p.route.value}. It is ${p.length_km.value} km long and fully elevated, and links the Western and Eastern Express Highways. Most of it runs on the median of the Jogeshwari-Vikhroli Link Road. ${x.road_flyover.value}.`,
      grades: [{ status: p.route.status, source: p.route.source_url }],
      more: { href: `${base}#map`, label: 'See the route on the map' },
    },
    {
      id: 'stations',
      q: 'Which stations are on Line 6?',
      a: `${stations.length}, all elevated, in order: ${stations.map((s) => s.name).join(', ')}.`,
      grades: [{ status: p.stations_count.status, source: p.stations_count.source_url }],
      more: { href: `${base}stations/`, label: 'A page for every station' },
    },
    {
      id: 'interchanges',
      q: 'Where does Line 6 meet other lines?',
      a: `${x.interchanges.value.map((i) => `${i.station}: ${i.connects_to}`).join('. ')}. MMRDA also names Line 3 'at Arey Colony Area', without the Line 6 station.`,
      grades: [{ status: x.interchanges.status, source: x.interchanges.source_url }],
    },
    {
      id: 'cost',
      q: 'How much does Metro Line 6 cost?',
      a: `MMRDA gives a completion cost of Rs ${inr(x.completion_cost_crore_inr.value)} crore. Trade press gives Rs ${inr(x.completion_cost_crore_inr.history[0].value)} crore. A New Development Bank loan pays for the trains and systems, as reported.`,
      grades: [
        { status: x.completion_cost_crore_inr.status, source: x.completion_cost_crore_inr.source_url },
        { status: x.funding.status, source: x.funding.source_url },
      ],
    },
    {
      id: 'builder',
      q: 'Who is building Line 6?',
      a: `MMRDA. The viaduct and stations: J Kumar Infraprojects from Swami Samarth Nagar to Shyam Nagar (BC-03, ${formatDate(tender('bc-03').award_date!)}) and from IIT Powai to Vikhroli (BC-01R1, Rs ${inr(tender('bc-01r1').awarded_value_crore!)} crore); MBZ-EIIL JV from Mahakali Caves to Powai Lake (BC-02R, Rs ${inr(tender('bc-02r').awarded_value_crore!)} crore). Station finishing: three packages from February 2025. Power and E&M: IRCON (CA-233). Trains and signalling: NCC with Titagarh (CA-232). All as reported.`,
      grades: [
        { status: p.implementing_agency.status, source: p.implementing_agency.source_url },
        { status: tender('bc-01r1').status, source: tender('bc-01r1').source_url },
        { status: tender('bc-02r').status, source: tender('bc-02r').source_url },
        { status: tender('ca-233').status, source: tender('ca-233').source_url },
      ],
    },
    ...(trains
      ? [
          {
            id: 'trains',
            q: 'Which trains will run on Line 6?',
            a: `${trains.procurement.trains} trains of ${trains.procurement.cars_per_train} cars, built by ${trains.procurement.manufacturer} for ${trains.procurement.contractor}, which holds the systems contract, as reported. A first train tender, for 108 cars, was cancelled by MMRDA on ${formatDate(event('ca-130-cancelled').date)}. No report of a train reaching Mumbai was found.`,
            grades: [
              { status: trains.procurement.status, source: trains.procurement.source_url },
              { status: event('ca-130-cancelled').status, source: event('ca-130-cancelled').source_url },
            ],
          },
        ]
      : []),
    {
      id: 'riders',
      q: 'How many people will use Line 6?',
      a: `About ${p.daily_ridership_2031.display} riders a day by 2031, as MMRDA projects, with up to 29,658 an hour in the busiest direction. MMRDA says the line saves 30 to 45 minutes between Andheri and the Eastern Express Highway.`,
      grades: [{ status: p.daily_ridership_2031.status, source: p.daily_ridership_2031.source_url }],
    },
    {
      id: 'names',
      q: 'What else is Metro Line 6 called?',
      a: `${p.name.value} is also called ${p.name.also_known_as[0]} or the ${p.name.also_known_as[1]}. MMRDA's page names no colour; trade press calls it the Pink Line, as reported.`,
      grades: [
        { status: p.name.status, source: p.name.source_url },
        { status: x.line_color.status, source: x.line_color.source_url },
      ],
    },
  ];
}

/** Line 7A: Line 7's extension to the airport, under construction; an airport height limit holds up part of it. */
function line7a(line: Line): Answer[] {
  const { project: p, stations, tenders } = line;
  const base = lineBase(line.id);
  type Graded = { value: string; status: string; source_url: string };
  const x = p as unknown as {
    target_completion: Graded;
    completion_cost_crore_inr: { value: number; status: string; source_url: string };
    length_km: { value: number; status: string; source_url: string; alternatives: { value: number; source_url: string }[]; underground_km: { value: number; status: string; source_url: string } };
    interchanges: { value: { station: string; connects_to: string }[]; status: string; source_url: string };
    incidents: { status: string; source_url: string; also_see?: string[] }[];
    line_color: Graded;
  };
  const prog = p.progress;
  const pct = (activity: string) => prog.items.find((i) => i.activity === activity)!.percent_complete;
  const tender = (id: string) => tenders.find((e) => e.id === id)!;
  const height = x.incidents[0];
  return [
    {
      id: 'opening',
      q: 'When will Mumbai Metro Line 7A open?',
      a: `MMRDA has announced no date. In October 2026 an MMRDA official told the Hindustan Times that trains could run from March 2028 at the earliest; the site counts down to the end of that month. An earlier trade press estimate said the third quarter of 2027, and an earlier report's December 2026 will not be met: the short mined tunnels had not started by August 2026, and the airport height limit near Airport Colony is not yet cleared.`,
      grades: [
        { status: x.target_completion.status, source: x.target_completion.source_url },
        { status: prog.status, source: prog.source_url },
      ],
    },
    {
      id: 'height',
      q: 'What is the Line 7A airport height problem?',
      a: `Near Airport Colony, the elevated stretch and the ramp are lower than the overhead wire needs: the airport's permits of 2024 set heights up to about 2.4 m below the design. Work in that area stopped, and up to about Rs 250 crore of work may have to be rebuilt. MMRDA blamed its general consultant for not flagging the limit. In October 2026 MMRDA restarted the work while the Airports Authority of India decides on a relaxation, and the airport operator's survey found the extra height does not block flight paths. No written clearance was reported by 21 Dec 2026. All as reported.`,
      grades: [{ status: height.status, source: height.source_url }, ...(height.also_see ?? []).slice(0, 1).map((u) => ({ status: 'reported', source: u }))],
    },
    {
      id: 'progress',
      q: 'How much of Line 7A is built?',
      a: `MMRDA's table for ${formatDate(prog.as_of)}: the viaduct is complete and both bored tunnels are done. Left: the airport station (roof slab ${pct('Airport station, roof slab')}%), the cut and cover box (base slab ${pct('Cut and cover, base slab')}%), the elevated ramp (${pct('Elevated ramp')}%) and the two short mined tunnels (${pct('Mined tunnels (NATM)')}%).`,
      grades: [{ status: prog.status, source: prog.source_url }],
    },
    {
      id: 'route',
      q: 'What is the route of Metro Line 7A?',
      a: `${p.route.value}. Sources give its length as ${x.length_km.value} km or ${x.length_km.alternatives[0].value} km; MMRDA gives ${x.length_km.underground_km.value} km of it as underground. It continues Line 7 from Gundavali south along the Western Express Highway to Airport Colony, then goes under the airport to Terminal 2.`,
      grades: [
        { status: p.route.status, source: p.route.source_url },
        { status: x.length_km.status, source: x.length_km.source_url },
      ],
      more: { href: `${base}#map`, label: 'See the route on the map' },
    },
    {
      id: 'stations',
      q: 'Which stations are on Line 7A?',
      a: `${stations.length}: ${stations.map((s) => `${s.name} (${s.type.toLowerCase()})`).join(' and ')}, at the airport's Terminal 2.`,
      grades: [{ status: p.stations_count.status, source: p.stations_count.source_url }],
      more: { href: `${base}stations/`, label: 'A page for every station' },
    },
    {
      id: 'interchanges',
      q: 'Where does Line 7A meet other lines?',
      a: `It continues Line 7 from Gundavali, so Line 7's trains are to run through to the airport. ${x.interchanges.value.map((i) => `${i.station}: ${i.connects_to}`).join('. ')}, as reported.`,
      grades: [{ status: x.interchanges.status, source: x.interchanges.source_url }],
    },
    {
      id: 'cost',
      q: 'How much does Metro Line 7A cost?',
      a: `MMRDA gives one cost for Lines 9 and 7A together: Rs ${inr(x.completion_cost_crore_inr.value)} crore, including state taxes and escalation. For 7A alone, a report of August 2026 gives Rs 812 crore; the civil contract alone is reported at Rs ${inr(tender('ca-48').awarded_value_crore!)} crore. No MMRDA figure for 7A alone was found.`,
      grades: [
        { status: x.completion_cost_crore_inr.status, source: x.completion_cost_crore_inr.source_url },
        { status: tender('ca-48').status, source: tender('ca-48').source_url },
      ],
    },
    {
      id: 'builder',
      q: 'Who is building Line 7A?',
      a: `MMRDA. J Kumar Infraprojects holds the civil contract (CA-48, ${formatDate(tender('ca-48').award_date!)}): viaduct, ramp, tunnels and both stations. Its two tunnel boring machines, Disha and Dhruv, finished in April and July 2025. Power and overhead wire for Lines 9 and 7A: the Leena Powertech-Umesh Brothers JV (CA-176). All as reported.`,
      grades: [
        { status: p.implementing_agency.status, source: p.implementing_agency.source_url },
        { status: tender('ca-48').status, source: tender('ca-48').source_url },
        { status: tender('ca-176').status, source: tender('ca-176').source_url },
      ],
    },
    {
      id: 'riders',
      q: 'How many people will use Line 7A?',
      a: `MMRDA gives one figure for Lines 9 and 7A together: about ${p.daily_ridership_2031.display} riders a day by 2031. No figure for 7A alone.`,
      grades: [{ status: p.daily_ridership_2031.status, source: p.daily_ridership_2031.source_url }],
    },
    {
      id: 'names',
      q: 'What else is Metro Line 7A called?',
      a: `${p.name.value} is also called ${p.name.also_known_as.join(', ')}. MMRDA calls it the extension of Line 7, whose colour is ${x.line_color.value}.`,
      grades: [{ status: x.line_color.status, source: x.line_color.source_url }],
    },
  ];
}

function thaneRing(line: Line): Answer[] {
  const { project: p, stations, tenders, timeline } = line;
  const base = lineBase(line.id);
  type Graded = { value: string | null; status: string; source_url: string | null };
  const x = p as unknown as {
    target_completion: Graded;
    completion_cost_crore_inr: { value: number; status: string; source_url: string };
    funding: Graded;
    depot: Graded;
    interchanges: { value: { station: string; connects_to: string }[]; status: string; source_url: string };
    incidents: { status: string; source_url: string; value: string }[];
    line_color: Graded;
    current_phase: Graded;
    technical: Graded & { notes: string };
  };
  const tender = (id: string) => tenders.find((e) => e.id === id)!;
  const event = (id: string) => timeline.find((e) => e.id === id)!;
  const underground = stations.filter((s) => s.type === 'Underground').map((s) => s.name);
  const c01 = tender('c-01');
  const piling = event('piling');
  const testPile = event('test-pile');
  const trees = x.incidents[0];
  return [
    {
      id: 'opening',
      q: 'When will the Thane Ring Metro open?',
      a: `MahaMetro's managing director gave September 2029 as the target in October 2026, if the Thane Municipal Corporation hands over land and sites on time; the Union Cabinet said in August 2024 that the project was likely to be completed by 2029. The site counts down to the end of September 2029. No date for a first stretch has been announced.`,
      grades: [
        { status: x.target_completion.status, source: x.target_completion.source_url },
        { status: p.name.status, source: p.name.source_url },
      ],
    },
    {
      id: 'progress',
      q: 'Has work on the Thane Ring Metro started?',
      a: `Yes, at the very start. The viaduct contract was awarded on ${formatDate(c01.award_date!)} (reported). MahaMetro's photos show the first test pile on ${formatDate(testPile.date)}, and piling for the viaduct was reported to have begun on ${formatDate(piling.date)}. The station contracts are still out to tender. MahaMetro publishes no progress figures.`,
      grades: [
        { status: c01.status, source: c01.source_url },
        { status: testPile.status, source: testPile.source_url },
        { status: piling.status, source: piling.source_url },
      ],
    },
    {
      id: 'route',
      q: 'What is the route of the Thane Ring Metro?',
      a: `${p.route.value}. The Cabinet gives ${p.length_km.value} km, ${p.length_km.structure}; the centre line on MahaMetro's map is 27.45 km round. The ring runs on the west side of Thane, between the Ulhas creek and Sanjay Gandhi National Park.`,
      grades: [
        { status: p.route.status, source: p.route.source_url },
        { status: p.length_km.status, source: p.length_km.source_url },
      ],
      more: { href: `${base}#map`, label: 'See the ring on the map' },
    },
    {
      id: 'stations',
      q: 'Which stations are on the Thane Ring Metro?',
      a: `${stations.length}, in MahaMetro's order: ${stations.map((s) => s.name).join(', ')}, and back to ${stations[0].name}. ${underground.join(' and ')} are underground; the other ${stations.length - underground.length} are elevated.`,
      grades: [
        { status: p.stations_count.status, source: p.stations_count.source_url },
        { status: 'verified', source: 'https://thanemetrorail.com/route-map' },
      ],
      more: { href: `${base}stations/`, label: 'A page for every station' },
    },
    {
      id: 'interchanges',
      q: 'Where does the Thane Ring Metro meet other lines?',
      a: `${x.interchanges.value.map((i) => `${i.station}: ${i.connects_to}`).join('. ')}. The distances are from MahaMetro's map. Lokmat (22 Sep 2026) names Dongripada for the link with Line 4 and Balkum Naka for Line 5. Neither MahaMetro nor MMRDA has named an interchange station, so all of this is as reported.`,
      grades: [{ status: x.interchanges.status, source: x.interchanges.source_url }],
    },
    {
      id: 'cost',
      q: 'How much does the Thane Ring Metro cost, and who pays?',
      a: `Rs ${inr(x.completion_cost_crore_inr.value)} crore, the Union Cabinet's estimate of August 2024. ${x.funding.value}. ADB and KfW teams visited in April 2026; no loan has been announced.`,
      grades: [
        { status: x.completion_cost_crore_inr.status, source: x.completion_cost_crore_inr.source_url },
        { status: x.funding.status, source: x.funding.source_url },
      ],
    },
    {
      id: 'builder',
      q: 'Who is building the Thane Ring Metro?',
      a: `MahaMetro (Maharashtra Metro Rail Corporation), not MMRDA. The HG Infra and Kalpataru joint venture holds the viaduct contract, Rs ${inr(c01.awarded_value_crore!)} crore for ${c01.scope.charAt(0).toLowerCase()}${c01.scope.slice(1)} (reported). AECOM India and Nippon Koei India are the general consultants (Rs ${inr(tender('general-consultant').awarded_value_crore!)} crore).`,
      grades: [
        { status: p.implementing_agency.status, source: p.implementing_agency.source_url },
        { status: c01.status, source: c01.source_url },
        { status: tender('general-consultant').status, source: tender('general-consultant').source_url },
      ],
    },
    {
      id: 'trees',
      q: 'How many trees will the Thane Ring Metro cut?',
      a: `${trees.value} All as reported.`,
      grades: [{ status: trees.status, source: trees.source_url }],
    },
    {
      id: 'riders',
      q: 'How many people will use the Thane Ring Metro?',
      a: `The Union Cabinet's estimate: ${p.daily_ridership_2031.display} riders a day in 2029, 7.61 lakh in 2035 and 8.72 lakh in 2045.`,
      grades: [{ status: p.daily_ridership_2031.status, source: p.daily_ridership_2031.source_url }],
    },
    {
      id: 'depot',
      q: 'Where is the Thane Ring Metro depot?',
      a: `At ${x.depot.value}. A link of about 2 km leaves the ring between Waghbil and Waterfront (MahaMetro's map and tenders). MahaMetro invited bids to build it on 24 Dec 2026: about Rs 299 crore with GST, in 24 months. Bids are due by 25 Feb 2027.`,
      grades: [{ status: x.depot.status, source: x.depot.source_url }],
    },
  ];
}

const sets: Record<string, (line: Line) => Answer[]> = { 'line-12': line12, 'line-12a': line12a, 'line-5': line5, 'line-4': line4, 'line-2b': line2b, 'line-6': line6, 'line-7a': line7a, 'line-9': line9, 'thane-ring': thaneRing };

/**
 * Opening mode: once the line's first section has an announced or past opening date, that date answers
 * "when will it open", and the train times, frequency and fares known so far answer a question of their own.
 */
function withService(line: Line, answers: Answer[]): Answer[] {
  const sec = line.stages[0];
  const opened = openedOf(sec);
  const opening = opened ?? announcedOf(sec);
  if (!sec || !opening) return answers;
  const name = sectionName(line, sec);
  const label = line.info.label;
  const rest = (line.project.target_completion as { rest_of_line?: { value: string; status: string; source_url: string } }).rest_of_line;
  const when: Answer = {
    id: 'opening',
    q: opened ? `When did Mumbai Metro ${label} open?` : `When will Mumbai Metro ${label} open?`,
    a: `${sectionSubject(line, sec)} ${opened ? 'opened' : 'opens'} to riders on ${formatDate(opening.date)}.${rest ? ` The rest of the line has a reported target of ${rest.value}.` : ''}`,
    grades: [{ status: opening.status, source: opening.source_url }, ...(rest ? [{ status: rest.status, source: rest.source_url }] : [])],
  };
  const { hours, frequency, fares } = sec.service!;
  const facts = [
    hours && `Trains run from ${clock(hours.first)} to ${clock(hours.last)}.`,
    frequency && `A train comes every ${frequencyText(frequency)}.`,
    fares && (fares.min_inr === fares.max_inr ? `A single fare costs Rs ${inr(fares.min_inr)}.` : `A single fare costs Rs ${inr(fares.min_inr)} to Rs ${inr(fares.max_inr)}.`),
  ].filter(Boolean);
  const riding: Answer | undefined = facts.length
    ? {
        id: 'riding',
        q: `What are the train times and fares on ${label}?`,
        a: `On ${name}: ${facts.join(' ')}`,
        grades: [hours, frequency, fares].filter((f) => f !== null).map((f) => ({ status: f!.status, source: f!.source_url })),
      }
    : undefined;
  return answers.flatMap((x) => (x.id === 'opening' ? (riding ? [when, riding] : [when]) : [x]));
}

/** A line's status answers, or undefined when it has no status page. */
export function answersFor(line: Line): Answer[] | undefined {
  const set = sets[line.id]?.(line);
  return set && withService(line, set);
}

/** Whether the line has a status page. */
export const hasStatusPage = (line: Line) => line.id in sets;
