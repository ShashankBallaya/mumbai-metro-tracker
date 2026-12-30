/** Each covered line's next target date, soonest first: the phone's "Next to open" board and place strip. */
import { getLine, lines, type Grade } from './data';

interface Target {
  value: string;
  countdown_date?: string;
  precision?: string;
  scope?: string;
  status: Grade;
}

const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
/** A target known only to the year stays a year ("2027"), never a month nobody gave. */
const when = (t: Target) =>
  t.precision === 'year'
    ? t.countdown_date!.slice(0, 4)
    : new Date(`${t.countdown_date}T00:00:00Z`).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });

export const nextTargets = lines
  .map((info) => ({ info, target: (getLine(info.id).project as unknown as { target_completion?: Target }).target_completion }))
  .filter((x): x is { info: (typeof lines)[number]; target: Target } => Boolean(x.target?.countdown_date && x.target.countdown_date >= today))
  .sort((a, b) => (a.target.countdown_date! < b.target.countdown_date! ? -1 : 1))
  .map(({ info, target }) => ({
    id: info.id,
    // "Phase 1, Kapurbawdi to Dhamankar Naka" reads as its stretch; a whole line reads as its route.
    stretch: target.scope && !/^The whole/.test(target.scope) ? target.scope.replace(/^Phase \w+, /, '').replace(/, [\d.]+ km$/, '') : info.route_short,
    when: when(target),
    status: target.status,
  }));
