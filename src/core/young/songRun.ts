/**
 * One song of the colour row learned phrase by phrase, the game's turn and then the student's (ft_1_61 rule 12): the game
 * plays a phrase, the student plays it at their own pace, and a phrase right at every first try goes on to the next; any
 * other comes again, and after `tries` times the song goes on all the same, so no phrase holds a small child. After the last
 * phrase the whole song is played back. Pure: the screen keeps the clock and the sound.
 */
import type { SongWay } from './youngPlayer';
import type { YoungSong } from './songs';

/**
 * `AX-3 provisional:` three tries at a phrase, the last heard first again; two seconds from a phrase to the next (and
 * to the same again); keys count for nothing in the first 1.5 s of the game's turn, and its turn ends this long after its
 * last note; the phrase is played again after 10 s with no key; the shelf comes back after 45 s with none. Read at call time
 * (the admin's system settings).
 */
export const SONG_RULES: { tries: number; phraseOnMs: number; listenHoldMs: number; turnMs: number; againAfterMs: number; leaveAfterMs: number } = {
  tries: 3, phraseOnMs: 2000, listenHoldMs: 1500, turnMs: 600, againAfterMs: 10_000, leaveAfterMs: 45_000,
};

/** A phrase's bead over the row: not yet, played (after a slip), played right at every first try, or so and in time (rule 16). */
export type Bead = 'todo' | SongMark;
/** How a finished song stands on its card. */
export type SongMark = 'played' | 'clean' | 'steady';
const MARKS: readonly SongMark[] = ['played', 'clean', 'steady'];
/** Every note right at first try, in time or not. */
export const isClean = (mark: Bead | null | undefined): boolean => mark === 'clean' || mark === 'steady';

/** Whose turn it is: the game's (`listen`), the student's (`play`), a phrase just over (`over`), the whole song (`whole`), the end. */
export type SongPhase = 'listen' | 'play' | 'over' | 'whole' | 'done';

export interface SongRun {
  readonly phase: SongPhase;
  readonly phrase: number;
  /** How often this phrase was played already. */
  readonly tries: number;
  readonly beads: readonly Bead[];
  /** The game plays each phrase first, and the whole song at the end (the teacher's `hear` switch). */
  readonly hear: boolean;
}

const turn = (run: Omit<SongRun, 'phase'>): SongRun => ({ ...run, phase: run.hear && (run.tries === 0 || run.tries === SONG_RULES.tries - 1) ? 'listen' : 'play' });

export const startSong = (song: Pick<YoungSong, 'phrases'>, hear: boolean): SongRun => turn({ phrase: 0, tries: 0, beads: song.phrases.map(() => 'todo' as const), hear });

/** The game's turn is over, by itself or by a key: the student's. */
export const heardPhrase = (run: SongRun): SongRun => (run.phase === 'listen' ? { ...run, phase: 'play' } : run);

/** The student asks to hear the phrase (again): the game's turn, whatever the teacher's switch. */
export const hearAgain = (run: SongRun): SongRun => (run.phase === 'play' || run.phase === 'listen' ? { ...run, phase: 'listen' } : run);

/** The phrase was played to its end, `clean` with every dot right at first try (and every bubble full where holding is on), `steady` in time too. Time never holds a phrase back. */
export function phrasePlayed(run: SongRun, clean: boolean, steady = false): SongRun {
  if (run.phase !== 'play') return run;
  const tries = run.tries + 1;
  const passed = clean || tries >= SONG_RULES.tries;
  const bead: Bead = clean ? (steady ? 'steady' : 'clean') : passed ? 'played' : run.beads[run.phrase]!;
  return { ...run, phase: 'over', tries, beads: run.beads.map((b, i) => (i === run.phrase ? bead : b)) };
}

/** What comes after a phrase that is over: the next one, the same again, or after the last the whole song. */
export function goOn(run: SongRun): SongRun {
  if (run.phase === 'whole') return { ...run, phase: 'done' };
  if (run.phase !== 'over') return run;
  if (run.beads[run.phrase] === 'todo') return turn(run);
  return after(run);
}

/** The phrase after this one, or after the last the whole song, which sounds only once every phrase was played. */
function after(run: SongRun): SongRun {
  if (run.phrase + 1 < run.beads.length) return turn({ ...run, phrase: run.phrase + 1, tries: 0 });
  return { ...run, phase: run.hear && !run.beads.includes('todo') ? 'whole' : 'done' };
}

/** On to the next phrase at any time (the toolbar): one never played to its end keeps its empty bead. */
export const skipPhrase = (run: SongRun): SongRun => (run.phase === 'whole' || run.phase === 'done' ? { ...run, phase: 'done' } : after(run));

/** How a finished song stands on its card: the lowest of its phrases' beads; null while a phrase was skipped. */
export const songMark = (run: Pick<SongRun, 'beads'>): SongMark | null => (run.beads.includes('todo') ? null : MARKS.find((mark) => run.beads.includes(mark)) ?? null);
/** The better of two marks a card has earned: a song once clean, or steady, stays so. */
export const betterMark = (a: SongMark | undefined, b: SongMark): SongMark => (a && MARKS.indexOf(a) > MARKS.indexOf(b) ? a : b);

/** What a song's mark is kept under (`youngSongs`): on the big staff (rule 14), with the left hand (rule 18) or with two notes at once (rule 19) it is learned anew, so it keeps marks of its own. */
export const songKey = (id: string, { onStaff, hand, pairs }: SongWay): string => `${id}${onStaff ? '/staff' : ''}${hand === 'left' ? '/left' : ''}${pairs ? '/pairs' : ''}`;

/** How many of the songs the student has played to their end, and how many of those with every phrase right at first try, played one way. */
export function songCounts(ids: readonly string[], marks: Readonly<Record<string, SongMark>>, way: SongWay): { played: number; clean: number; of: number } {
  const found = ids.map((id) => marks[songKey(id, way)]);
  return { played: found.filter(Boolean).length, clean: found.filter(isClean).length, of: ids.length };
}
