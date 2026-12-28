/**
 * The editor's output: the ABC text and the meta file a person would write for the same piece, so an own piece takes the
 * same path as every other one (compiler, linter, the game's loader). Pure.
 */
import { abcBarLine, repeatsOf } from './repeats.ts';
import { roadMarks } from './road.ts';
import { tieWritten } from './ties.ts';
import { graceWritten } from './graces.ts';
import { ornamentWritten } from './ornaments.ts';
import { keyChanges, meterChanges } from './changes.ts';
import { abcRoadSign, atBarStart } from '../chart/roadMap.ts';
import { ORNAMENT_DECORATION } from '../chart/ornaments.ts';
import { ARTICULATION_DECORATION } from '../chart/articulations.ts';
import { SPAN_DECORATION } from '../chart/directions.ts';
import { marksWritten } from './marks.ts';
import { octavesOf } from './octaves.ts';
import { wedgesOf } from './wedges.ts';
import { wordAt } from './words.ts';
import { clefsWritten } from './clefs.ts';
import { HAND_CLEF } from './handClefs.ts';
import { slursOf } from './slurRules.ts';
import { abcPitch } from '../chart/pitch.ts';
import { OWN_PIECE_LICENSE } from '../chart/schema.ts';
import type { Alter } from '../chart/key.ts';
import { bpmOf, gracesOf, handsOf, meterOf, keyAlterOf, restsFor, soundingMidi, type EditorHand, type EditorLength, type EditorPiece } from './model.ts';
import { abcKey } from './key.ts';

/** ABC lengths with `L:1/8`: an eighth is the unit. */
const ABC_LENGTH: Readonly<Record<EditorLength, string>> = { sixteenth: '/2', eighth: '', dottedEighth: '3/2', quarter: '2', dottedQuarter: '3', half: '4', dottedHalf: '6', whole: '8' };

/** A title as ABC can carry it: one line, no comment sign. */
export function cleanTitle(title: string): string {
  return title.replace(/[%\r\n]/g, ' ').replace(/\s+/g, ' ').trim() || 'My piece';
}

/**
 * The accidental a note is written with (core_09.AC8): nothing when the key already gives its alter and no earlier accidental
 * in the bar holds another one for the pitch; otherwise ^ (sharp), _ (flat) or = (natural). The ABC compiler keeps an
 * accidental to the bar line, so this follows the same rule (the bar starts again from the key).
 */
function accidentalOf(alter: Alter, keyAlter: Alter, held: Alter | undefined): string {
  if (alter === (held ?? keyAlter)) return '';
  return alter === 1 ? '^' : alter === -1 ? '_' : '=';
}

