/**
 * The setup of an unknown piano (ft_1_89), one question at a time: its two end keys, its key lights, where the game's notes
 * sound, the click, and how late its keys are. A pure state machine: the screen draws `step`, sends the MIDI notes it asks for and hands back keys
 * and answers. Channels count from 0.
 */
import { isWhiteKey } from '../chart/pitch';
import { DRUMS, readEnds, type PianoSetup } from './pianoSetup';

export type SetupStep = 'low' | 'high' | 'ends' | 'hasLights' | 'lights' | 'lightsCheck' | 'sound' | 'click' | 'tap' | 'review';

export interface SetupWalk {
  readonly step: SetupStep;
  /** False for a piano the computer cannot send to: nothing about lights or sound is asked. */
  readonly canSend: boolean;
  /** The channels to try the game's notes on, likeliest first. */
  readonly channels: readonly number[];
  readonly low: number | null;
  readonly high: number | null;
  /** The last key pressed cannot be the answer (the highest key lies under the lowest or beside it; a key that was not lit; uneven taps). */
  readonly wrongKey: boolean;
  /** The velocity the lights are tried at now. */
  readonly lightVelocity: number;
  readonly light: PianoSetup['light'];
  /** Which of `soundChannels` is heard now. */
  readonly tried: number;
  readonly sound: PianoSetup['sound'];
  readonly drums: boolean;
  readonly delay: PianoSetup['delay'];
  /** The piano sends back what it is sent, which would read as the student's keys: nothing may be sent to it. */
  readonly echo: boolean;
}

export type SetupEvent = { kind: 'key'; midi: number } | { kind: 'yes' } | { kind: 'no' } | { kind: 'echo' }
  /** The tap test ended: how late the keys are, or null when the taps were too few or uneven. */
  | { kind: 'taps'; lateMs: number | null }
  /** The tap test again, from the review. */
  | { kind: 'tapAgain' };

/**
 * How the lights are looked for. Velocity 1 lights the EZ-220 without a sound (verified); a piano that shows nothing is tried
 * once more, louder. AX-3 provisional: the louder velocity, and the least distance between the two end keys.
 */
export const PIANO_SETUP_RULES = { lightSoft: 1, lightLoud: 30, leastSpan: 12 };

/** Every channel a light is looked for on. */
const LIGHT_CHANNELS = Array.from({ length: 16 }, (_, c) => c).filter((c) => c !== DRUMS);

/**
 * The channels to try the game's notes on. Most pianos play their own voice on channel 0; Roland's digital pianos play the
 * voice chosen on the piano on channel 3 (its "channel 4", Roland's support pages). The channel known by the piano's name to light its keys is never one of them, whatever
 * its player answered about lights (AX-0).
 */
export function likelyChannels(port: { name: string; manufacturer: string; lightChannel?: number | null }): readonly number[] {
  const all = /roland/i.test(`${port.manufacturer} ${port.name}`) || /\b([FHRGD]P|LX|F)-?\d/i.test(port.name) ? [3, 0, 1] : [0, 1, 3];
  return all.filter((c) => c !== port.lightChannel);
}

export function startWalk(options: { canSend: boolean; channels?: readonly number[] }): SetupWalk {
  return {
    step: 'low', canSend: options.canSend, channels: options.channels ?? [0, 1, 3], low: null, high: null, wrongKey: false,
    lightVelocity: PIANO_SETUP_RULES.lightSoft, light: null, tried: 0, sound: null, drums: false, delay: null, echo: false,
  };
}

/** A piano set up before, at its review: its tap test can be done again without the other questions. */
export function reviewWalk(options: Parameters<typeof startWalk>[0], setup: PianoSetup): SetupWalk {
  return { ...startWalk(options), ...setup, step: 'review' };
}

/** The channels the game's notes are tried on: never the one that lights keys, which would give answers away (AX-0). */
export function soundChannels(walk: SetupWalk): readonly number[] {
  return walk.channels.filter((c) => c !== walk.light?.channel);
}

/**
 * The key each light channel is tried on: every channel at once, each on a white key of its own in the middle of the
 * keyboard, so the key that lights names its channel.
 */
export function lightKeys(walk: SetupWalk): readonly { midi: number; channel: number }[] {
  if (walk.low === null || walk.high === null) return [];
  const whites: number[] = [];
  for (let m = walk.low; m <= walk.high; m++) if (isWhiteKey(m)) whites.push(m);
  const from = Math.max(0, Math.floor((whites.length - LIGHT_CHANNELS.length) / 2));
  return LIGHT_CHANNELS.flatMap((channel, i) => {
    const midi = whites[from + i];
    return midi === undefined ? [] : [{ midi, channel }];
  });
}

/** The one key lit to make sure of the channel found: another key than the one that showed it. */
export function checkKey(walk: SetupWalk): number | null {
  const keys = lightKeys(walk);
  const at = keys.findIndex((k) => k.channel === walk.light?.channel);
  return at < 0 ? null : keys[(at + Math.floor(keys.length / 2)) % keys.length]!.midi;
}

const afterLights = (walk: SetupWalk): SetupWalk => ({ ...walk, step: 'sound', tried: 0, wrongKey: false });
/** Where the click sounds is known now; a delay measured on another click no longer holds. */
const toTap = (walk: SetupWalk): SetupWalk => ({ ...walk, step: 'tap', delay: null, wrongKey: false });
const afterEnds = (walk: SetupWalk): SetupWalk => (walk.canSend ? { ...walk, step: 'hasLights' } : toTap(walk));
/** No light seen: the louder try, then none. */
const noLight = (walk: SetupWalk): SetupWalk => (walk.lightVelocity === PIANO_SETUP_RULES.lightSoft
  ? { ...walk, step: 'lights', light: null, wrongKey: false, lightVelocity: PIANO_SETUP_RULES.lightLoud }
  : afterLights({ ...walk, light: null }));

