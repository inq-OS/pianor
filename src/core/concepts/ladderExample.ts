/**
 * One short example per level of a concept ladder (core_22 rule 11), as an ABC tune: what the player's
 * card and the ladder's sheet show, and what a test compiles to check that the finders give the example exactly its level. Made by rule from the
 * level and the levels below it, never by hand, so a new level gets its example the day it is written.
 * `AX-3 provisional:` the shapes of the examples (two bars or more of 4/4, quarter notes unless the level is a value).
 */
import { parseNoteName, abcPitch, midiToSpelling, noteName, STEPS, type Spelling } from '../chart/pitch.ts';
import type { HandsThing } from './hands.ts';
import type { Ladder } from './ladder.ts';

type Level = Ladder['levels'][number];
type Rule = Level['rule'];

export interface LadderExample {
  /** The whole tune, header included. */
  abc: string;
  /** The hands it is written for, as a piece's meta file names them. */
  hands: ('RH' | 'LH')[];
}

/** The example of one level of a ladder, `ladders` holding the branches it grows from (core_22 rule 19). Throws for a level the ladder does not hold. */
export function ladderExample(ladder: Ladder, level: number, ladders: readonly Ladder[] = []): LadderExample {
  const at = ladder.levels.find((l) => l.level === level);
  if (!at) throw new Error(`${ladder.id} has no level ${level}`);
  const ground = Object.entries(ladder.branch?.after ?? {}).flatMap(([id, to]) => ladders.filter((l) => l.id === id).flatMap((l) => l.levels.filter((x) => x.level <= to)));
  const below = [...ground, ...ladder.levels.filter((l) => l.level < level)];
  switch (at.rule.kind) {
    case 'reading':
      return readingExample(at.rule, below);
    case 'values':
      return tune(['RH'], { RH: (at.rule.notes ?? []).map((l) => VALUE_BARS[`note ${l}`]!).concat((at.rule.rests ?? []).map((l) => VALUE_BARS[`rest ${l}`]!), (at.rule.marks ?? []).map((m) => VALUE_BARS[m]!)).join(' ') });
    case 'intervals':
      return tune(['RH'], { RH: at.rule.steps.map(intervalBars).join(' ') });
    case 'ear':
      return earExample(at.rule);
    case 'hands':
      return handsExample(at.rule.things[0]!);
  }
}

/** Two bars of each hand that hold one thing of the hands ladder and nothing above it (core_22 rule 18). */
const HANDS_BARS: Readonly<Record<HandsThing, Partial<Record<'RH' | 'LH', string>>>> = {
  'right hand': { RH: 'C D E F | G F E D |' },
  'left hand': { LH: 'C, D, E, F, | G, F, E, D, |' },
  'hands by turns': { RH: 'C D E F | z4 |', LH: 'z4 | G, F, E, D, |' },
  'hands parallel': { RH: 'C D E F | G F E D |', LH: 'C, D, E, F, | G, F, E, D, |' },
  'hands over held': { RH: 'C D E F | G F E D |', LH: 'C,4 | G,4 |' },
  'two at once': { RH: '[CE] [DF] [EG] [DF] | [CE]4 |' },
  'hands contrary': { RH: 'C D E F | G F E D |', LH: 'G, F, E, D, | C, D, E, F, |' },
  'three at once': { RH: '[CEG]2 [B,DG]2 | [CEG]4 |' },
  'hands two rhythms': { RH: 'C2 D E | F2 E D |', LH: 'C, D, E,2 | F, E, D,2 |' },
  'four at once': { RH: '[CEGc]2 [B,DGB]2 | [CEGc]4 |' },
  'two voices': { RH: 'c4 & E2 G2 | B4 & D2 G2 |' },
};

function handsExample(thing: HandsThing): LadderExample {
  const bodies = HANDS_BARS[thing];
  return tune((['RH', 'LH'] as const).filter((h) => bodies[h] !== undefined), bodies);
}

/**
 * What an ear level asks, written out: its new notes as quarters, each interval up from C4 and down again (a ninth and wider
 * from C3, so the top stays on the staff's ledger lines). What is heard, shown on the staff for the teacher's sheet.
 */
function earExample(rule: Extract<Rule, { kind: 'ear' }>): LadderExample {
  const name = (midi: number) => noteName(midiToSpelling(midi));
  const notes = [...(rule.notes ?? []), ...(rule.semitones ?? []).flatMap((n) => {
    const from = n > 12 ? 48 : 60;
    return [name(from), name(from + n), name(from + n), name(from)];
  })];
  const padded = [...notes, ...notes].slice(0, Math.ceil(notes.length / 4) * 4);
  return tune(['RH'], { RH: quarterBars(padded) });
}

function tune(hands: ('RH' | 'LH')[], bodies: Partial<Record<'RH' | 'LH', string>>): LadderExample {
  const header = ['X:1', 'T:Example', 'M:4/4', 'L:1/4', 'Q:1/4=80', 'K:C'];
  const voices = hands.map((h) => `V:${h} clef=${h === 'RH' ? 'treble' : 'bass'}`);
  const parts = hands.flatMap((h) => [`V:${h}`, bodies[h]!]);
  return { abc: [...header, ...voices, ...parts, ''].join('\n'), hands };
}

