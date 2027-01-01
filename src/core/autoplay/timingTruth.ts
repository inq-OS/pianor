import { ARTICULATION_PLAYBACK, type Chart, fermataHolds, heardMs, glissandosOf, meterAt, pulseTicks, ROLL_ALLOWANCE_MS, tickToMs, tieChain, tieLinks } from '../chart';
import { buildSteps, stepGraces, stepOrnaments, DEFAULT_HOLD_RULES, DEFAULT_TEMPO_WINDOWS, fullHoldMs, swingError, TempoMode, timingOf, windowsAt, type PlayMode } from '../judge';
import { PRESS_RULES } from '../judge/pressRules';
import { AUTOPLAY_SOURCE } from '../judge/types';
import { Transport } from '../transport';
import type { SweepFinding } from './sweep';

/** One exact way of playing a piece: every key `offsetMs` off its time (positive late) and held `holdShare` of its written length. */
export interface ExactPlay {
  offsetMs: number;
  holdShare: number;
}

/**
 * The ways the timing truth plays every piece: on time, a little and a lot off either way (170 ms: no common gap at a common tempo, so a press never lands exactly on another step), near the edge of a slow note's
 * window; held in full and let go at 40%. AX-3 provisional: a first set; TODO(R2) in ft_1_57.
 */
export const EXACT_PLAYS: readonly ExactPlay[] = [0, -30, 30, -100, 100, -170, 170].flatMap((offsetMs) => [1, 0.4].map((holdShare) => ({ offsetMs, holdShare })));

/**
 * Timing truth (ft_1_57, testing tool 1): a player with no model in the way presses every note of a piece exactly
 * `offsetMs` off its time on the Tempo clock and holds it `holdShare` of its written length (to the end of its tie), and
 * the Tempo judge's verdicts are held against what was played:
 * - a note pressed inside its window (half the gap to the neighbouring step on that side, at most the window) is judged
 *   right, with the error that was played, its verdict and score as the bands say for that window (`timingOf`);
 * - a note pressed beyond its window is missed (one that comes only `PRESS_RULES.earlySlackMs` too soon is left out, core_01.AC17);
 * - a note held its full length is held in full (a staccato note's length is a share of its written one, core_09.AC79, a portato's a longer one); one let go before its full hold (`fullHoldMs` from its written start) is
 *   short, and one held past it is full.
 * - in a swing piece (core_09.AC80) a press is off by its distance to the nearer of the note's swung and even places (none
 *   between them), scored against its window's side from that place, and its value is the shorter of its swung and even lengths.
 * - after a fermata (core_09.AC113) the clock goes on from the player's press, but no sooner than the fermata's written end: who
 *   plays on late is on time from there, however late, and who plays on early is early still.
 * The window edges are worked out here from the chart, apart from the judge, so a judge that cuts a window wrong shows.
 * `judge` swaps the rules, for this check's own test.
 */
export function timingTruth(id: string, chart: Chart, plays: readonly ExactPlay[] = EXACT_PLAYS, judge?: (chart: Chart, transport: Transport) => PlayMode): SweepFinding[] {
  return timingTruthRun(id, chart, plays, judge).findings;
}

/**
 * `timingTruth` with how much it looked at: the notes held against a verdict (`checked`) and those it left out (`skipped`:
 * a grace or ornament near, another press of the key in the window, the window's very edge, before the clock's start, after
 * a fermata whose next note was missed), so no findings is never mistaken for a check that saw nothing.
 */
export function timingTruthRun(id: string, chart: Chart, plays: readonly ExactPlay[] = EXACT_PLAYS, judge?: (chart: Chart, transport: Transport) => PlayMode): { findings: SweepFinding[]; checked: number; skipped: number } {
  const ctx = contextOf(chart);
  const count = { checked: 0, skipped: 0 };
  if (ctx.steps.length === 0) return { findings: [], ...count };
  const findings = plays.flatMap((play) => {
    const name = `${play.offsetMs >= 0 ? '+' : ''}${play.offsetMs} ms, held ${Math.round(play.holdShare * 100)}%`;
    const transport = new Transport(chart, { countInBars: 0 });
    transport.start(0);
    const mode = judge?.(chart, transport) ?? new TempoMode(chart, transport);
    const { keys, expect } = planExact(ctx, play);
    playKeys(mode, keys);
    count.skipped += ctx.steps.reduce((n, s) => n + s.noteIndices.length, 0) - expect.size;
    return compare(ctx, play, mode, keys, expect, count).map(({ step, detail }) => ({ piece: id, mode: 'tempo' as const, kind: 'timing' as const, step, bar: ctx.steps[step]!.bar + 1, grades: [], detail: `${name}: ${detail}` }));
  });
  return { findings, ...count };
}

