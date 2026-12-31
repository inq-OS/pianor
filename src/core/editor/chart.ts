/**
 * The chart of an editor piece, made directly from the model. The editor draws and hit-tests this while a piece is
 * written, also when it has no notes yet (the compiler refuses an empty piece). A test proves it equals what the ABC
 * compiler makes of the editor's ABC, so what the editor shows is what the game will play. Pure.
 */
import { PPQ } from '../chart/time.ts';
import { chartSchema, type Chart } from '../chart/schema.ts';
import type { Direction } from '../chart/directions.ts';
import type { Articulation } from '../chart/articulations.ts';
import { tempoMapWith } from '../chart/words.ts';
import { withClefs } from '../chart/clefs.ts';
import { barLength, barStartTick, bpmOf, gracesOf, handsOf, meterOf, LENGTH_TICKS, restsFor, soundingMidi, tickOf, type EditorNote, type EditorPiece } from './model.ts';
import { cleanTitle } from './abc.ts';
import { repeatsOf } from './repeats.ts';
import { roadMarks } from './road.ts';
import { octavesOf } from './octaves.ts';
import { marksWritten } from './marks.ts';
import { wedgesOf } from './wedges.ts';
import { wordDirections } from './words.ts';
import { clefsWritten } from './clefs.ts';
import { HAND_CLEF } from './handClefs.ts';
import { slursOf } from './slurRules.ts';
import { tieWritten } from './ties.ts';
import { graceWritten, tieEnters } from './graces.ts';
import { keyChanges, meterChanges, wholeBarAt } from './changes.ts';
import { ornamentNeighbours, ornamentWritten } from './ornaments.ts';

/** A pitch as the chart keeps it. */
const pitchOf = (p: Pick<EditorNote, 'step' | 'octave' | 'alter'>) => ({ midi: soundingMidi(p), spelling: { step: p.step, alter: p.alter, octave: p.octave } });

/** A key held over a tie carries the fermata of its chord alone. */
function touchOf(piece: EditorPiece, note: EditorNote): { articulations?: Articulation[] } {
  const marks = marksWritten(piece, note), carried = tieEnters(piece, note) ? marks.filter((m) => m === 'fermata') : marks;
  return carried.length > 0 ? { articulations: carried } : {};
}

