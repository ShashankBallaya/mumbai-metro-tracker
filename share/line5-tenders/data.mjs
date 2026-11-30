// Facts for the three Line 5 civil tenders, read from MMRDA's bid documents
// (downloaded 5 Nov 2026 from mahatenders.gov.in). Chainages in metres.
// Main-line chainage zero is the Phase 1 environmental report's zero.
// "US" chainage is the Ulhasnagar spur's own line chainage in CA-314.

export const dates = {
  corrigendum: 'Corrigendum 2, 4 Nov 2026',
  prebid: '20 Nov 2026, 3 PM',
  due: '8 Dec 2026, 3 PM',
  opening: '10 Dec 2026, 12 noon',
};

// Segment kinds: elevated, integrated (metro on a road flyover), ramp, cutcover, tunnel, bridge, special.
export const tenders = {
  'ca-317': {
    ref: 'CA-317',
    title: 'Dhamankar Naka to Rajnouli',
    pkg: 'Phase 2, package 1',
    from: 12200, to: 17860,
    lengthKm: 5.66,
    stationsLine: '2 stations',
    stationsSub: '1 underground, 1 elevated',
    emdCr: 8.96,
    estimateCr: 1793,
    facts: [
      'Twin tunnels, 5.8 m inside, bored by two TBMs from Temghar towards Dhamankar Naka. Bhiwandi station box: 225 m by 24 m.',
      'A 76 m bow-string span over the Mumbai-Nashik highway at Rajnouli Junction ends the package.',
      '48 months to build, the first 12 for land and permissions. Bids open 10 Dec 2026.',
    ],
    // Chainages from the CA-317 plan sheets (Volume V, parts X and IX) and the CA-314 key plan.
    segments: [
      { kind: 'elevated', from: 12200, to: 12975, label: 'Elevated 775 m' },
      { kind: 'ramp', from: 12975, to: 13470 },
      { kind: 'cutcover', from: 13470, to: 13500 },
      { kind: 'tunnel', from: 13500, to: 15960, label: 'Tunnel, 2.46 km' },
      { kind: 'cutcover', from: 15960, to: 16240, label: 'Cut and cover 280 m' },
      { kind: 'ramp', from: 16240, to: 16540 },
      { kind: 'elevated', from: 16540, to: 17784, label: 'Elevated 1.24 km' },
      { kind: 'special', from: 17784, to: 17860 },
    ],
    stations: [
      // 224 m x 24 m underground box
      { name: 'Bhiwandi', at: 14220, len: 225 },
      // Two sheets give 17,371.93; two others 17,355.
      { name: 'Temghar', at: 17372 },
    ],
  },
  'ca-318': {
    ref: 'CA-318',
    title: 'Rajnouli Junction to Bhoirwadi',
    pkg: 'Phases 2 and 3, package 2',
    from: 17860, to: 26140,
    lengthKm: 8.28,
    stationsLine: '7 stations',
    stationsSub: 'all elevated',
    emdCr: 7.20,
    facts: [
      'Rajnouli to the Ulhas: the road flyover and the metro share one structure for 4.14 km, with 4 stations on it.',
      'The creek bridge into Durgadi is a balanced cantilever: main spans of 69 m, 105 m and 69 m.',
      '48 months to build, the first 12 for land and permissions. Bids open 10 Dec 2026.',
    ],
    estimateCr: 1439,
    segments: [
      { kind: 'integrated', from: 17860, to: 22000, label: 'Flyover and metro on one structure, 4.14 km' },
      { kind: 'integrated', from: 22000, to: 22145 },
      { kind: 'elevated', from: 22145, to: 22173 },
      { kind: 'bridge', from: 22173, to: 22553, label: 'Ulhas creek bridge, 380 m' },
      { kind: 'elevated', from: 22553, to: 26140, label: 'Elevated' },
    ],
    stations: [
      { name: 'Rajnouli', at: 18308 },
      { name: 'Gove Gaon', at: 19540 },
      { name: 'Kon Gaon West', at: 20805 },
      { name: 'Kon Gaon East', at: 21921 },
      { name: 'Durgadi', at: 23098 },
      { name: 'Khadakpada', at: 24605 },
      { name: 'Bhoirwadi', at: 25875 },
    ],
  },
  'ca-314': {
    ref: 'CA-314',
    title: 'Line 5A: Kalyan and Ulhasnagar',
    pkg: 'Phase 3 and Line 5A',
    lengthKm: 7.81,
    stationsLine: '4 stations',
    stationsSub: '1 elevated, 3 double-decker',
    emdCr: 6.66,
    facts: [
      'Part A carries the main line on from Bhoirwadi towards Kalyan station, which is in another package.',
      'Part B is a double-decker: a road flyover with the metro on the same piers, joined to the Valdhuni flyover.',
      '48 months to build, the first 12 for land and permissions. Bids open 10 Dec 2026.',
    ],
    estimateCr: 1332,
    parts: [
      {
        name: 'Part A', sub: 'Bhoirwadi to Kalyan', from: 26140, to: 29065,
        segments: [{ kind: 'elevated', from: 26140, to: 29065, label: 'Elevated, 2.93 km' }],
        stations: [{ name: 'Shivaji Maharaj Path', at: 27820 }],
      },
      {
        name: 'Part B', sub: 'Ulhasnagar spur', from: 26560, to: 31448,
        segments: [
          // Spur ch. 0+383 = US ch. 26,560, so spur ch. 0 = US ch. 26,177.
          { kind: 'elevated', from: 26560, to: 27679 },
          { kind: 'bridge', from: 27679, to: 27877, label: 'Valdhuni river' },
          { kind: 'elevated', from: 27877, to: 28037 },
          { kind: 'integrated', from: 28037, to: 31448, label: 'Flyover and metro on one structure, 3.41 km' },
        ],
        stations: [
          { name: 'Shanti Nagar', at: 28226 },
          { name: 'Shivaji Maharaj Chowk', at: 29606 },
          { name: 'Ulhasnagar', at: 30856 },
        ],
      },
    ],
  },
};
