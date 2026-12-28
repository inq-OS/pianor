/**
 * The voices of those present (ft_1_41) making up their own figures (ft_1_82): what `planVoices` asks when it is a
 * character's turn, answered from its tunes, its nature and its instrument. Pure.
 */
import type { Nature } from '../character/nature.ts';
import { Random } from '../random.ts';
import type { Cell } from '../solo/cells.ts';
import { ringsOn, VOICE_SAMPLES, type Hum, type SceneVoice } from '../sound/sceneVoices.ts';
import { habitsNow } from './habitNames.ts';
import { makeFigure, type FigureRequest } from './figure.ts';
import { mannerNow } from './manner.ts';
import { movesIn, type HeardLine, type Sayings } from './sayings.ts';
import { makeSecond } from './second.ts';
import { linesBy, shareOf } from './skill.ts';

/** What a voice hums with: the lines of its tunes and its nature. */
export type Repertoire = Pick<FigureRequest, 'sayings' | 'manner'>;

/** How far from a recorded note one still sounds like the instrument, in half steps. */
const STRETCH = 3;

/** The notes a voice's instrument can play, and whether they ring on. */
function playing({ instrument }: SceneVoice): Pick<FigureRequest, 'range' | 'rings'> {
  const recorded = VOICE_SAMPLES[instrument];
  return { range: { low: Math.min(...recorded) - STRETCH, high: Math.max(...recorded) + STRETCH }, rings: ringsOn(instrument) };
}

/**
 * Figures for the scene's voices that name a repertoire, by id; one without gets none and plays what is written for it.
 * `natureOf`: the dials a grown-up turned for a character, over its own; read at every figure. `heardFrom`: the lines a character has from the student now, which it picks
 * up, but not where a grown-up tries a character's dials. `cells`: the phrases of those who play jazz.
 */
export function humFrom(repertoires: ReadonlyMap<string, Repertoire>, natureOf: (character: string) => Nature | undefined = () => undefined, heardFrom: (character: string) => readonly HeardLine[] = () => [], cells: readonly Cell[] = []): Hum {
  const moves = new Map([...repertoires].map(([id, { sayings }]) => [id, movesIn(sayings)]));
  const few = new Map<string, Sayings>();
  const known = (id: string, { sayings, manner }: Repertoire, share: number): Sayings => {
    if (share >= 1) return sayings;
    const key = `${id} ${share}`, kept = few.get(key) ?? { ...sayings, lines: [...linesBy(sayings, manner.call, share)] };
    few.set(key, kept);
    return kept;
  };
  return (voice, { chord, chords, alone, seconds, heard, begun, after, answers, before, asked, now, dials, done, playing: skill }, rng) => {
    const id = voice.tunes;
    const own = id === undefined ? undefined : repertoires.get(id);
    if (id === undefined || !own) return null;
    const { range, rings } = playing(voice);
    // whom the student hardly knows plays a few of its tunes, plainly and as they are (rule 25)
    const share = skill?.share ?? 1, habits = voice.habits && shareOf(voice.habits, share);
    // the hour and the storm move a character whose dials were turned as they move any
    const felt = ({ manner }: Repertoire, turned: Nature | undefined) => (now ? mannerNow({ ...manner, ...turned }, now) : { ...manner, ...turned });
    const manner = felt(own, dials ?? natureOf(voice.character));
    const figure = makeFigure({ sayings: known(id, own, share), verse: skill?.lines, cells: voice.jazz && share >= 1 ? cells : undefined, habits: habits && habitsNow(habits, { now, alone, done }), heardFrom: dials ? [] : heardFrom(voice.character), manner: { ...manner, wander: manner.wander * share }, moves: moves.get(id)!, chord, chords, range, moment: { alone }, rings, seconds, heard, begun, after, answers, before, asked }, new Random(rng()));
    if (!figure) return null;
    const second = (other: SceneVoice) => {
      const theirs = other.tunes === undefined ? undefined : repertoires.get(other.tunes);
      return theirs ? makeSecond({ melody: figure.melody, sounding: figure.beside, manner: felt(theirs, natureOf(other.character)), chord, chords, ...playing(other), seconds }) : null;
    };
    return { ...figure, quotes: figure.way !== 'new' && figure.way !== 'answer', answered: figure.way === 'answer', second };
  };
}