type Context = ReturnType<typeof contextOf>;
type Key = { at: number; kind: 'on' | 'off'; midi: number; order: number; note: number };
type Expected = { step: number; offsetMs: number; inside: boolean; pressMs: number; errorMs: number; heldMs: number; valueMs: number };

/** What the check knows of a chart apart from the judge: step times, note values and window sides. */
function contextOf(chart: Chart) {
  const steps = buildSteps(chart);
  const msOf = (tick: number) => heardMs(chart, tick);
  // where a tick falls played even: a swing piece's eighths are right there too (core_09.AC80); in an even piece the same as msOf
  const evenMs = (tick: number) => tickToMs(chart.tempoMap, tick, chart.ppq);
  const links = tieLinks(chart, new Set(chart.tracks.filter((t) => t.role === 'play').map((t) => t.id)));
  // a note's value runs to the end of its tie, or to the next step that presses its key (core_01 rule 9): worked out from the
  // steps' presses, not the judge's own rule, so a judge that cuts a value wrong shows
  const pressedAt = new Map<number, number[]>();
  for (const step of steps) for (const i of step.noteIndices) pressedAt.set(chart.notes[i]!.midi, [...(pressedAt.get(chart.notes[i]!.midi) ?? []), step.tick]);
  const slidFrom = new Set(glissandosOf(chart).map((g) => g.from));
  const endTick = (i: number) => {
    const note = chart.notes[i]!;
    // the first key of a glissando is left at once (core_09.AC98)
    const lastIndex = tieChain(links, i).at(-1) ?? i, last = chart.notes[lastIndex]!;
    if (slidFrom.has(lastIndex)) return last.tick + 1;
    // a staccato note sounds a share of its written length, and is held in full once held that long (core_09.AC79); under
    // a slur of its voice the dot is a portato, a longer share (ft_1_60.AC11)
    const slurred = (chart.slurs ?? []).some((s) => s.track === note.track && s.voice === note.voice && s.startTick <= note.tick && note.tick <= s.endTick);
    // a wedge sounds the shortest, and a dot with a tenuto line is a portato too (core_09.AC84)
    const marks = note.articulations ?? [], { staccatissimoShare, portatoShare, staccatoShare } = ARTICULATION_PLAYBACK;
    const share = marks.includes('staccatissimo') ? staccatissimoShare : slurred || marks.includes('tenuto') ? portatoShare : staccatoShare;
    const end = last.tick + (marks.includes('staccato') || marks.includes('staccatissimo') ? Math.max(1, Math.round(last.dur * share)) : last.dur);
    return Math.min(end, ...(pressedAt.get(note.midi) ?? []).filter((t) => t > note.tick && t < end));
  };
  const windows = DEFAULT_TEMPO_WINDOWS;
  // a grace or an ornament sign may take a press for another note by its own rules (d121, d306): those steps say nothing here
  const graces = stepGraces(chart, steps);
  const ornaments = stepOrnaments(chart, steps);
  const optional = (s: number) => [s - 1, s, s + 1].some((k) => (graces[k]?.size ?? 0) > 0 || (ornaments[k]?.size ?? 0) > 0);
  const side = (s: number, way: -1 | 1) => {
    const next = steps[s + way];
    return next ? Math.min(windows.windowMs, Math.abs(msOf(next.tick) - msOf(steps[s]!.tick)) / 2) : windows.windowMs;
  };
  // a rolled chord (core_09.AC95) may start on its beat or end on it: a note is on time from a step before the beat for each
  // note above it to a step after for each note under it, counted here apart from the judge
  const rollFree = (i: number, errorMs: number) => {
    const note = chart.notes[i]!;
    if (!note.rolled) return errorMs;
    const others = new Set(chart.notes.filter((n) => n.rolled && n.track === note.track && n.tick === note.tick).map((n) => n.midi));
    const under = [...others].filter((m) => m < note.midi).length, over = [...others].filter((m) => m > note.midi).length;
    return errorMs > 0 ? Math.max(0, errorMs - under * ROLL_ALLOWANCE_MS) : Math.min(0, errorMs + over * ROLL_ALLOWANCE_MS);
  };
  // the steps a fermata is held before (core_09.AC113)
  const holds = fermataHolds(chart);
  const heldFor = steps.map((step, s) => s > 0 && holds.some((h) => h.tick > steps[s - 1]!.tick && h.tick <= step.tick));
  return { chart, steps, msOf, evenMs, endTick, windows, optional, side, rollFree, heldFor };
}

