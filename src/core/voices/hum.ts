/**
 * The voices of those present (ft_1_41) making up their own figures (ft_1_82): what `planVoices` asks when it is a
 * character's turn, answered from its tunes, its nature and its instrument. Pure.
 */
import { Random } from '../random.ts';
import { VOICE_SAMPLES, type Hum, type SceneVoice } from '../sound/sceneVoices.ts';
import { makeFigure, type FigureRequest } from './figure.ts';
import { mannerNow } from './manner.ts';
import { movesIn, type Line } from './sayings.ts';
import { makeSecond } from './second.ts';

/** What a voice hums with: the lines of its tunes and its nature. */
export type Repertoire = Pick<FigureRequest, 'sayings' | 'manner'>;

/** How far from a recorded note one still sounds like the instrument, in half steps. */
const STRETCH = 3;

/** The notes a voice's instrument can play, and whether they ring on. */
function playing({ instrument }: SceneVoice): Pick<FigureRequest, 'range' | 'rings'> {
  const recorded = VOICE_SAMPLES[instrument];
  return { range: { low: Math.min(...recorded) - STRETCH, high: Math.max(...recorded) + STRETCH }, rings: instrument !== 'harmonica' };
}

/** Figures for the scene's voices that name a repertoire, by id; one without gets none and plays what is written for it. `heardFrom`: the lines of the student's tunes now, which all of them pick up. */
export function humFrom(repertoires: ReadonlyMap<string, Repertoire>, heardFrom: () => readonly Line[] = () => []): Hum {
  const moves = new Map([...repertoires].map(([id, { sayings }]) => [id, movesIn(sayings)]));
  return (voice, { chord, chords, alone, seconds, heard, after, answers, now }, rng) => {
    const id = voice.tunes;
    const own = id === undefined ? undefined : repertoires.get(id);
    if (id === undefined || !own) return null;
    const { range, rings } = playing(voice);
    const felt = ({ manner }: Repertoire) => (now ? mannerNow(manner, now) : manner);
    const figure = makeFigure({ ...own, heardFrom: heardFrom(), manner: felt(own), moves: moves.get(id)!, chord, chords, range, moment: { alone }, rings, seconds, heard, after, answers }, new Random(rng()));
    if (!figure) return null;
    const second = (other: SceneVoice) => {
      const theirs = other.tunes === undefined ? undefined : repertoires.get(other.tunes);
      return theirs ? makeSecond({ melody: figure.melody, sounding: figure.notes, manner: felt(theirs), chord, chords, ...playing(other), seconds }) : null;
    };
    return { ...figure, quotes: figure.way !== 'new' && figure.way !== 'answer', second };
  };
}