/** What a key, a Yes or a No does at each step; what is missing changes nothing. */
interface StepAnswers {
  key?: (walk: SetupWalk, midi: number) => SetupWalk;
  yes?: (walk: SetupWalk) => SetupWalk;
  no?: (walk: SetupWalk) => SetupWalk;
}

const fromStart = (walk: SetupWalk): SetupWalk => ({ ...walk, step: 'low', low: null, high: null, wrongKey: false });

function highKey(walk: SetupWalk, midi: number): SetupWalk {
  const low = walk.low!;
  if (midi - low < PIANO_SETUP_RULES.leastSpan) return { ...walk, wrongKey: true };
  const next: SetupWalk = { ...walk, high: midi, wrongKey: false };
  const { odd, shift } = readEnds(low, midi);
  return odd || shift !== 0 ? { ...next, step: 'ends' } : afterEnds(next);
}

function litKey(walk: SetupWalk, midi: number): SetupWalk {
  const lit = lightKeys(walk).find((k) => k.midi === midi);
  return lit ? { ...walk, step: 'lightsCheck', wrongKey: false, light: { channel: lit.channel, velocity: walk.lightVelocity } } : { ...walk, wrongKey: true };
}

const STEPS: Readonly<Record<SetupStep, StepAnswers>> = {
  low: { key: (walk, midi) => ({ ...walk, step: 'high', low: midi, high: null, wrongKey: false }) },
  high: { key: highKey, no: fromStart },
  ends: { yes: afterEnds, no: fromStart },
  hasLights: { yes: (walk) => ({ ...walk, step: 'lights', lightVelocity: PIANO_SETUP_RULES.lightSoft }), no: (walk) => afterLights({ ...walk, light: null }) },
  lights: { key: litKey, no: noLight },
  lightsCheck: { key: (walk, midi) => (midi === checkKey(walk) ? afterLights(walk) : { ...walk, step: 'lights', light: null, wrongKey: true }), no: noLight },
  sound: {
    yes: (walk) => ({ ...walk, step: 'click', sound: { channel: soundChannels(walk)[walk.tried]! } }),
    no: (walk) => (walk.tried + 1 < soundChannels(walk).length ? { ...walk, tried: walk.tried + 1 } : toTap({ ...walk, sound: null, drums: false })),
  },
  click: { yes: (walk) => toTap({ ...walk, drums: true }), no: (walk) => toTap({ ...walk, drums: false }) },
  tap: { no: (walk) => ({ ...walk, step: 'review', wrongKey: false }) },
  review: {},
};

/** What the taps gave: a delay for the click they were played along with, or the same question again. */
const tapped = (walk: SetupWalk, lateMs: number | null): SetupWalk => (lateMs === null
  ? { ...walk, wrongKey: true }
  : { ...walk, step: 'review', wrongKey: false, delay: { click: walk.drums ? 'piano' : 'computer', lateMs } });

/** The steps at which something was sent to the piano, so an echo may come. */
const SENDING: ReadonlySet<SetupStep> = new Set(['lights', 'lightsCheck', 'sound', 'click']);

/** The walk after `event`; an event its step does not ask for changes nothing. */
export function walkOn(walk: SetupWalk, event: SetupEvent): SetupWalk {
  if (event.kind === 'echo') return SENDING.has(walk.step) ? { ...walk, step: 'review', light: null, sound: null, drums: false, delay: null, echo: true } : walk;
  if (event.kind === 'tapAgain') return walk.step === 'review' ? { ...walk, step: 'tap', wrongKey: false } : walk;
  if (event.kind === 'taps') return walk.step === 'tap' ? tapped(walk, event.lateMs) : walk;
  const answers = STEPS[walk.step];
  if (event.kind === 'key') return answers.key?.(walk, event.midi) ?? walk;
  return answers[event.kind]?.(walk) ?? walk;
}

/** What the finished walk found, or null before its end. */
export function setupOf(walk: SetupWalk): PianoSetup | null {
  if (walk.step !== 'review' || walk.low === null || walk.high === null) return null;
  return { low: walk.low, high: walk.high, light: walk.light, sound: walk.sound, drums: walk.drums, delay: walk.delay };
}

/**
 * How long after a note was sent the same note coming in is the piano's echo, in ms, and how many echoes of one
 * question prove it: a student playing along with the tune may hit one or two of its notes in time. The two times may be
 * read from the audio clock a little apart, so an echo can seem to come up to `slipMs` early.
 */
export const ECHO_RULES = { withinMs: 120, proof: 3, slipMs: 20 };

/** Tells the piano sending back our own notes from a person's keys. */
export class EchoEar {
  private sent: { midi: number; atMs: number }[] = [];
  private echoes = 0;

  note(midi: number, atMs: number): void {
    this.sent.push({ midi, atMs });
  }

  /** Whether the note-on that came in at `atMs` is one of ours coming back. */
  heard(midi: number, atMs: number): boolean {
    const at = this.sent.findIndex((s) => s.midi === midi && atMs >= s.atMs - ECHO_RULES.slipMs && atMs - s.atMs <= ECHO_RULES.withinMs);
    if (at < 0) return false;
    this.sent.splice(at, 1);
    this.echoes += 1;
    return true;
  }

  get proven(): boolean {
    return this.echoes >= ECHO_RULES.proof;
  }
}