/** Every key on and off of one exact way of playing, and what each note should come to. */
function planExact(ctx: Context, play: ExactPlay): { keys: Key[]; expect: Map<number, Expected> } {
  const keys: Key[] = [];
  const expect = new Map<number, Expected>();
  // how far off the clock the presses are: past a fermata a late player has taken the clock along
  let offsetMs = play.offsetMs;
  // a player so early that the note after a fermata is missed, or so late that the one under it is taken for the next: the clock goes on from some later key, so nothing after it is known
  let lost = false;
  ctx.steps.forEach((step, s) => {
    const due = ctx.msOf(step.tick);
    if (ctx.heldFor[s]) {
      // the note under the fermata played so late that it comes where a next note on its key would, with no hold: it is that one, early
      const held = ctx.steps[s - 1]!, keysHeld = held.noteIndices.map((i) => ctx.chart.notes[i]!.midi), gap = tickToMs(ctx.chart.tempoMap, step.tick, ctx.chart.ppq) - tickToMs(ctx.chart.tempoMap, held.tick, ctx.chart.ppq);
      lost ||= offsetMs > ctx.side(s - 1, 1) - 1 && offsetMs > gap - PRESS_RULES.earlySlackMs - 1 && step.noteIndices.some((i) => keysHeld.includes(ctx.chart.notes[i]!.midi));
      offsetMs = Math.min(0, offsetMs);
    }
    const reach = ctx.side(s, offsetMs < 0 ? -1 : 1);
    lost ||= ctx.heldFor[s]! && Math.abs(offsetMs) > reach - 1;
    // the very edge is left out: which side of it a press falls is rounding, not a rule
    if (Math.abs(Math.abs(offsetMs) - reach) < 1) return;
    // a moment before the window the key is early or no note by what else it may be (core_01.AC17): held by that rule's own tests
    const eitherWay = s > 0 && offsetMs < -reach && offsetMs > -reach - PRESS_RULES.earlySlackMs - 1;
    for (const i of step.noteIndices) {
      const end = ctx.endTick(i);
      const valueMs = Math.min(ctx.msOf(end) - due, ctx.evenMs(end) - ctx.evenMs(step.tick));
      const pressMs = due + play.offsetMs;
      const errorMs = ctx.rollFree(i, swingError(due + offsetMs, due, ctx.evenMs(step.tick)));
      const heldMs = Math.max(1, valueMs * play.holdShare);
      const midi = ctx.chart.notes[i]!.midi;
      if (!lost && !eitherWay) expect.set(i, { step: s, offsetMs, inside: Math.abs(offsetMs) < reach, pressMs, errorMs, heldMs, valueMs });
      keys.push({ at: pressMs, kind: 'on', midi, order: keys.length, note: i }, { at: pressMs + heldMs, kind: 'off', midi, order: keys.length + 1, note: i });
    }
  });
  // a step's keys go down together; a key pressed again while still down goes up first
  keys.sort((a, b) => a.at - b.at || (a.kind === b.kind ? a.order - b.order : a.kind === 'off' ? -1 : 1));
  return { keys, expect };
}

