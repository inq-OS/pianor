/**
 * How hard a bar turned out for the people who played it, held against the score the notes give it (core_08 rule 23): the
 * outside check that needs no exam board. Each bar's first play of a day (`coldBars`, core_22 rule 22) is one answer: the
 * notes right at the first key. The chance of a right key is taken as the player's level, less the bar's difficulty, less
 * what more speed costs, plus what each earlier day on that bar gave (a many-facet Rasch model, fitted with a small pull
 * towards the middle so a bar played once cannot stand far out). The same reading serves the simulated students of the
 * auto-player and a real player's export; the two are never pooled. Pure; `play-difficulty-cli.ts` is the command.
 */
import type { Chart } from '../../src/core/chart';
import { tieLinks } from '../../src/core/chart/ties';
import type { DayString } from '../../src/core/contracts';
import { coldBarsOf, type ColdPlayer } from '../../src/core/progression/coldBars';
import type { ColdBar, PracticeLog } from '../../src/core/progression/practiceLog';
import { solve, spearman } from './fitting';
import { fitPlaces, type Rating } from './oneModel';

/** AX-3 provisional: first plays a bar needs before it is measured, measured bars before anything is concluded, and how alike the two halves of the days must rank them. */
export const PLAYED_RULES = { minPlays: 5, minBars: 30, minAlike: 0.5 } as const;

/** One bar's first play of a day by one player. */
export interface Answer {
  player: string;
  /** `<piece>#<bar>`, with the hand when one hand alone was asked: each hand of a bar is hard in its own way. */
  bar: string;
  day: DayString;
  notes: number;
  right: number;
  /** Doublings of the written tempo: 0 at full speed, -1 at half. */
  speed: number;
  /** Tempo mode, the piece not waiting for the player. */
  timed: number;
  /** ln(1 + earlier days on this bar). */
  seen: number;
}

export function barKey(cold: Pick<ColdBar, 'pieceId' | 'bar' | 'hand'>): string {
  return `${cold.pieceId}#${cold.bar}${cold.hand ? ` ${cold.hand}` : ''}`;
}

/** A player's log as answers. A first play kept before its speed was is left out and counted: at half speed it would read as an easy bar. */
export function answersOf(player: string, log: PracticeLog, dayOf: (iso: string) => DayString, whose: ColdPlayer): { answers: Answer[]; noSpeed: number } {
  const pieces = [...new Set([...log.bars, ...(log.coldBars ?? [])].map((p) => p.pieceId))].sort();
  const answers: Answer[] = [];
  let noSpeed = 0;
  for (const piece of pieces) {
    const days = new Map<string, number>();
    for (const cold of coldBarsOf(log, piece, dayOf, whose)) {
      const bar = barKey(cold);
      const before = days.get(bar) ?? 0;
      days.set(bar, before + 1);
      if (cold.tempoPercent === undefined) noSpeed++;
      else answers.push({ player, bar, day: dayOf(cold.at), notes: cold.notes, right: cold.firstTry, speed: Math.log2(cold.tempoPercent / 100), timed: cold.mode === 'tempo' ? 1 : 0, seen: Math.log1p(before) });
    }
  }
  return { answers, noSpeed };
}

/** How far from the middle a bar or a player is expected to stand (logits), the pull of the fit. */
const SPREAD = 1;
/**
 * AX-3 provisional: what a doubling of speed is taken to cost before the plays say (logits), and how far it may be from that. A
 * player slows down where a bar is hard, so few plays alone would say that slow playing makes the wrong keys.
 */
const SPEED_COST = { from: -0.5, within: 0.4 } as const;
const STEPS = 12;

export interface Played {
  /** Each bar's difficulty, 0 the middle, above it harder (logits), its first plays of a day, all players together, and how much they told about it (one over the square of the error they alone would leave). */
  bars: Map<string, { hard: number; plays: number; told: number }>;
  players: Map<string, number>;
  /** What one doubling of speed, the clock and an e-fold of days on a bar add to the chance of a right key (logits). */
  speed: number;
  timed: number;
  seen: number;
}

/** AX-3 provisional: the notes of a bar go wrong together, so a long bar counts as this many notes at most. */
const MOST_NOTES = 8;

