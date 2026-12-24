/**
 * The voices of those present (ft_1_41) making up their own figures (ft_1_82): what `planVoices` asks when it is a
 * character's turn, answered from its tunes, its nature and its instrument. Pure.
 */
import { Random } from '../random.ts';
import { ringsOn, VOICE_SAMPLES, type Hum } from '../sound/sceneVoices.ts';
import { makeFigure, type FigureRequest } from './figure.ts';
import { mannerNow } from './manner.ts';
import { movesIn } from './sayings.ts';

/** What a voice hums with: the lines of its tunes and its nature. */
export type Repertoire = Pick<FigureRequest, 'sayings' | 'manner'>;

/** How far from a recorded note one still sounds like the instrument, in half steps. */
const STRETCH = 3;

/** Figures for the scene's voices that name a repertoire, by id; one without gets none and plays what is written for it. */
export function humFrom(repertoires: ReadonlyMap<string, Repertoire>): Hum {
  const moves = new Map([...repertoires].map(([id, { sayings }]) => [id, movesIn(sayings)]));
  return (voice, { chord, chords, alone, seconds, heard, after, answers, now }, rng) => {
    const id = voice.tunes;
    const own = id === undefined ? undefined : repertoires.get(id);
    if (id === undefined || !own) return null;
    const recorded = VOICE_SAMPLES[voice.instrument];
    const range = { low: Math.min(...recorded) - STRETCH, high: Math.max(...recorded) + STRETCH };
    const figure = makeFigure({ ...own, manner: now ? mannerNow(own.manner, now) : own.manner, moves: moves.get(id)!, chord, chords, range, moment: { alone }, rings: ringsOn(voice.instrument), seconds, heard, after, answers }, new Random(rng()));
    return figure && { ...figure, quotes: figure.way !== 'new' && figure.way !== 'answer' };
  };
}
