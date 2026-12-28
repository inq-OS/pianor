/**
 * The rounds people sing (ft_1_86 rule 9), from `content/music/rounds.json`: what the file may hold, whom one suits, and
 * when one comes in place of a made tune. Pure: the file is passed in.
 */
import { z } from 'zod';
import { parseNoteName, spellingToMidi, ticksPerBar, PPQ, type Chart } from '../chart/index.ts';
import { findThings, type Ladder } from '../concepts/index.ts';
import { knower, stepOf, type Levels } from '../lastword/index.ts';
import { PHRASES, type Phrase } from './tune.ts';
import { aloneChart, BOAT_RULES, BOAT_ROUND, pageChart, type BoatStep, type RoundPage } from './voyage.ts';

/** `C4:3`: the key and its length in eighths. */
const NOTE = /^([A-G]\d):(\d+)$/;

function phraseOf(text: string): Phrase {
  const notes = text.split(' ').map((note) => {
    const [, name, length] = NOTE.exec(note)!;
    return { step: stepOf(spellingToMidi(parseNoteName(name!)))!, length: Number(length) };
  });
  return { steps: notes.map((n) => n.step), lengths: notes.map((n) => n.length) };
}

/** The letters a key signature raises or lowers. */
const changed = (fifths: number): string => (fifths < 0 ? 'BEADGCF'.slice(0, -fifths) : 'FCGDAEB'.slice(0, fifths));

const roundSchema = z.strictObject({
  id: z.string().min(1),
  title: z.string().min(1),
  titles: z.strictObject({ et: z.string().min(1) }),
  meter: z.strictObject({ num: z.int().positive(), den: z.union([z.literal(2), z.literal(4), z.literal(8)]) }),
  /** The sharps (or, under 0, flats) of its key; no note of the tune is one of them. */
  fifths: z.int().min(-6).max(6),
  /** Three or four, one a voice's entry, all as long (the coins of a round are counted for them); a note is its key and its length in eighths. */
  phrases: z.array(z.string().refine((text) => text.split(' ').every((note) => NOTE.test(note)), 'a note is written C4:3, on a white key')).min(PHRASES - 1).max(PHRASES),
  source: z.string().min(1),
  license: z.literal('public-domain'),
}).refine(({ meter, phrases }) => {
  const lengths = phrases.map((text) => phraseOf(text).lengths.reduce((sum, length) => sum + length, 0)), bar = ticksPerBar(meter) / (PPQ / 2);
  return lengths.every((length) => length === lengths[0] && length % bar === 0);
}, 'every phrase is whole bars, and as long as the first')
  .refine(({ fifths, phrases }) => !phrases.some((text) => [...text].some((letter) => changed(fifths).includes(letter))), 'no note is one the key signature changes');

const fileSchema = z.strictObject({ schemaVersion: z.literal(1), rounds: z.array(roundSchema) });

export interface SungRound extends RoundPage { readonly id: string }

/** The rounds of the file; throws on what is not one. */
export const sungPages = (file: unknown): SungRound[] =>
  fileSchema.parse(file).rounds.map(({ id, title, titles, meter, fifths, phrases }) => ({ id, title, titles, meter, fifths, phrases: phrases.map(phraseOf) }));

/** The left hand's keys stay under the right hand's at every moment of a page. */
function handsApart({ notes }: Chart): boolean {
  const right = notes.filter((n) => n.track === 'RH'), left = notes.filter((n) => n.track === 'LH');
  return left.every((l) => right.every((r) => r.tick >= l.tick + l.dur || l.tick >= r.tick + r.dur || r.midi > l.midi));
}

/** The bars of the longest page that both hands get: two lines of two staves, big enough to be read from the keys. */
const TWO_STAVES = 8;

/** Whether a student with these levels reads every key and note value of a round as the step asks it. */
export function suitsStudent(page: RoundPage, step: BoatStep, ladders: readonly Ladder[], levels: Levels): boolean {
  const knows = knower(ladders, levels);
  const pages = [aloneChart(page, step, 60), ...Array.from({ length: BOAT_RULES.laps }, (_, lap) => pageChart(page, 60, step, lap))];
  const things = pages.flatMap((chart) => [...findThings(chart, 'reading'), ...findThings(chart, 'values')]);
  // a hand's rests are its page's, in the made tunes too
  return (step.hands !== 2 || pages.every(({ bars }) => bars.length <= TWO_STAVES)) && things.every(({ thing }) => thing.startsWith('rest ') || knows(thing)) && pages.every(handsApart);
}

const SUNG = 'sung:';
/** What the round log keeps as asked. */
export const sungAsked = ({ id }: SungRound): string => `${SUNG}${id}`;

/** Which tunes a character plays the round with: made ones and those people sing by turns, or only `sung` or only `made` ones. */
export type RoundKind = true | 'sung' | 'made';

/** `AX-3 provisional:` how many rounds lie between two of the same tune people sing, where made ones are played too: what the ear knows is read less. */
const RESTS = 2;

/** The round people sing that comes now, the one played longest ago of those that suit; null: a made tune. */
export function sungNext(rounds: readonly { readonly kind: string; readonly asked?: string }[], sung: readonly SungRound[], step: BoatStep, ladders: readonly Ladder[], levels: Levels, kind: RoundKind = true): SungRound | null {
  const asked = rounds.filter(({ kind }) => kind === BOAT_ROUND).map((round) => round.asked ?? ''), last = asked.at(-1);
  if (kind === 'made' || (kind === true && (last === undefined || last.startsWith(SUNG)))) return null;
  const suits = sung.filter((page) => suitsStudent(page, step, ladders, levels)).map((page) => ({ page, at: asked.lastIndexOf(sungAsked(page)) }))
    .filter(({ at }) => kind === 'sung' || at < 0 || asked.length - at > RESTS);
  return suits.sort((a, b) => a.at - b.at)[0]?.page ?? null;
}