/** The model fitted by Newton's steps on the penalised likelihood; an answer counts as `most` notes at most. A day of a whole piece counts all its notes: how far it strays is read from the days themselves (`strayOf`). */
export function fitPlayed(answers: readonly Answer[], most = MOST_NOTES): Played {
  const players = [...new Set(answers.map((a) => a.player))];
  const bars = [...new Set(answers.map((a) => a.bar))];
  const barAt = new Map(bars.map((b, i) => [b, 1 + players.length + i]));
  const playerAt = new Map(players.map((p, i) => [p, 1 + i]));
  const first = 1 + players.length + bars.length;
  const size = first + 3;
  const w = new Array<number>(size).fill(0);
  const rows = answers.map((a) => {
    const weight = Math.min(most, a.notes);
    return { at: [0, playerAt.get(a.player)!, barAt.get(a.bar)!, first, first + 1, first + 2], x: [1, 1, -1, a.speed, a.timed, a.seen], weight, share: a.right / a.notes };
  });
  for (let step = 0; step < STEPS; step++) {
    const pull = (i: number) => (i === 0 ? 1e-3 : i === first ? 1 / SPEED_COST.within ** 2 : 1 / SPREAD ** 2);
    const gradient = w.map((v, i) => -(v - (i === first ? SPEED_COST.from : 0)) * pull(i));
    const curve = w.map((_, i) => w.map((__, j) => (i === j ? pull(i) : 0)));
    for (const r of rows) {
      const p = 1 / (1 + Math.exp(-r.at.reduce((s, i, k) => s + w[i]! * r.x[k]!, 0)));
      r.at.forEach((i, k) => {
        gradient[i]! += r.weight * (r.share - p) * r.x[k]!;
        r.at.forEach((j, l) => (curve[i]![j]! += r.weight * p * (1 - p) * r.x[k]! * r.x[l]!));
      });
    }
    const move = solve(curve, gradient);
    const longest = Math.max(...move.map(Math.abs));
    move.forEach((m, i) => (w[i]! += m * Math.min(1, 2 / longest)));
    if (longest < 1e-6) break;
  }
  const told = new Map<string, number>();
  for (const r of rows) {
    const p = 1 / (1 + Math.exp(-r.at.reduce((s, i, k) => s + w[i]! * r.x[k]!, 0)));
    const bar = bars[r.at[2]! - 1 - players.length]!;
    told.set(bar, (told.get(bar) ?? 0) + r.weight * p * (1 - p));
  }
  const plays = new Map<string, number>();
  for (const a of answers) plays.set(a.bar, (plays.get(a.bar) ?? 0) + 1);
  return {
    bars: new Map(bars.map((b) => [b, { hard: w[barAt.get(b)!]!, plays: plays.get(b)!, told: told.get(b)! }])),
    players: new Map(players.map((p) => [p, w[playerAt.get(p)!]!])),
    speed: w[first]!, timed: w[first + 1]!, seen: w[first + 2]!,
  };
}

/** Each bar's own answers dealt in turn to two halves, so both see every bar, early and late. */
function halvesOf(answers: readonly Answer[]): [Answer[], Answer[]] {
  const dealt = new Map<string, number>();
  const halves: [Answer[], Answer[]] = [[], []];
  for (const a of answers) {
    const n = dealt.get(a.bar) ?? 0;
    dealt.set(a.bar, n + 1);
    halves[(n % 2) as 0 | 1].push(a);
  }
  return halves;
}

/** The source of the plays' ratings, and of our own bar score, in the joined model (core_08 rule 25). */
export const PLAYS = 'the plays';
const OURS = 'our bar score';

/** What the plays alone say of each bar, the pull towards the middle taken out again: the joined model does its own weighing. */
function playRatings(played: Played, stray: number): Rating[] {
  return [...played.bars].flatMap(([bar, { hard, told }]) => (told > 0 ? [{ thing: bar, source: PLAYS, value: hard * (1 + 1 / (told * SPREAD ** 2)), error: Math.sqrt(stray / told) }] : []));
}

