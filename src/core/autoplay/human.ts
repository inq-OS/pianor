import { type Chart, crossesFermata, fermataHolds, heardMs, heldBefore } from '../chart';
import { PRESS_RULES } from '../judge/pressRules';
import { buildSteps, DEFAULT_FOLLOW_RULES, TempoMode, WaitMode, type JudgeEvent, type NoteEvent, type NoteJudged, type NoteMissed, type PlayMode } from '../judge';
import { mulberry32 } from '../random';
import { Transport } from '../transport';
import type { SweepFinding } from './sweep';

/** How a person plays a piece right (d349): the hands apart, keys held over, chords rolled, keys the keyboard sends twice. */
export interface HumanWay {
  /** The left hand's keys this much later (negative: earlier), ms. */
  lagLhMs: number;
  /** Each press up to this much early or late, ms. */
  jitterMs: number;
  /** The share of presses the keyboard sends twice, the second 3 to 20 ms later (a contact's bounce). */
  doubleShare: number;
  /** A key is let go this long after the note's written end (negative: before it), ms. */
  legatoMs: number;
  /** A chord's keys this far apart, one after another, ms. */
  rollMs: number;
}

const STEADY: HumanWay = { lagLhMs: 0, jitterMs: 15, doubleShare: 0, legatoMs: -20, rollMs: 0 };

/**
 * The likely ways of playing right (d349), per mode: Wait mode lets the hands lie 60 ms apart, Tempo mode at the written tempo
 * 30 ms. AX-3 provisional: the uneven way (presses 40 ms off) is left out over the corpus, since at its fastest notes it
 * changes their order, which is no longer playing right.
 */
export const HUMAN_WAYS: Readonly<Record<'wait' | 'tempo', Readonly<Record<string, Partial<HumanWay>>>>> = {
  wait: { steady: {}, 'left hand 60 ms late': { lagLhMs: 60 }, 'left hand 60 ms early': { lagLhMs: -60 }, 'keys sent twice': { doubleShare: 0.15 }, legato: { legatoMs: 200 }, 'rolled chords': { rollMs: 15 } },
  tempo: { steady: {}, 'left hand 30 ms late': { lagLhMs: 30 }, 'keys sent twice': { doubleShare: 0.15 }, legato: { legatoMs: 200 } },
};

/**
 * The key events of one right performance of `chart` by a person playing `way` (the written tempo, times from the start of the clock). No press
 * strays, all told, more than a third of the gap to its neighbouring steps: a person who plays the notes right plays them in order,
 * so at speed the hands come closer together and the jitter shrinks.
 */