/** The keys into the judge, in time order. An earlier press's own release lifts nothing once its key was pressed again: it would cut the new note. */
function playKeys(mode: PlayMode, keys: readonly Key[]): void {
  const down = new Map<number, number>();
  const send = (kind: 'on' | 'off', midi: number, timeMs: number) => mode.handle({ kind, midi, velocity: kind === 'on' ? 80 : 0, timeMs, source: AUTOPLAY_SOURCE });
  for (const key of keys) {
    if (key.at < 0) continue;
    mode.advance?.(key.at);
    if (key.kind === 'on') {
      if (down.has(key.midi)) send('off', key.midi, key.at);
      down.set(key.midi, key.note);
      send('on', key.midi, key.at);
    } else if (down.get(key.midi) === key.note) {
      down.delete(key.midi);
      send('off', key.midi, key.at);
    }
  }
  mode.advance?.((keys.at(-1)?.at ?? 0) + 60_000);
}

/** Each note's verdict against what was played. */
function compare(ctx: Context, play: ExactPlay, mode: PlayMode, keys: readonly Key[], expect: ReadonlyMap<number, Expected>, count: { checked: number; skipped: number }): { step: number; detail: string }[] {
  const state = mode.getState();
  const out: { step: number; detail: string }[] = [];
  // a press meant for one note that lands in another note's window of the same key belongs to that one: such notes say nothing
  const presses = keys.filter((k) => k.kind === 'on');
  const shared = (i: number, e: Expected) => {
    const at = ctx.msOf(ctx.steps[e.step]!.tick);
    const [from, to] = [at - ctx.side(e.step, -1), at + play.offsetMs - e.offsetMs + ctx.side(e.step, 1)];
    return presses.filter((k) => k.midi === ctx.chart.notes[i]!.midi && k.at > from - PRESS_RULES.earlySlackMs - 1 && k.at < to + 1).length !== (e.inside ? 1 : 0);
  };
  for (const [i, e] of expect) {
    if (e.pressMs < 0 || ctx.optional(e.step) || shared(i, e)) {
      count.skipped++;
      continue;
    }
    count.checked++;
    const timing = state.timings?.[i] ?? null;
    const progress = state.noteProgress[i];
    if (!e.inside) {
      if (progress !== 'missed') out.push({ step: e.step, detail: `note ${i} pressed outside its window counts as ${progress}` });
      continue;
    }
    if (progress !== 'correct' || !timing) {
      out.push({ step: e.step, detail: `note ${i} pressed inside its window counts as ${progress}` });
      continue;
    }
    // scored against the window's side from the place the error counts from: in a swing piece the nearer of the swung and
    // even places, so the side is cut short by the gap between them (core_09.AC80)
    const due = ctx.msOf(ctx.steps[e.step]!.tick);
    const even = ctx.evenMs(ctx.steps[e.step]!.tick);
    const side = e.offsetMs < 0 ? ctx.side(e.step, -1) - (due - Math.min(due, even)) : ctx.side(e.step, 1) - (Math.max(due, even) - due);
    const { tick } = ctx.steps[e.step]!, beat = pulseTicks(meterAt(ctx.chart.meterMap, tick), ctx.chart.ppq), from = Math.max(0, tick - beat);
    const want = timingOf(e.errorMs, windowsAt(ctx.evenMs(from + beat) - ctx.evenMs(from), ctx.windows), side);
    const pressScore = timing.pressScore ?? timing.score;
    if (Math.abs(timing.errorMs - e.errorMs) > 1) out.push({ step: e.step, detail: `note ${i} measured ${timing.errorMs.toFixed(1)} ms off` });
    else if (timing.verdict !== want.verdict || Math.abs(pressScore - want.score) > 1) out.push({ step: e.step, detail: `note ${i} judged ${timing.verdict} ${pressScore}, played ${want.verdict} ${want.score}` });
    const needed = fullHoldMs(e.valueMs, DEFAULT_HOLD_RULES) - e.offsetMs;
    const wrongHold = (e.heldMs >= needed + 1 && timing.hold !== 100) || (e.heldMs < needed - 1 && timing.hold === 100);
    if (timing.hold !== undefined && wrongHold) out.push({ step: e.step, detail: `note ${i} held ${e.heldMs.toFixed(0)} of ${e.valueMs.toFixed(0)} ms judged hold ${timing.hold}` });
  }
  return out;
}