/** AX-3 provisional: how much wider the plays are taken to stray before any bar was played on two days. */
const UNKNOWN_STRAY = 3;

/**
 * How many times wider (squared) the plays stray than chance on the keys alone would make them (a bar has its good and bad days), from how far two halves of the days part.
 */
function strayOf(a: Played, b: Played): number {
  let parted = 0, expected = 0;
  for (const [bar, x] of a.bars) {
    const y = b.bars.get(bar);
    if (!y || !(x.told > 0) || !(y.told > 0)) continue;
    // both halves are pulled to the middle; their distance is compared with what the pull leaves of the error
    const left = (told: number) => told / (told + 1 / SPREAD ** 2) ** 2;
    parted += (x.hard - y.hard) ** 2;
    expected += left(x.told) + left(y.told);
  }
  return expected > 0 ? Math.max(1, parted / expected) : UNKNOWN_STRAY;
}

/** AX-3 provisional: the share of a piece's bars a day has to play for that day to speak of the whole piece, and the days one player counts as one level. */
const WHOLE_SHARE = 0.8;
const LEVEL_DAYS = 28;

const dayNumber = (day: DayString) => Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000);

/** The bars of a piece that ask for a key (a note tied on asks for none, as in the judge), each with the one hand it is written for, or `both`. */
export type WrittenBars = ReadonlyMap<number, 'LH' | 'RH' | 'both'>;

export function writtenBars(chart: Chart): WrittenBars {
  const handOf = new Map(chart.tracks.filter((t) => t.role === 'play').map((t) => [t.id, t.hand] as const));
  const bars = new Map<number, 'LH' | 'RH' | 'both'>();
  const { continuations } = tieLinks(chart, new Set(handOf.keys()));
  chart.notes.forEach((note, i) => {
    if (!handOf.has(note.track) || continuations.has(i)) return;
    const hand = handOf.get(note.track) ?? 'both', before = bars.get(note.bar);
    bars.set(note.bar, before === undefined || before === hand ? hand : 'both');
  });
  return bars;
}

/**
 * The bars' answers as answers on whole pieces: a day that played nearly all of a piece as written is one answer, its notes
 * and right keys added up, since the bars of one day go well or badly together. A section or one hand practised alone tells
 * of itself, not of the piece; a bar written for one hand is whole when that hand played it. A player who has played for months has grown, so each four weeks of theirs count as a player of their own;
 * otherwise the pieces met last would look easy.
 */
export function wholePieceAnswers(answers: readonly Answer[], barsOf: (piece: string) => WrittenBars | null): Answer[] {
  const days = new Map<string, Answer[]>();
  const first = new Map<string, number>();
  for (const a of answers) {
    first.set(a.player, Math.min(first.get(a.player) ?? Infinity, dayNumber(a.day)));
    const [, piece, bar, hand] = /^(.*)#(\d+)(?: (LH|RH))?$/.exec(a.bar)!;
    if (hand !== undefined && barsOf(piece!)?.get(Number(bar)) !== hand) continue;
    const key = `${a.player}\n${a.day}\n${piece!}`;
    days.set(key, [...(days.get(key) ?? []), a]);
  }
  return [...days].flatMap(([key, bars]): Answer[] => {
    const [player, day, piece] = key.split('\n') as [string, DayString, string];
    const all = barsOf(piece);
    if (all === null || bars.length < WHOLE_SHARE * all.size) return [];
    const notes = bars.reduce((s, b) => s + b.notes, 0);
    const mean = (of: (b: Answer) => number) => bars.reduce((s, b) => s + of(b) * b.notes, 0) / notes;
    return [{ player: `${player}/${Math.floor((dayNumber(day) - first.get(player)!) / LEVEL_DAYS)}`, bar: piece, day, notes, right: bars.reduce((s, b) => s + b.right, 0), speed: mean((b) => b.speed), timed: mean((b) => b.timed), seen: mean((b) => b.seen) }];
  });
}

/** What the plays say of whole pieces, each with how far it may be off: one more source for the places of pieces (core_08 rule 26). */
export function pieceRatings(answers: readonly Answer[], barsOf: (piece: string) => WrittenBars | null): Rating[] {
  const whole = wholePieceAnswers(answers, barsOf);
  if (whole.length === 0) return [];
  const halves = halvesOf(whole).map((half) => fitPlayed(half, Infinity)) as [Played, Played];
  return playRatings(fitPlayed(whole, Infinity), strayOf(...halves));
}