export function toChart(piece: EditorPiece, options: { id: string; level?: number; contentVersion?: number }): Chart {
  const hands = handsOf(piece);
  // the compiler's order: by time, then by voice (right hand first), then by pitch
  const order = (track: string) => hands.findIndex((h) => h.toLowerCase() === track);
  const notes = piece.notes
    .map((n) => ({
      tick: tickOf(piece, n.bar, n.start), dur: LENGTH_TICKS[n.length], midi: soundingMidi(n),
      spelling: { step: n.step, alter: n.alter, octave: n.octave }, track: n.hand.toLowerCase(), voice: 1, bar: n.bar,
      // a tie the ABC writes (the same test as abc.ts): the staff draws it, so the editor shows the tie
      ...(tieWritten(piece, n) ? { tieNext: true } : {}),
      // the author's finger, drawn below the note (ft_1_02d.AC4)
      ...(n.finger === undefined ? {} : { finger: n.finger }),
      ...(n.dynamic === undefined ? {} : { dynamic: n.dynamic }),
      // the marks of its chord, on every head it strikes (core_09.AC112)
      ...touchOf(piece, n),
    }))
    .sort((a, b) => a.tick - b.tick || order(a.track) - order(b.track) || a.midi - b.midi);
  const rests = hands
    .flatMap((hand) => restsFor(piece, hand).map((r) => ({
      tick: tickOf(piece, r.bar, r.start), dur: r.length === 'bar' ? wholeBarAt(piece, r.bar) : LENGTH_TICKS[r.length], track: hand.toLowerCase(), voice: 1, bar: r.bar,
    })))
    .sort((a, b) => a.tick - b.tick || order(a.track) - order(b.track));
  // the slurs, from the first note's start to the last one's, in their hand, and hand by hand as the compiler lists them (core_09.AC30)
  const slurs = slursOf(piece).map((s) => ({ track: s.hand.toLowerCase(), voice: 1, startTick: tickOf(piece, s.from.bar, s.from.start), endTick: tickOf(piece, s.to.bar, s.to.start) }))
    .sort((a, b) => order(a.track) - order(b.track));
  // the pre-notes the ABC writes (the same rule as abc.ts), on the start of their note, in the compiler's order (core_09.AC35)
  const graces = piece.notes
    .filter((n) => graceWritten(piece, n))
    .flatMap((n) => gracesOf(n).map((g) => ({ track: n.hand.toLowerCase(), voice: 1, tick: tickOf(piece, n.bar, n.start), pitch: pitchOf(g), slash: n.grace!.slash })))
    .sort((a, b) => a.tick - b.tick || order(a.track) - order(b.track));
  // the ornament signs with the notes beside them, as the compiler spells them (core_09.AC106)
  const ornaments = piece.notes
    .flatMap((n) => {
      const kind = ornamentWritten(piece, n);
      if (!kind) return [];
      const { upper, lower } = ornamentNeighbours(piece, n, kind);
      return [{ track: n.hand.toLowerCase(), voice: 1, tick: tickOf(piece, n.bar, n.start), kind, ...(upper ? { upper: pitchOf(upper) } : {}), ...(lower ? { lower: pitchOf(lower) } : {}) }];
    })
    .sort((a, b) => a.tick - b.tick || order(a.track) - order(b.track));
  // the words (core_09.AC119), and the octave lines and the wedges to where the last note under each ends (core_09.AC110, AC111), as the compiler orders them
  const directions = [...wordDirections(piece), ...[...octavesOf(piece), ...wedgesOf(piece)]
    .map((o): Direction => {
      const last = piece.notes.find((n) => n.hand === o.hand && n.bar === o.to.bar && n.start === o.to.start)!;
      return { track: o.hand.toLowerCase(), kind: o.kind, startTick: tickOf(piece, o.from.bar, o.from.start), endTick: tickOf(piece, o.to.bar, o.to.start) + LENGTH_TICKS[last.length] };
    })]
    .sort((a, b) => a.startTick - b.startTick || order(a.track) - order(b.track) || a.endTick - b.endTick);
  const bars = Array.from({ length: piece.bars }, (_, index) => ({ index, startTick: barStartTick(piece, index), endTick: barStartTick(piece, index) + barLength(piece, index) }));
  const ways = { ...(repeatsOf(piece).length > 0 ? { repeats: repeatsOf(piece) } : {}), ...(piece.road ? { roadMap: roadMarks(piece) } : {}) };
  const midis = notes.map((n) => n.midi);
  const meterMap = [{ tick: 0, ...meterOf(piece) }, ...meterChanges(piece).map((m) => ({ tick: barStartTick(piece, m.bar), ...meterOf(m) }))];
  return chartSchema.parse({
    schemaVersion: 2,
    id: options.id,
    contentVersion: options.contentVersion ?? 1,
    title: cleanTitle(piece.title),
    level: options.level ?? 1,
    ppq: PPQ,
    // the tempo with what the words do to it (core_09.AC89, AC119)
    tempoMap: tempoMapWith([{ tick: 0, bpm: bpmOf(piece) }], directions, bars, ways),
    meterMap,
    keyMap: [{ tick: 0, fifths: piece.fifths, mode: piece.mode }, ...keyChanges(piece).map((k) => ({ tick: barStartTick(piece, k.bar), fifths: k.fifths, mode: k.mode }))],
    // the clef each hand starts in, and its changes (core_09.AC114)
    ...withClefs(hands.map((hand) => ({ id: hand.toLowerCase(), role: 'play', hand, clef: HAND_CLEF[hand] })), clefsWritten(piece).map((c) => ({ track: c.hand.toLowerCase(), tick: c.tick, clef: c.clef }))),
    notes,
    rests,
    // a pick-up is a short bar 0 and the last bar holds the rest (core_09.AC30), as the compiler makes them
    bars,
    phrases: [],
    ...ways,
    ...(slurs.length > 0 ? { slurs } : {}),
    ...(directions.length > 0 ? { directions } : {}),
    ...(graces.length > 0 ? { graces } : {}),
    ...(ornaments.length > 0 ? { ornaments } : {}),
    // an empty piece has no range yet: middle C stands in, so the staff can still be drawn
    range: midis.length > 0 ? { low: Math.min(...midis), high: Math.max(...midis) } : { low: 60, high: 60 },
  });
}
