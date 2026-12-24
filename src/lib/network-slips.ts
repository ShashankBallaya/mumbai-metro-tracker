/** What the hub's register and the map stage (src/components/NetworkStage.astro) both say about a line of the index. */
import { network, STAGES, type NetworkLine, type Stage } from './network';

// Figures as the source gives them (32.32 km stays 32.32), at most two decimals.
export const km = (v: number | null) => (v === null ? null : `${v.toLocaleString('en-IN', { maximumFractionDigits: 2 })} km`);
const rank = (s: Stage) => STAGES.findIndex((x) => x.id === s);
/** Where a line's work stands: the most advanced stage among its parts not yet running. A line with one
 *  stretch open and another being built (2B, 9) is filed with the work still going on, as partly open. */
export const workStage = (l: NetworkLine): Stage => {
  const unfinished = l.parts.filter((p) => p.stage !== 'operational').map((p) => p.stage);
  return unfinished.length ? unfinished.sort((a, b) => rank(a) - rank(b))[0] : 'operational';
};
export const partlyOpen = (l: NetworkLine) => workStage(l) !== 'operational' && l.parts.some((p) => p.stage === 'operational');
export const mark = (l: NetworkLine) => l.number.replace(/^NM/, 'N');
export const stageLabel = (s: Stage) => STAGES.find((x) => x.id === s)!.label;
export const stageShort = (s: Stage) => STAGES.find((x) => x.id === s)!.short;
export const colourStyle = (l: NetworkLine) => (l.colour ? `--c:var(--${l.colour});--on-c:var(--on-${l.colour})` : undefined);
/** The register runs from what is being built to what is only an idea; running lines close it. */
export const ORDER: Stage[] = ['under_construction', 'planned', 'proposed', 'operational', 'future'];

/** The ride only, until the owner takes them for the whole site: MMRDA's 2020 colours for the lines that had none
    (reported by The Metro Rail Guy, 29 Feb 2020). The tokens are in src/styles/ride.css. */
const RIDE_COLOURS: Record<string, string> = { 'line-10': 'line-4', 'line-11': 'line-4', 'line-13': 'line-13', 'line-14': 'line-14' };
export const rideNetwork = network.map((l) => (RIDE_COLOURS[l.id] ? { ...l, colour: RIDE_COLOURS[l.id] } : l));