export interface JoinedPlay {
  /** Each bar's place from its score and its plays together (middle 0, spread 1), and how far it may be off. */
  bars: Map<string, { place: number; error: number }>;
  /** How well one half of the days is told beforehand by the score, by the other half's plays, and by the two joined (rank correlation); null before any bar was played on two days. */
  foretells: { score: number; plays: number; joined: number } | null;
}

/**
 * The plays joined with the score the notes give (core_08 rule 25): from the first day on each bar has a difficulty, near the
 * score while plays are few and near the plays once they are many. Nothing has to be collected first, and no rule changes when
 * a real player's export takes the place of a simulated one. A bar with no play is placed by its score alone.
 * The errors are somewhat narrow while there are only two or three days of play (TODO in core_08).
 */
export function joinPlayed(answers: readonly Answer[], scores: ReadonlyMap<string, number>): JoinedPlay {
  const halves = halvesOf(answers).map((half) => fitPlayed(half)) as [Played, Played];
  const stray = strayOf(...halves);
  const ours = [...scores].map(([thing, value]): Rating => ({ thing, source: OURS, value }));
  const join = (played: Played) => fitPlaces([...ours, ...playRatings(played, stray).filter((r) => scores.has(r.thing))], { exact: PLAYS });
  const told = halves.flatMap((from, i) => {
    const to = halves[1 - i]!;
    const bars = [...to.bars.keys()].filter((b) => scores.has(b) && from.bars.has(b));
    if (bars.length < 2) return [];
    const later = bars.map((b) => to.bars.get(b)!.hard);
    const { things } = join(from);
    return [{ score: spearman(bars.map((b) => scores.get(b)!), later), plays: spearman(bars.map((b) => from.bars.get(b)!.hard), later), joined: spearman(bars.map((b) => things.get(b)!.place), later) }];
  });
  const mean = (of: 'score' | 'plays' | 'joined') => told.reduce((s, t) => s + t[of], 0) / told.length;
  const { things } = join(fitPlayed(answers));
  return { bars: new Map([...things].map(([bar, { place, error }]) => [bar, { place, error }])), foretells: told.length === 0 ? null : { score: mean('score'), plays: mean('plays'), joined: mean('joined') } };
}

export interface PlayedCheck {
  /** Bars with enough plays, with their measured difficulty and each measure of theirs, by name. */
  bars: { bar: string; hard: number; plays: number; measures: Record<string, number> }[];
  /** How alike two halves of the days rank those bars, stepped up to all the days (-1 to 1): how far the plays agree with themselves. */
  alike: number;
  /** Each measure's rank correlation with the measured difficulty. */
  agrees: Record<string, number>;
  enough: boolean;
  played: Played;
}

/** The measured bars against their `measures` (the estimator's bar score, the count of notes); a bar with none is left out. */
export function checkPlayed(answers: readonly Answer[], measuresOf: (bar: string) => Record<string, number> | null, rules: { minPlays: number; minBars: number; minAlike: number } = PLAYED_RULES): PlayedCheck {
  const played = fitPlayed(answers);
  const bars = [...played.bars].flatMap(([bar, { hard, plays }]) => {
    const measures = plays >= rules.minPlays ? measuresOf(bar) : null;
    return measures ? [{ bar, hard, plays, measures }] : [];
  });
  let alike = Number.NaN;
  if (bars.length >= 2) {
    const [a, b] = halvesOf(answers).map((half) => fitPlayed(half)) as [Played, Played];
    const half = spearman(bars.map((x) => a.bars.get(x.bar)!.hard), bars.map((x) => b.bars.get(x.bar)!.hard));
    alike = half > 0 ? (2 * half) / (1 + half) : half; // halves that disagree are not stepped up: there is nothing in them to add up
  }
  const names = Object.keys(bars[0]?.measures ?? {});
  const agrees = Object.fromEntries(names.map((n) => [n, spearman(bars.map((b) => b.measures[n]!), bars.map((b) => b.hard))]));
  return { bars, alike, agrees, enough: bars.length >= rules.minBars && alike >= rules.minAlike, played };
}