export function humanKeys(chart: Chart, way: HumanWay, random: () => number): NoteEvent[] {
  const handOf = new Map(chart.tracks.map((t) => [t.id, t.hand]));
  const steps = buildSteps(chart);
  // a fermata before the first note is the game's own to hold: the player comes in after it (later ones the clock takes from the player)
  const comesIn = steps.length === 0 ? 0 : heldBefore(fermataHolds(chart), steps[0]!.tick);
  const ms = (tick: number) => heardMs(chart, tick) + comesIn;
  const presses: { midi: number; on: number; off: number; next?: number }[] = [];
  const holds = fermataHolds(chart);
  // past a fermata the clock goes on from the press (core_09.AC113): a person who came in a little late plays on in that time;
  // a hand that lags by habit does not move the beat they feel, so it stays apart from it
  let taken = 0;
  steps.forEach((step, s) => {
    const at = ms(step.tick) + taken, strays: number[] = [];
    const gap = Math.min(s > 0 ? ms(step.tick) - ms(steps[s - 1]!.tick) : Infinity, s + 1 < steps.length ? ms(steps[s + 1]!.tick) - ms(step.tick) : Infinity);
    const cap = (v: number) => Math.sign(v) * Math.min(Math.abs(v), gap / 3);
    [...step.noteIndices].sort(() => random() - 0.5).forEach((i, k) => {
      const note = chart.notes[i]!;
      const stray = (random() * 2 - 1) * way.jitterMs, on = at + cap((handOf.get(note.track) === 'LH' ? way.lagLhMs : 0) + stray + k * way.rollMs);
      strays.push(cap(stray));
      presses.push({ midi: note.midi, on, off: Math.max(on + 30, ms(note.tick + note.dur) + taken + way.legatoMs) });
    });
    if (s > 0 && crossesFermata(holds, steps[s - 1]!.tick, step.tick)) taken += Math.max(0, Math.min(...strays));
  });
  presses.sort((a, b) => a.on - b.on);
  // a key goes up before it is pressed again
  presses.forEach((p, i) => {
    const again = presses.slice(i + 1).find((q) => q.midi === p.midi);
    if (again) {
      p.off = Math.min(p.off, again.on - 5);
      p.next = again.on;
    }
  });
  const events: NoteEvent[] = [];
  const key = (kind: 'on' | 'off', midi: number, timeMs: number): NoteEvent => ({ kind, midi, velocity: kind === 'on' ? 80 : 0, timeMs, source: 'human' });
  for (const p of presses) {
    events.push(key('on', p.midi, p.on));
    if (random() < way.doubleShare) {
      const d = 3 + random() * 17;
      // a bounce this near to the key's next note is one nothing could tell from that note
      if (p.on + d + 2 < p.off && p.on + d + PRESS_RULES.bounceMs <= (p.next ?? Infinity)) events.push(key('off', p.midi, p.on + d - 1), key('on', p.midi, p.on + d));
    }
    events.push(key('off', p.midi, p.off));
  }
  return events.sort((a, b) => a.timeMs - b.timeMs || (a.kind === b.kind ? 0 : a.kind === 'off' ? -1 : 1));
}

/**
 * Every likely way of playing `chart` right (d349), in Wait mode, Tempo mode and Tempo mode on the clock that follows, each
 * with `seeds` people: every note must be judged right and the piece must end. A finding names the way, the mode and the
 * first wrong or missed note. `judge` swaps the rules, for this check's own test.
 */
export function humanRuns(id: string, chart: Chart, seeds = 2, judge?: (chart: Chart, mode: 'wait' | 'tempo' | 'follow') => PlayMode): SweepFinding[] {
  const make = (mode: 'wait' | 'tempo' | 'follow'): PlayMode => {
    if (judge) return judge(chart, mode);
    if (mode === 'wait') return new WaitMode(chart);
    const transport = new Transport(chart, { tempoPercent: 100, countInBars: 0 });
    transport.start(0);
    return new TempoMode(chart, transport, mode === 'follow' ? { follow: DEFAULT_FOLLOW_RULES } : {});
  };
  const findings: SweepFinding[] = [];
  for (const mode of ['wait', 'tempo', 'follow'] as const) {
    for (const [name, change] of Object.entries(HUMAN_WAYS[mode === 'wait' ? 'wait' : 'tempo'])) {
      for (let seed = 1; seed <= seeds; seed++) {
        const judged = make(mode);
        const events: JudgeEvent[] = [];
        for (const e of humanKeys(chart, { ...STEADY, ...change }, mulberry32(seed))) events.push(...(judged.advance?.(e.timeMs) ?? []), ...judged.handle(e));
        events.push(...(judged.advance?.(1e9) ?? []));
        const fault = events.find((e): e is NoteJudged | NoteMissed => (e.type === 'NoteJudged' && e.verdict === 'wrong') || e.type === 'NoteMissed');
        const ended = events.some((e) => e.type === 'PieceCompleted');
        if (!fault && ended) continue;
        const what = fault ? `${fault.type === 'NoteMissed' ? 'missed' : 'wrong'} key ${fault.midi}` : 'the piece never ended';
        findings.push({ piece: id, mode: mode === 'wait' ? 'wait' : 'tempo', kind: 'human', step: fault ? fault.stepIndex : -1, bar: fault ? fault.bar + 1 : null, grades: [], detail: `${name}${mode === 'follow' ? ' (following clock)' : ''}, person ${seed}: ${what}` });
        break;
      }
    }
  }
  return findings;
}