/** ABC for a spelled note with its own sign, if it has one ("^F", "_B,", "c"). */
function noteAbc(name: string): string {
  const s = parseNoteName(name);
  return `${s.alter === 1 ? '^' : s.alter === -1 ? '_' : ''}${abcPitch(s.step, s.octave)}`;
}

/**
 * Bars in quarter notes from spelled notes, four to a bar, with the accidentals a reader needs: a sharp, flat or natural
 * sign wherever a note differs from what the bar has said of its letter and octave so far (the key is C).
 */
export function quarterBars(notes: readonly string[]): string {
  const bars: string[] = [];
  for (let i = 0; i < notes.length; i += 4) {
    const said = new Map<string, number>();
    bars.push(
      notes.slice(i, i + 4).map((name) => {
        const s: Spelling = parseNoteName(name);
        const key = `${s.step}${s.octave}`;
        const sign = (said.get(key) ?? 0) === s.alter ? '' : s.alter === 1 ? '^' : s.alter === -1 ? '_' : '=';
        said.set(key, s.alter);
        return `${sign}${abcPitch(s.step, s.octave)}`;
      }).join(' ') + ' |',
    );
  }
  return bars.join(' ');
}

/** The new notes, each at least once, between known notes of the same staff (up to three white keys, the nearest in pitch), in whole bars. */
function readingExample(rule: Extract<Rule, { kind: 'reading' }>, below: readonly Level[]): LadderExample {
  const known = (clef: 'treble' | 'bass') => below.flatMap((l) => (l.rule.kind === 'reading' && l.rule.clef === clef ? (l.rule.notes ?? []) : []));
  if (rule.bothStaves === true) {
    const rh = known('treble').slice(0, 4);
    const lh = known('bass').slice(0, 2);
    return tune(['RH', 'LH'], { RH: quarterBars([...rh, ...rh].slice(0, 8)), LH: `${noteAbc(lh[0]!)}4 | ${noteAbc(lh[1] ?? lh[0]!)}4 |` });
  }
  const fresh = rule.notes!;
  const pitch = (n: string) => STEPS.indexOf(parseNoteName(n).step) + 7 * parseNoteName(n).octave;
  const centre = pitch(fresh[0]!);
  const white = (n: string) => parseNoteName(n).alter === 0;
  const pool = [...new Set(known(rule.clef!))];
  const near = (pool.some(white) ? pool.filter(white) : pool).sort((a, b) => Math.abs(pitch(a) - centre) - Math.abs(pitch(b) - centre)).slice(0, 3);
  const length = Math.max(8, Math.ceil((2 * fresh.length) / 4) * 4);
  const notes = Array.from({ length }, (_, i) => (near.length === 0 ? fresh[i % fresh.length]! : i % 2 === 0 ? fresh[Math.floor(i / 2) % fresh.length]! : near[Math.floor(i / 2) % near.length]!));
  const body = quarterBars(notes);
  return rule.clef === 'bass' ? tune(['LH'], { LH: body }) : tune(['RH'], { RH: body });
}

/** Two bars of 4/4 for each thing of the values ladder, each using only that thing and things of lower levels. */
const VALUE_BARS: Readonly<Record<string, string>> = {
  'note quarter': 'C D E F | G F E D |',
  'note half': 'C D E2 | F E D2 |',
  'note whole': 'C D E F | G4 |',
  'rest quarter': 'C D E z | F E D z |',
  'rest half': 'C D z2 | E D C2 |',
  'note dottedHalf': 'C3 D | E3 z |',
  'rest whole': 'C D E F | z4 |',
  'note eighth': 'C/2D/2 E/2F/2 G G | F/2E/2 D/2C/2 D2 |',
  tie: 'C D E F- | F E D2 |',
  'note dottedQuarter': 'C3/2 D/2 E E | F3/2 E/2 D2 |',
  'rest eighth': 'C z/2 D/2 E E | z/2 F/2 E/2D/2 C2 |',
  syncopation: 'C/2 D E/2 F2 | G/2 F E/2 D2 |',
  'note sixteenth': 'C/4D/4E/4F/4 G G2 | F/4E/4D/4C/4 D D2 |',
  'note dottedEighth': 'C3/4 D/4 E G2 | E3/4 D/4 C D2 |',
  triplet: '(3C/2D/2E/2 F G2 | (3G/2F/2E/2 D C2 |',
  'rest sixteenth': 'z/4 D/4E/4F/4 G G2 | z/4 F/4E/4D/4 C C2 |',
  'rest dottedQuarter': 'z3/2 C/2 D E | F E D2 |',
  'rest dottedHalf': 'C z3 | D E F2 |',
  'rest dottedEighth': 'z3/4 C/4 D E2 | F E D2 |',
};

/** Two bars that go from C4 out by `steps` lines and spaces and back. */
function intervalBars(steps: number): string {
  const s = STEPS[steps % 7]!;
  const other = `${s}${4 + Math.floor(steps / 7)}`;
  return quarterBars(['C4', other, 'C4', other, other, 'C4', other, 'C4']);
}