/** The report; `whose` heads it, so simulated numbers are never read as a student's. */
export function playedReport(check: PlayedCheck, options: { whose: ColdPlayer; players: number; answers: number; noSpeed: number; measure: string; most?: number }): string[] {
  const { whose, measure, most = 10 } = options;
  const { bars, alike, agrees, enough, played } = check;
  const lines = [
    whose === 'auto' ? 'SIMULATED students: this checks the tool and says nothing about real difficulty.' : 'Real plays.',
    `${options.answers} first plays of a day by ${options.players} player(s); ${bars.length} bars measured on ${PLAYED_RULES.minPlays} of them or more.`,
    ...(options.noSpeed > 0 ? [`Left out, kept before the speed was: ${options.noSpeed}.`] : []),
    ...(bars.length < 2 ? [] : [`The plays agree with themselves: ${alike.toFixed(2)} (two halves of the days, 1 is perfect).`, ...Object.entries(agrees).map(([n, r]) => `Agrees with ${n}: ${r.toFixed(2)}${n === measure && alike > 0 ? ` of the ${Math.sqrt(alike).toFixed(2)} a perfect score could reach` : ''}.`)]),
    ...(options.answers === 0 ? [] : [`Half speed is worth ${(-played.speed).toFixed(2)}, a clock that does not wait ${played.timed.toFixed(2)} (logits, above 0 is easier).`]),
  ];
  if (!enough) return [...lines, `Too little to judge the score: it takes ${PLAYED_RULES.minBars} bars and an agreement of ${PLAYED_RULES.minAlike}.`];
  const place = (of: (b: (typeof bars)[number]) => number) => new Map([...bars].sort((a, b) => of(a) - of(b)).map((b, i) => [b.bar, i]));
  const hard = place((b) => b.hard), scored = place((b) => b.measures[measure]!);
  const apart = bars.map((b) => ({ ...b, by: (hard.get(b.bar)! - scored.get(b.bar)!) / bars.length })).sort((a, b) => Math.abs(b.by) - Math.abs(a.by)).slice(0, most);
  return [...lines, '', `Farthest from ${measure} (places among the bars, in hundredths):`, ...apart.map((b) => `  ${b.bar}: ${b.by > 0 ? 'harder' : 'easier'} to play than scored, by ${Math.round(Math.abs(b.by) * 100)}; ${b.plays} plays`)];
}

/** What joining the plays with the score gives; with `enough` plays to judge the score the bars they moved farthest are named, `most` of them. */
export function joinedReport(joined: JoinedPlay, scores: ReadonlyMap<string, number>, enough: boolean, most = 10): string[] {
  const { bars, foretells } = joined;
  if (!foretells) return ['Joined with the score: no bar was played on two days yet, so nothing can be told beforehand.'];
  const told = `One half of the days told beforehand (1 is perfect): by the score ${foretells.score.toFixed(2)}, by the other half's plays ${foretells.plays.toFixed(2)}, by both joined ${foretells.joined.toFixed(2)}.`;
  if (!enough) return [told];
  const values = [...scores.values()];
  const middle = values.reduce((s, v) => s + v, 0) / values.length;
  const spread = Math.sqrt(values.reduce((s, v) => s + (v - middle) ** 2, 0) / values.length) || 1;
  const moved = [...bars].map(([bar, b]) => ({ bar, ...b, by: b.place - (scores.get(bar)! - middle) / spread })).filter((b) => Math.abs(b.by) > 2 * b.error).sort((a, b) => Math.abs(b.by) - Math.abs(a.by)).slice(0, most);
  return [
    told,
    ...(moved.length === 0 ? ['No bar is moved clearly away from its score yet.'] : ['Moved farthest from the score by the plays (1 is the spread of the bars):', ...moved.map((b) => `  ${b.bar}: ${b.by > 0 ? 'harder' : 'easier'} by ${Math.abs(b.by).toFixed(1)}, give or take ${b.error.toFixed(1)}`)]),
  ];
}
