/** Station exits for /experiments/exits/: two Line 3 stations so far. Letters and places: MMRCL's station pages. Positions: OpenStreetMap, and MMRCL's printed map for Marol Naka B1 and B2. */
export interface Exit {
  id: string;
  /** Which end of the platform: 'cuffe' is the end that points to Cuffe Parade. Read from the map, not checked in the station. */
  end: 'cuffe' | 'aarey';
  /** The corner, in words a visitor can use on the street. null: we do not know yet. */
  side: string | null;
  /** Left or right of a passenger who faces Cuffe Parade. */
  hand?: 'left' | 'right';
  to: string[];
  lift: string | null;
  note?: string;
  /** The one place the note is about. */
  noteFor?: string;
}
export interface Station { id: string; name: string; source: string; rule: string; road: string; exits: Exit[]; }
const LIFT = 'The open map shows a lift here. Not checked yet.';
export const checked = '28 December 2026';
export const stations: Station[] = [
  {
    id: 'marol-naka', name: 'Marol Naka', source: 'https://mmrcl.com/station/MNK', road: 'Andheri Kurla Road',
    rule: 'A is south of Andheri Kurla Road, B is north of it. 1 is on the east side, 2 on the west side.',
    exits: [
      { id: 'A1', end: 'cuffe', side: 'South of the road, east side', hand: 'left', to: ['Line 1 (Blue Line) station', 'Andheri Kurla Road'], lift: LIFT },
      { id: 'A2', end: 'cuffe', side: 'South of the road, west side', hand: 'right', to: ['Andheri Kurla Road', 'International Airport'], lift: LIFT, note: 'For the airport terminals, stay on Line 3: T2 is the next stop towards Cuffe Parade.', noteFor: 'International Airport' },
      { id: 'B1', end: 'aarey', side: 'North of the road, east side', hand: 'left', to: ['Line 1 (Blue Line) station', 'Pearl Academy'], lift: null },
      { id: 'B2', end: 'aarey', side: 'North of the road, west side', hand: 'right', to: ['Marol Fire Brigade', 'Marol Maroshi Road'], lift: null },
    ],
  },
  {
    id: 'csmt', name: 'CSMT', source: 'https://mmrcl.com/en/station/CSTM', road: 'Mahapalika Marg',
    rule: 'A exits are at the CSMT railway station end. B exits are at the Metro INOX end.',
    exits: [
      { id: 'A1', end: 'cuffe', side: null, to: ['BMC head office', "Chief Metropolitan Magistrate's Court"], lift: null },
      { id: 'A2', end: 'cuffe', side: 'In the CST Subway, under the road', to: ['CSMT railway station', 'Manish Market', 'General Post Office (GPO)'], lift: null, note: 'You come out in the pedestrian subway. Follow it to the trains.', noteFor: 'CSMT railway station' },
      { id: 'A3', end: 'cuffe', side: 'South of Mahapalika Marg', to: ['Small Causes Court', 'Bombay Gymkhana', 'Ballard Estate and Fort'], lift: LIFT },
      { id: 'A4', end: 'cuffe', side: null, to: ['Press Club', 'Azad Maidan'], lift: null },
      { id: 'B1', end: 'aarey', side: 'North of Mahapalika Marg', to: ['Cama Hospital', "St. Xavier's College"], lift: LIFT },
      { id: 'B2', end: 'aarey', side: 'South of Mahapalika Marg', to: ['Metro INOX cinema', 'Bombay Hospital'], lift: null },
    ],
  },
];