function voice(piece: EditorPiece, hand: EditorHand): string {
  const bars: string[] = [];
  const rests = restsFor(piece, hand);
  const road = hand === handsOf(piece)[0] ? roadMarks(piece) : [];
  // the slurs of this hand, by the onset each starts and ends on: a chord is slurred as a whole (core_09.AC30)
  const written = slursOf(piece).filter((s) => s.hand === hand);
  const opens = new Set(written.map((s) => `${s.from.bar}:${s.from.start}`));
  const closes = new Set(written.map((s) => `${s.to.bar}:${s.to.start}`));
  // an octave line or a wedge opens before its first note and closes after its last (core_09.AC110, AC111)
  const lines = [
    ...octavesOf(piece).map((o) => ({ ...o, open: `!${o.kind}(!`, close: `!${o.kind})!` })),
    ...wedgesOf(piece).map((w) => ({ ...w, ...SPAN_DECORATION[w.kind] })),
  ].filter((o) => o.hand === hand);
  const lineAt = (end: 'from' | 'to', bar: number, start: number) => lines.filter((o) => o[end].bar === bar && o[end].start === start).map((o) => (end === 'from' ? o.open : o.close)).join('');
  // a clef inside the music stands before its note or rest and all its signs (core_09.AC114)
  const clefs = new Map(clefsWritten(piece).filter((c) => c.hand === hand && c.tick > 0).map((c) => [`${c.bar}:${c.start}`, `[K:clef=${c.clef}]`]));
  for (let b = 0; b < piece.bars; b++) {
    const inBar = piece.notes.filter((n) => n.hand === hand && n.bar === b);
    // the accidentals of this bar, by pitch: a written one holds until the bar line
    const held = new Map<string, Alter>();
    // notes sharing a start (and so a length) are one chord: `[CEG]2`, lowest pitch first
    const chords = [...new Set(inBar.map((n) => n.start))].map((start) => {
      const chord = inBar.filter((n) => n.start === start).sort((x, y) => soundingMidi(x) - soundingMidi(y));
      const wholeTie = chord.every((n) => tieWritten(piece, n));
      const pitches = chord.map((n) => {
        // the pre-notes go first, in braces, with their own accidentals: each holds to the bar line like any other (core_09.AC35)
        let grace = '';
        if (graceWritten(piece, n)) {
          const marks = gracesOf(n).map((g) => {
            const graceKey = `${g.step}${g.octave}`;
            const graceMark = accidentalOf(g.alter, keyAlterOf(piece, g.step, b), held.get(graceKey));
            held.set(graceKey, g.alter);
            return `${graceMark}${abcPitch(g.step, g.octave)}`;
          });
          grace = `{${n.grace!.slash ? '/' : ''}${marks.join('')}}`;
        }
        const key = `${n.step}${n.octave}`;
        const mark = accidentalOf(n.alter, keyAlterOf(piece, n.step, b), held.get(key));
        held.set(key, n.alter);
        // the author's finger, as the standard ABC fingering decoration before the note (ft_1_02d.AC4)
        const fingering = n.finger === undefined ? '' : `!${n.finger}!`;
        // a key tied alone in a chord carries its tie inside the brackets, `[C-EG]` (core_09.AC75)
        const ownTie = !wholeTie && chord.length > 1 && tieWritten(piece, n) ? '-' : '';
        return grace + fingering + mark + abcPitch(n.step, n.octave) + ownTie;
      });
      // a chord whose every key is tied (or a single tied note) carries the tie mark after its length (core_09.AC13)
      // a dynamic mark goes before the note or chord it is on (core_09.AC16), then its marks (core_09.AC112), then a single note's ornament sign (core_09.AC106)
      const tie = wholeTie ? '-' : '';
      // a slur's ( goes before the marks, since a dot before it would read as a dotted slur, and its ) right after the chord (core_09.AC30)
      const open = opens.has(`${b}:${start}`) ? '(' : '';
      const dynamic = chord.find((n) => n.dynamic !== undefined)?.dynamic;
      const sign = ornamentWritten(piece, chord[0]!);
      const marks = marksWritten(piece, chord[0]!).map((m) => ARTICULATION_DECORATION[m]).join('');
      const prefix = `${dynamic === undefined ? '' : `!${dynamic}!`}${open}${marks}${sign ? `!${ORNAMENT_DECORATION[sign]}!` : ''}`;
      const close = closes.has(`${b}:${start}`) ? ')' : '';
      // a word stands before all of them (core_09.AC119)
      const word = wordAt(piece, chord[0]!);
      return { start, text: (word === undefined ? '' : `"^${word}"`) + lineAt('from', b, start) + prefix + (pitches.length > 1 ? `[${pitches.join('')}]` : pitches[0]!) + ABC_LENGTH[chord[0]!.length] + tie + close + lineAt('to', b, start) };
    });
    const events = [
      ...chords,
      ...rests.filter((r) => r.bar === b).map((r) => ({ start: r.start, text: r.length === 'bar' ? 'Z' : `z${ABC_LENGTH[r.length]}` })),
    ].sort((x, y) => x.start - y.start);
    // the signs of the way back round the bar, in the first hand only: one is enough (core_09.AC118)
    const signs = (starts: boolean) => road.filter((s) => s.bar === b && atBarStart(s.sign) === starts).map((s) => abcRoadSign(s.sign));
    bars.push([...signs(true), ...events.map((e) => `${clefs.get(`${b}:${e.start}`) ?? ''}${e.text}`), ...signs(false)].join(' '));
  }
  // bar lines with the repeat signs (core_09.AC20)
  const repeats = repeatsOf(piece);
  // a change of time or key is a line of its own after the bar line it stands at (core_09.AC107, AC108)
  const fields = new Map<number, string>();
  for (const m of meterChanges(piece)) fields.set(m.bar, `M:${m.beats}/${meterOf(m).den}\n`);
  for (const k of keyChanges(piece)) fields.set(k.bar, `${fields.get(k.bar) ?? ''}K:${abcKey(k.fifths, k.mode)}\n`);
  return bars.map((text, b) => `${abcBarLine(repeats, b, piece.bars)}${fields.has(b) ? `\n${fields.get(b)!}` : ' '}${text} `).join('').trim() + ' ' + abcBarLine(repeats, piece.bars, piece.bars);
}

export function toAbc(piece: EditorPiece, tempo = bpmOf(piece)): string {
  const hands = handsOf(piece);
  const lines = ['X:1', `T:${cleanTitle(piece.title)}`, `M:${piece.beats}/${meterOf(piece).den}`, 'L:1/8', `Q:1/4=${tempo}`, `K:${abcKey(piece.fifths, piece.mode)}`];
  const first = clefsWritten(piece).filter((c) => c.tick === 0);
  for (const hand of hands) lines.push(`V:${hand} clef=${first.find((c) => c.hand === hand)?.clef ?? HAND_CLEF[hand]}`);
  for (const hand of hands) lines.push(`V:${hand}`, voice(piece, hand));
  return `${lines.join('\n')}\n`;
}

export interface OwnMetaOptions {
  id: string;
  /** The curriculum level it is checked against. */
  level: number;
  /** Who wrote it (the player's name). */
  author: string;
  contentVersion?: number;
}

/**
 * The meta file of a piece written in the editor: playable at once (unlock level 1), approved by the
 * person who saves it, licence "NaN" (own pieces may be songs typed in for private use), and marked as made in the editor.
 */
export function toMeta(piece: EditorPiece, options: OwnMetaOptions) {
  return {
    id: options.id,
    title: cleanTitle(piece.title),
    contentVersion: options.contentVersion ?? 1,
    level: options.level,
    unlockLevel: 1,
    status: 'approved' as const,
    hands: handsOf(piece),
    phrases: [] as { name: string; bars: [number, number] }[],
    tags: ['own'],
    source: `written in Pianor by ${options.author.trim() || 'a player'}`,
    license: OWN_PIECE_LICENSE,
    generator: { kind: 'editor' },
  };
}
