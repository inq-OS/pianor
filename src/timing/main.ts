/**
 * The timing lab (`timing.html`, ft_Y_27): the maintainer's page for how late the keyboard and the computer are. Reached from
 * the admin's menu and from a power user's errand manager, never from a player's screens. Plain and sharp (d338): grown-ups
 * only, English only like the hardware check (`spike.html`). `?device=virtual` runs it against the simulated EZ-220.
 *
 * - The MIDI timing log's switch, its saved sessions and their CSV export (rule 1).
 * - The microphone tests (rule 5): speakers to microphone, MIDI out to the keyboard's sound, and a key's MIDI time against
 *   its sound. No one's timing is in them.
 * - The metronome match (rule 3): the beat of a metronome outside the game, from taps or heard by the microphone; the game
 *   clicks on it and the player moves its click until the two merge, then once more after a random shift.
 * - The keyboard against the speakers (rule 4): a note on the keyboard and a click on the speakers, merged the same way.
 * - The results kept on this device and the offset they propose for Tempo mode, which is never applied from here (rule 6).
 */
import { MS_PER_SECOND } from '../core/chart';
import type { KeyValueStore } from '../core/progression';
import { fitBeat, fitHeardBeat, HEARD_GAPS_MS, nextBeat, refitBeat, type BeatFit } from '../core/timing/beat';
import { deriveDelays, latestRuns, matchResult, measure, proposedOffset, type DelayKind, type DelayRun, type Measurement } from '../core/timing/delays';
import { logCsv, summarizeSession } from '../core/timing/logFile';
import { describeFinding, describeSpot, repeatedSpots, reviewSession } from '../core/timing/review';
import { checkStart, clampMatch, MATCH_RANGE_MS, nudgeForKey, COARSE_STEP_MS, FINE_STEP_MS } from '../core/timing/match';
import { findOnset, findOnsets, type Recording } from '../core/timing/onset';
import type { NoteEvent } from '../core/judge/types';
import { openBrowserMicrophone } from '../io/audio/mic/browserCapture';
import type { Capture } from '../io/audio/mic/MicrophoneKeyboard';
import { AudioSongClock } from '../io/audio/SongClock';
import { createTimingStore, type TimingStore } from '../io/debug/timingStore';
import { KNOWN_KEYBOARD_NAME } from '../io/midi/keyboardProfiles';
import { WebMidiKeyboard } from '../io/midi/WebMidiKeyboard';
import { VirtualEz220 } from '../io/mock/VirtualEz220';
import { chooseSaveStore } from '../io/storage/chooseSaveStore';
import { openIndexedDbStore } from '../io/storage/IndexedDbStore';
import { LocalStorageStore } from '../io/storage/LocalStorageStore';

const params = new URLSearchParams(location.search);
const device = params.get('device') === 'virtual' ? new VirtualEz220() : null;

/** The microphone tests' tries, gaps and windows (ms). `AX-3 provisional:` a first guess. */
const MIC = {
  speakerClicks: 20, clickGap: 600, keyboardNotes: 30, noteGap: 900, jitter: 150, keyPresses: 20, minPressGap: 1500,
  note: 72, velocity: 100, noteLength: 150, lead: 400,
} as const;
/** How long the microphone listens to a metronome (ms). */
const HEAR_MS = 8000;
/** Taps stop counting as taps once none came for this many beats: the beat locks. */
const LOCK_AFTER_BEATS = 2.5;
const SCHEDULE_AHEAD_MS = 150;
const TICK_MS = 25;

// ---------------------------------------------------------------------------------------------------------------- DOM

type Child = Node | string;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}
const button = (label: string, onClick: () => void, quiet = false) => el('button', { type: 'button', className: quiet ? 'quiet' : '', onclick: onClick }, label);
const ms = (v: number | null | undefined, digits = 1) => (v === null || v === undefined ? '–' : `${v.toFixed(digits)} ms`);
const signed = (v: number) => `${v > 0 ? '+' : ''}${v} ms`;

// ---------------------------------------------------------------------------------------------------------------- audio and MIDI

let context: AudioContext | null = null;
let clock: AudioSongClock | null = null;
let keyboard: WebMidiKeyboard | null = null;
let midiProblem = '';
let store: TimingStore | null = null;
const noteListeners = new Set<(event: NoteEvent) => void>();

function audio(): { context: AudioContext; clock: AudioSongClock } {
  if (!context) {
    context = new AudioContext({ latencyHint: 'interactive' });
    clock = new AudioSongClock(context);
  }
  if (context.state === 'suspended') void context.resume();
  return { context, clock: clock! };
}

/** Song time now (ms): the audio clock once it runs, as in the game. */
const songNow = () => audio().clock.nowMs();
/** A song time as a DOM time, for a MIDI send at that moment. */
const domAt = (songMs: number) => performance.now() + (songMs - audio().clock.fromDomTime(performance.now()));

let clickBuffer: AudioBuffer | null = null;
/** Clicks scheduled and not yet played, so a stop can take them back. */
const pendingClicks = new Set<AudioBufferSourceNode>();

function silenceSpeakers(): void {
  for (const source of pendingClicks) source.stop();
  pendingClicks.clear();
}
/** A short, sharp click on the speakers at a song time: 2 kHz, gone in 20 ms, so its start is easy to hear and to find. */
function clickAt(songMs: number, gain = 0.9): void {
  const { context: ctx } = audio();
  if (!clickBuffer) {
    clickBuffer = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.02), ctx.sampleRate);
    const data = clickBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const t = i / ctx.sampleRate;
      data[i] = Math.sin(2 * Math.PI * 2000 * t) * Math.exp(-t / 0.003);
    }
  }
  const source = ctx.createBufferSource();
  const level = ctx.createGain();
  level.gain.value = gain;
  source.buffer = clickBuffer;
  source.connect(level).connect(ctx.destination);
  pendingClicks.add(source);
  source.onended = () => pendingClicks.delete(source);
  source.start(Math.max(ctx.currentTime, songMs / MS_PER_SECOND));
}

/** A note on the keyboard at a song time, on its sound channel (on the EZ-220 one that lights no key), released after `lengthMs`. */
function keyboardNoteAt(songMs: number, midi: number = MIC.note, lengthMs: number = MIC.noteLength): boolean {
  const output = keyboard?.output();
  if (!output || !keyboard) return false;
  const channel = keyboard.profile().soundChannel;
  try {
    output.send([0x90 | channel, midi, MIC.velocity], domAt(songMs));
    output.send([0x80 | channel, midi, 0], domAt(songMs + lengthMs));
  } catch {
    return false;
  }
  return true;
}

/** Stops every note still to come on the keyboard: the ones sent ahead with a time stamp too (where the browser can clear them). */
function silenceKeyboard(): void {
  const output = keyboard?.output() as (MIDIOutput & { clear?: () => void }) | null | undefined;
  if (!output || !keyboard) return;
  try {
    output.clear?.();
    output.send([0xb0 | keyboard.profile().soundChannel, 123, 0]);
  } catch {
    // unplugged: nothing sounds
  }
}

async function openMidi(): Promise<void> {
  try {
    keyboard = await WebMidiKeyboard.create({
      ...(device ? { requestAccess: () => Promise.resolve(device.access) } : {}),
      toSongTimeMs: (t) => audio().clock.fromDomTime(t), preferName: KNOWN_KEYBOARD_NAME,
    });
    keyboard.onNote((event) => noteListeners.forEach((listener) => listener(event)));
    keyboard.onStatus(() => renderStatus());
  } catch (error) {
    midiProblem = error instanceof Error ? error.message : 'MIDI could not be opened';
  }
  renderStatus();
}

async function openStore(): Promise<TimingStore> {
  let local: KeyValueStore | null;
  try {
    localStorage.setItem('pianor/probe', '1');
    localStorage.removeItem('pianor/probe');
    local = new LocalStorageStore(localStorage);
  } catch {
    local = null;
  }
  const chosen = await chooseSaveStore({ openIdb: () => openIndexedDbStore(indexedDB), local });
  return createTimingStore(chosen.store);
}

// ---------------------------------------------------------------------------------------------------------------- the microphone

/** The microphone's chunks, with the song time of each one's first sample; about the last 30 seconds are kept. */
class Recorder {
  private chunks: { samples: Float32Array; startMs: number }[] = [];
  private capture: Capture | null = null;
  label = '';

  get open(): boolean {
    return this.capture !== null;
  }

  async start(): Promise<void> {
    if (this.capture) return;
    const { context: ctx } = audio();
    this.capture = await openBrowserMicrophone(ctx, (samples, startMs) => {
      this.chunks.push({ samples: samples.slice(), startMs });
      const keep = Math.ceil((30 * ctx.sampleRate) / samples.length);
      if (this.chunks.length > keep) this.chunks.splice(0, this.chunks.length - keep);
    });
    this.label = this.capture.label;
  }

  stop(): void {
    this.capture?.stop();
    this.capture = null;
  }

  /** The samples between two song times as one recording (the chunks are taken as following one another without a gap). */
  between(fromMs: number, toMs: number): Recording | null {
    const sampleRate = audio().context.sampleRate;
    const parts = this.chunks.filter((c) => c.startMs + (c.samples.length * 1000) / sampleRate > fromMs && c.startMs < toMs);
    if (parts.length === 0) return null;
    const samples = new Float32Array(parts.reduce((n, c) => n + c.samples.length, 0));
    let at = 0;
    for (const c of parts) {
      samples.set(c.samples, at);
      at += c.samples.length;
    }
    return { samples, sampleRate, startMs: parts[0]!.startMs };
  }
}
const recorder = new Recorder();

const wait = (delayMs: number) => new Promise<void>((resolve) => setTimeout(resolve, delayMs));
const jitter = () => Math.random() * MIC.jitter;

// ---------------------------------------------------------------------------------------------------------------- page

const root = document.getElementById('timing')!;
const statusLine = el('div', { className: 'status' });
root.append(el('header', {}, el('h1', {}, 'Timing lab'), el('a', { href: './index.html' }, 'Back to the game'),
  button('Stop everything', () => stopEverything(), true)), statusLine);

/** Every test stops: no click, no note and no microphone is left running. */
function stopEverything(): void {
  micStop = true;
  stopMetronome();
  stopPair();
  silenceKeyboard();
  silenceSpeakers();
  if (!micBusy) recorder.stop();
  renderStatus();
}

function renderStatus(): void {
  const ctx = context;
  const midi = keyboard?.getStatus();
  const out = keyboard?.output();
  statusLine.textContent = [
    device ? 'SIMULATED keyboard' : midiProblem ? `MIDI: ${midiProblem}` : `MIDI in: ${midi?.state === 'connected' ? midi.name ?? 'connected' : 'none'}, out: ${out ? out.name ?? 'yes' : 'none'}`,
    ctx ? `audio ${ctx.sampleRate} Hz, base ${(ctx.baseLatency * 1000).toFixed(1)} ms, output ${ctx.outputLatency ? `${(ctx.outputLatency * 1000).toFixed(1)} ms` : 'not reported'} (browser's own figures)` : 'audio starts with the first test',
    recorder.open ? `microphone: ${recorder.label}` : 'microphone: off',
  ].join(' · ');
}

// ---- results kept on this device

const NAMES: Record<DelayKind, string> = {
  speakers: 'Speakers → microphone', keyboardOut: 'MIDI out → keyboard sound → microphone', keyIn: 'Key: MIDI time − its sound at the microphone',
  metronome: 'Metronome match, taps (your keys reach the game late by)', metronomeHeard: 'Metronome match, heard (speakers + microphone)',
  keyboardVsSpeakers: 'Keyboard sounds later than the speakers by',
};
const resultsBody = el('div');
const resultsSection = el('section', {}, el('h2', {}, 'Results on this computer'), resultsBody);
let runs: DelayRun[] = [];

async function addRun(kind: DelayKind, m: Measurement): Promise<void> {
  const run: DelayRun = { kind, valueMs: m.valueMs, spreadMs: m.spreadMs, found: m.found, tried: m.tried, at: Date.now() };
  runs = [...runs, run];
  await store?.addRun(run).catch(() => undefined);
  renderResults();
}

function renderResults(): void {
  const latest = latestRuns(runs);
  const value = (k: 'speakers' | 'keyboardOut' | 'keyIn') => latest[k]?.valueMs;
  const parts: Partial<Record<'speakers' | 'keyboardOut' | 'keyIn', number>> = {};
  for (const k of ['speakers', 'keyboardOut', 'keyIn'] as const) if (value(k) !== undefined) parts[k] = value(k)!;
  const derived = deriveDelays(parts);
  const proposal = proposedOffset(runs);
  const rows = (Object.keys(NAMES) as DelayKind[]).map((k) => {
    const r = latest[k];
    return el('tr', {}, el('td', {}, NAMES[k]), el('td', { className: 'num' }, r ? ms(r.valueMs) : '–'), el('td', { className: 'num' }, r ? `± ${ms(r.spreadMs)}` : ''),
      el('td', { className: 'num' }, r ? `${r.found}/${r.tried}` : ''), el('td', {}, r ? new Date(r.at).toLocaleString() : ''));
  });
  resultsBody.replaceChildren(
    el('table', {}, el('tr', {}, el('th', {}, 'Newest result'), el('th', { className: 'num' }, 'median'), el('th', { className: 'num' }, 'spread'), el('th', { className: 'num' }, 'heard'), el('th', {}, 'when')), ...rows),
    el('table', { style: 'margin-top:6px' },
      el('tr', {}, el('td', {}, 'Keyboard later than the speakers (keyboard out − speakers)'), el('td', { className: 'num', id: 'derived-keyboard' }, ms(derived.keyboardAfterSpeakersMs))),
      el('tr', {}, el('td', {}, 'MIDI there and back (keyboard out + key)'), el('td', { className: 'num', id: 'derived-roundtrip' }, ms(derived.midiRoundTripMs))),
      el('tr', {}, el('td', {}, 'A press exactly on the click is judged late by (speakers + key)'), el('td', { className: 'num', id: 'derived-judged' }, ms(derived.judgedLateByMs)))),
    el('p', { className: 'hint', id: 'proposal' }, ...(proposal
      ? [`Proposed offset for Tempo mode: ${proposal.ms.toFixed(1)} ms (from the ${proposal.from === 'microphone' ? 'microphone tests' : 'metronome match'}). Not applied from here: `,
        el('a', { href: 'system.html', target: '_blank' }, 'System config'), ' has a button that tries it (input, input.midi.lateMs). The keyboard\'s own key-to-sound time is not in it; no test here can see it.']
      : ['No offset to propose yet: run the speakers test and the key test, or the metronome match.'])),
  );
}

// ---- the MIDI timing log

const logSwitch = el('input', { type: 'checkbox', id: 'log-on' });
const logInfo = el('div');
root.append(el('section', {},
  el('h2', {}, 'MIDI timing log'),
  el('p', { className: 'hint' }, 'While on, the game keeps every MIDI message from the keyboard (its bytes, the browser\'s time stamp, when the game handled it) beside what the judge made of each key, and saves each screen\'s keys and each piece played as a session, with the screen, piece, mode, settings, game version and keyboard (the newest 30). It takes effect when the game opens next. On by default: it costs a few memory writes a key; off, it costs nothing. Each pass below lists every note the judge marked wrong or missed, and whether its key was pressed after all (too late, too early, or sent twice).'),
  el('div', { className: 'row' }, el('label', {}, logSwitch, ' Record the MIDI timing log'),
    button('Download CSV', () => void downloadLog()), button('Delete saved sessions', () => void clearLog(), true)),
  logInfo));
logSwitch.onchange = () => void store?.setLogOn(logSwitch.checked).then(renderLog);

async function renderLog(): Promise<void> {
  if (!store) return;
  logSwitch.checked = await store.logOn();
  const sessions = await store.sessions();
  if (sessions.length === 0) {
    logInfo.replaceChildren(el('p', { className: 'hint', id: 'log-sessions' }, 'No sessions saved.'));
    return;
  }
  const newest = sessions.slice(-10).reverse();
  // rule 8: the notes marked in more than one pass of a piece, where to look first
  const spots = repeatedSpots(sessions);
  logInfo.replaceChildren(
    el('div', { id: 'log-spots' }, el('h3', {}, 'Repeated spots'), spots.length > 0
      ? el('ul', {}, ...spots.map((spot) => el('li', {}, describeSpot(spot))))
      : el('p', { className: 'hint' }, 'No note was marked in more than one pass of a piece.')),
    el('table', { id: 'log-sessions' },
    el('tr', {}, el('th', {}, 'Session'), el('th', { className: 'num' }, 'presses'), el('th', { className: 'num' }, 'right / wrong / missed'), el('th', { className: 'num' }, 'pressed, not counted'), el('th', { className: 'num' }, 'browser delivery'), el('th', { className: 'num' }, 'Tempo offset'), el('th', { className: 'num' }, 'clock jitter (sd)')),
    ...newest.map((s) => {
      const sum = summarizeSession(s);
      const { counts, misjudged } = reviewSession(s);
      return el('tr', {}, el('td', {}, s.label), el('td', { className: 'num' }, String(sum.keys)), el('td', { className: 'num' }, `${counts.correct} / ${counts.wrong} / ${counts.missed}`),
        el('td', { className: 'num' }, String(misjudged)), el('td', { className: 'num' }, ms(sum.deliveryMedianMs)),
        el('td', { className: 'num' }, sum.offsetMedianMs === null ? '–' : `${ms(sum.offsetMedianMs)} ± ${ms(sum.offsetSpreadMs)}`), el('td', { className: 'num' }, ms(s.clock.sdMs, 2)));
    })),
  // rule 8: every note marked wrong or missed, and whether its key was pressed after all
  el('div', { id: 'log-review' }, ...newest.map((s, i) => {
    const review = reviewSession(s);
    const items = review.findings.map((f) => el('li', {}, `${f.bar === null ? '' : `bar ${f.bar + 1}, `}${(f.songMs / 1000).toFixed(2)} s: ${describeFinding(f)}`));
    return el('details', i === 0 ? { open: true } : {}, el('summary', {}, `${s.label}: ${review.findings.length} marked wrong or missed, ${review.misjudged} of them pressed after all`),
      items.length > 0 ? el('ul', {}, ...items) : el('p', { className: 'hint' }, 'Every note right.'));
  })));
}

async function downloadLog(): Promise<void> {
  if (!store) return;
  const blob = new Blob([logCsv(await store.sessions())], { type: 'text/csv' });
  const link = el('a', { href: URL.createObjectURL(blob), download: `pianor-midi-log-${new Date().toISOString().replace(/[:.]/g, '-')}.csv` });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

async function clearLog(): Promise<void> {
  if (!store || !window.confirm('Delete every saved MIDI log session?')) return;
  await store.clearSessions();
  await renderLog();
}

// ---- the microphone tests

const micStatus = el('p', { className: 'hint', id: 'mic-status' });
const micButtons: HTMLButtonElement[] = [];
let micBusy = false;
root.append(el('section', {},
  el('h2', {}, 'Microphone tests (no one\'s timing in them)'),
  el('p', { className: 'hint' }, 'Put the laptop on the keyboard, both turned up (the laptop\'s own volume too), reverb off on the keyboard, in a quiet room. The browser\'s voice processing is off. The microphone\'s own delay cancels out of every number below. MIDI in cannot be measured without a key press: the keyboard sends nothing by itself.'),
  el('div', { className: 'row' },
    ...[
      button('1. Speakers', () => void micTest('speakers')), button('2. Keyboard out', () => void micTest('keyboardOut')),
      button('3. Keys (tap a key, let go, every 2 seconds)', () => void micTest('keyIn')),
    ].map((b) => {
      micButtons.push(b);
      return b;
    }),
    button('Stop', () => {
      micStop = true;
    }, true)),
  micStatus));
let micStop = false;

async function micTest(kind: 'speakers' | 'keyboardOut' | 'keyIn'): Promise<void> {
  if (micBusy) return;
  micBusy = true;
  micStop = false;
  // no click of the matches below may run while the microphone listens, and no key may nudge them
  stopMetronome();
  stopPair();
  micButtons.forEach((b) => (b.disabled = true));
  try {
    micStatus.textContent = 'Asking for the microphone ...';
    await recorder.start();
    renderStatus();
    await wait(500);
    const values = kind === 'speakers' ? await speakersTest() : kind === 'keyboardOut' ? await keyboardOutTest() : await keyInTest();
    if (values === null) {
      silenceKeyboard();
      silenceSpeakers();
    }
    if (values === null) return;
    const m = measure(values);
    if (m) {
      await addRun(kind, m);
      micStatus.textContent = `${NAMES[kind]}: ${ms(m.valueMs)} ± ${ms(m.spreadMs)} (${m.found} of ${m.tried} heard).`;
    } else micStatus.textContent = `Too few heard (${values.filter((v) => v !== null).length} of ${values.length}): turn the sound up or move the microphone closer.`;
  } catch (error) {
    micStatus.textContent = `The microphone could not be used (${error instanceof Error ? error.message : 'unknown'}).`;
  } finally {
    micBusy = false;
    recorder.stop();
    renderStatus();
    micButtons.forEach((b) => (b.disabled = false));
  }
}

/** Plays sounds at song times and returns, for each, where the microphone heard it start minus when it was due. */
async function playAndHear(count: number, gapMs: number, searchMs: number, play: (atMs: number, i: number) => boolean): Promise<(number | null)[] | null> {
  const start = songNow() + MIC.lead;
  const times: number[] = [];
  let at = start;
  for (let i = 0; i < count; i++) {
    times.push(at);
    at += gapMs + jitter();
  }
  // a key pressed meanwhile sounds too: the tries it falls near are left out
  const pressed: number[] = [];
  const onKey = (event: NoteEvent) => {
    if (event.kind === 'on') pressed.push(event.timeMs);
  };
  noteListeners.add(onKey);
  try {
    return await playThenHear(times, at, searchMs, play, pressed);
  } finally {
    noteListeners.delete(onKey);
  }
}

async function playThenHear(times: readonly number[], at: number, searchMs: number, play: (atMs: number, i: number) => boolean, pressed: readonly number[]): Promise<(number | null)[] | null> {
  const count = times.length;
  for (let i = 0; i < count; i++) {
    if (!play(times[i]!, i)) {
      micStatus.textContent = 'No keyboard output: plug in the keyboard.';
      return null;
    }
  }
  while (songNow() < at + searchMs) {
    if (micStop) {
      micStatus.textContent = 'Stopped.';
      return null;
    }
    micStatus.textContent = `Listening ... ${Math.max(0, Math.ceil((at + searchMs - songNow()) / 1000))} s. Do not touch the keys.`;
    await wait(200);
  }
  return times.map((t) => {
    if (pressed.some((p) => p > t - 400 && p < t + searchMs)) return null;
    const rec = recorder.between(t - 200, t + searchMs);
    const heard = rec ? findOnset(rec, { noiseFromMs: t - 150, noiseToMs: t - 20, fromMs: t - 20, toMs: t + searchMs }) : null;
    return heard === null ? null : heard - t;
  });
}

const speakersTest = () => playAndHear(MIC.speakerClicks, MIC.clickGap, 450, (t) => {
  clickAt(t);
  return true;
});

const keyboardOutTest = () => playAndHear(MIC.keyboardNotes, MIC.noteGap, 600, (t, i) => keyboardNoteAt(t, MIC.note + (i % 2) * 4));

/** Each key press: its MIDI song time minus where the microphone heard the keyboard sound it. */
async function keyInTest(): Promise<(number | null)[] | null> {
  const presses: number[] = [];
  const off = (event: NoteEvent) => {
    if (event.kind !== 'on' || presses.length >= MIC.keyPresses) return;
    if (presses.length > 0 && event.timeMs - presses.at(-1)! < MIC.minPressGap) return;
    presses.push(event.timeMs);
  };
  noteListeners.add(off);
  try {
    while (presses.length < MIC.keyPresses || songNow() < presses.at(-1)! + 400) {
      if (micStop) {
        micStatus.textContent = 'Stopped.';
        return null;
      }
      micStatus.textContent = `Tap any key firmly and let go at once, about every 2 seconds, so each note has died away before the next: ${presses.length} of ${MIC.keyPresses}. Your timing does not matter.`;
      await wait(150);
    }
  } finally {
    noteListeners.delete(off);
  }
  return presses.map((s) => {
    const rec = recorder.between(s - 500, s + 250);
    const heard = rec ? findOnset(rec, { noiseFromMs: s - 450, noiseToMs: s - 250, fromMs: s - 250, toMs: s + 200 }) : null;
    return heard === null ? null : s - heard;
  });
}

// ---- matching by ear (shared by the metronome match and the keyboard against the speakers)

interface Match {
  value: number;
  first: number | null;
  set(ms: number): void;
  key(event: NoteEvent): void;
  reset(): void;
}

/** A slider with its value, the in-sync button, the check after a random shift and the result line. */
function matchPanel(id: string, what: string, onResult: (first: number, check: number) => void): { node: HTMLElement; match: Match; enable(on: boolean): void } {
  const slider = el('input', { type: 'range', min: String(-MATCH_RANGE_MS), max: String(MATCH_RANGE_MS), step: '1', value: '0', id: `${id}-slider` });
  const value = el('span', { className: 'value', id: `${id}-value` }, signed(0));
  const phase = el('span', { className: 'hint', id: `${id}-phase` });
  const sync = button('In sync (1 of 2)', () => match.key({ kind: 'on', midi: 60, velocity: 1, timeMs: 0, source: 'page' }));
  const result = el('p', { className: 'hint', id: `${id}-result` });
  const match: Match = {
    value: 0, first: null,
    set(v) {
      this.value = clampMatch(v);
      slider.value = String(this.value);
      value.textContent = signed(this.value);
    },
    key(event) {
      if (event.kind !== 'on' || slider.disabled) return;
      const nudge = nudgeForKey(event.midi);
      if (nudge.kind === 'move') {
        this.set(this.value + nudge.ms);
        return;
      }
      if (this.first === null) {
        this.first = this.value;
        this.set(checkStart(this.value, Math.random));
        phase.textContent = 'Check: the click was moved by a random amount. Bring it back into sync.';
        sync.textContent = 'In sync (2 of 2)';
        result.textContent = '';
        return;
      }
      const r = matchResult(this.first, this.value);
      result.textContent = `First ${signed(this.first)}, check ${signed(this.value)}: ${r.agrees ? 'they agree' : 'they disagree'} within ${r.disagreementMs} ms.`;
      result.className = `hint ${r.agrees ? 'good' : 'bad'}`;
      // only two alignments that agree are a result (MATCH_AGREE_MS): a disagreement is shown, never saved
      if (r.agrees) onResult(this.first, this.value);
      this.first = null;
      sync.textContent = 'In sync (1 of 2)';
      phase.textContent = r.agrees ? 'Saved. In sync again starts another check.' : 'Not saved. In sync again starts another check.';
    },
    reset() {
      this.first = null;
      sync.textContent = 'In sync (1 of 2)';
      this.set(0);
      phase.textContent = 'Move the game\'s click until you hear one click, then In sync.';
      result.textContent = '';
    },
  };
  slider.oninput = () => match.set(Number(slider.value));
  const node = el('div', {},
    el('div', { className: 'row' }, el('label', {}, `${what} `, slider), value, sync),
    el('p', { className: 'hint' }, `Piano keys: middle C = in sync; below it earlier, above it later (${FINE_STEP_MS} ms within an octave, ${COARSE_STEP_MS} ms further out). Computer keys: ← → (Shift: ${COARSE_STEP_MS} ms), Enter. A piano key sounds too: turn the keyboard down if it covers the clicks.`),
    phase, result);
  const enable = (on: boolean) => {
    slider.disabled = !on;
    sync.disabled = !on;
  };
  enable(false);
  return { node, match, enable };
}

/** Which match the piano and computer keys move: the one whose clicks run. */
let activeMatch: Match | null = null;
noteListeners.add((event) => activeMatch?.key(event));
window.addEventListener('keydown', (event) => {
  // Enter on a focused button presses that button: the window's Enter is left to it
  if (!activeMatch || event.target instanceof HTMLButtonElement || (event.target instanceof HTMLInputElement && event.target.type !== 'range')) return;
  const step = event.shiftKey ? COARSE_STEP_MS : FINE_STEP_MS;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    activeMatch.set(activeMatch.value + (event.key === 'ArrowLeft' ? -step : step));
  } else if (event.key === 'Enter') {
    event.preventDefault();
    activeMatch.key({ kind: 'on', midi: 60, velocity: 1, timeMs: 0, source: 'page' });
  }
});

/** A metronome of the game's own on a beat, run by a timer that schedules what falls in the next 150 ms. */
class Ticker {
  private timer: ReturnType<typeof setInterval> | null = null;
  private next = 0;

  /** How far ahead beats are scheduled (ms): beyond the slider's reach where a click may be moved before its beat. */
  constructor(private readonly aheadMs = SCHEDULE_AHEAD_MS) {}

  get running(): boolean {
    return this.timer !== null;
  }

  /** `beat` gives the phase and period now; `tick` schedules one beat at its song time. */
  start(beat: () => { phaseMs: number; periodMs: number }, tick: (atMs: number) => void): void {
    this.stop();
    const first = beat();
    this.next = nextBeat(songNow() + 100, first.phaseMs, first.periodMs);
    this.timer = setInterval(() => {
      const b = beat();
      while (this.next < songNow() + this.aheadMs) {
        // the slider may have moved the beat: the next beat is found on the beat as it is now
        const at = nextBeat(this.next - b.periodMs / 2, b.phaseMs, b.periodMs);
        tick(at);
        this.next = at + b.periodMs;
      }
    }, TICK_MS);
  }

  stop(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
  }
}

// ---- the metronome match

const metronome = { taps: [] as number[], fit: null as BeatFit | null, state: 'idle' as 'idle' | 'tapping' | 'hearing' | 'locked', source: 'taps' as 'taps' | 'heard' };
const metronomeTicker = new Ticker();
const beatLine = el('p', { className: 'row', id: 'metronome-beat' });
const metronomePanel = matchPanel('metronome', 'Game\'s click', (first, check) => {
  // the click had to move by the slider to sound with the metronome: the keys (taps) or the microphone are that much late
  const r = matchResult(first, check);
  void addRun(metronome.source === 'taps' ? 'metronome' : 'metronomeHeard', { valueMs: -r.valueMs, spreadMs: r.disagreementMs, found: 2, tried: 2 });
});
const bpmButtons = [button('−1 BPM', () => moveBpm(-1), true), button('+1 BPM', () => moveBpm(1), true)];
root.append(el('section', {},
  el('h2', {}, 'Metronome match (by ear)'),
  el('p', { className: 'hint' }, 'Start a metronome of your own beside the computer. Either tap along on any key (8 taps or more, then stop: after two quiet beats the game takes the beat), or let the microphone hear it. The game then clicks on that beat; move its click until you hear one click. With taps, the result is your keys\' delay including your own tapping habit; heard, it is the speakers plus the microphone, a check of test 1 by ear.'),
  el('div', { className: 'row' },
    button('Tap along', () => void startMetronome('taps')), button('Hear it', () => void startMetronome('heard')),
    button('Stop', () => stopMetronome(), true), ...bpmButtons),
  beatLine, metronomePanel.node));

function moveBpm(by: number): void {
  if (!metronome.fit || metronome.state !== 'locked') return;
  metronome.fit = refitBeat(metronome.taps, metronome.fit.bpm + by) ?? metronome.fit;
  showBeat();
}

function showBeat(): void {
  const f = metronome.fit;
  const what = metronome.source === 'taps' ? 'taps' : 'clicks heard';
  if (metronome.state === 'tapping') beatLine.textContent = `${metronome.taps.length} taps${f ? `, ${f.bpm} BPM` : ''}. Stop tapping when you have 8 or more: until the beat locks, keys are taps.`;
  else if (metronome.state === 'hearing') beatLine.textContent = 'Listening to your metronome ...';
  else if (metronome.state === 'locked' && f) beatLine.textContent = `${f.bpm} BPM (fitted ${(60_000 / f.fittedPeriodMs).toFixed(2)}), ${f.used} ${what}, spread ${ms(f.sdMs)}.`;
  else beatLine.textContent = '';
}

function startMetronome(source: 'taps' | 'heard'): Promise<void> | void {
  stopMetronome();
  audio();
  metronome.source = source;
  metronome.taps = [];
  metronome.fit = null;
  metronomePanel.match.reset();
  if (source === 'heard') return hearMetronome();
  metronome.state = 'tapping';
  showBeat();
}

async function hearMetronome(): Promise<void> {
  metronome.state = 'hearing';
  showBeat();
  try {
    await recorder.start();
    renderStatus();
  } catch {
    beatLine.textContent = 'The microphone could not be used.';
    metronome.state = 'idle';
    return;
  }
  const from = songNow();
  while (songNow() < from + HEAR_MS) {
    if (metronome.state !== 'hearing') {
      recorder.stop();
      return;
    }
    beatLine.textContent = `Listening to your metronome ... ${Math.ceil((from + HEAR_MS - songNow()) / 1000)} s`;
    await wait(200);
  }
  recorder.stop();
  renderStatus();
  const rec = recorder.between(from, from + HEAR_MS);
  // a click's echo or ring is a second onset: the least gap grows until the onsets left fall on a steady beat
  const heard = rec ? fitHeardBeat((gap) => findOnsets(rec, gap).filter((t) => t >= from)) : null;
  metronome.taps = heard?.onsets ?? (rec ? findOnsets(rec, HEARD_GAPS_MS[0]).filter((t) => t >= from) : []);
  metronome.fit = heard?.fit ?? null;
  if (!metronome.fit) {
    beatLine.textContent = `Heard ${metronome.taps.length} clicks, no steady beat: turn the metronome up or move it closer.`;
    metronome.state = 'idle';
    return;
  }
  lockMetronome();
}

function lockMetronome(): void {
  metronome.state = 'locked';
  showBeat();
  metronomePanel.enable(true);
  activeMatch = metronomePanel.match;
  metronomeTicker.start(() => ({ phaseMs: metronome.fit!.phaseMs + metronomePanel.match.value, periodMs: metronome.fit!.periodMs }), (at) => clickAt(at));
}

function stopMetronome(): void {
  metronomeTicker.stop();
  metronome.state = 'idle';
  metronomePanel.enable(false);
  if (activeMatch === metronomePanel.match) activeMatch = null;
  showBeat();
}

noteListeners.add((event) => {
  if (metronome.state !== 'tapping' || event.kind !== 'on') return;
  metronome.taps.push(event.timeMs);
  metronome.fit = fitBeat(metronome.taps);
  showBeat();
});
setInterval(() => {
  const f = metronome.fit;
  if (metronome.state === 'tapping' && f && songNow() - metronome.taps.at(-1)! > LOCK_AFTER_BEATS * f.periodMs) lockMetronome();
}, 100);

// ---- the keyboard against the speakers

const pairTicker = new Ticker(MATCH_RANGE_MS + SCHEDULE_AHEAD_MS);
const PAIR_PERIOD_MS = 1000;
const pairPanel = matchPanel('pair', 'Speakers\' click', (first, check) => {
  // the speakers' click moved later by the slider to sound with the keyboard's note: the keyboard is that much later
  const r = matchResult(first, check);
  void addRun('keyboardVsSpeakers', { valueMs: r.valueMs, spreadMs: r.disagreementMs, found: 2, tried: 2 });
});
const pairLine = el('p', { className: 'hint', id: 'pair-status' });
root.append(el('section', {},
  el('h2', {}, 'Keyboard against the speakers (by ear)'),
  el('p', { className: 'hint' }, 'Once a second the game plays a note on the keyboard and a click on the speakers at the same moment. Move the speakers\' click until the two sound as one. The result is how much later the keyboard sounds; test 2 minus test 1 should give the same.'),
  el('div', { className: 'row' }, button('Start', () => startPair()), button('Stop', () => stopPair(), true)),
  pairLine, pairPanel.node));

function startPair(): void {
  stopMetronome();
  pairPanel.match.reset();
  if (!keyboard?.output()) {
    pairLine.textContent = 'No keyboard output: plug in the keyboard.';
    return;
  }
  pairLine.textContent = 'Playing.';
  pairPanel.enable(true);
  activeMatch = pairPanel.match;
  const phase = songNow() + MATCH_RANGE_MS + SCHEDULE_AHEAD_MS;
  pairTicker.start(() => ({ phaseMs: phase, periodMs: PAIR_PERIOD_MS }), (at) => {
    keyboardNoteAt(at, MIC.note, 120);
    clickAt(at + pairPanel.match.value);
  });
}

function stopPair(): void {
  pairTicker.stop();
  pairPanel.enable(false);
  if (activeMatch === pairPanel.match) activeMatch = null;
  pairLine.textContent = '';
}

root.append(resultsSection);

// ---------------------------------------------------------------------------------------------------------------- start

void openMidi();
void openStore().then(async (s) => {
  store = s;
  runs = await s.runs();
  renderResults();
  await renderLog();
});
renderResults();
renderStatus();
window.addEventListener('pagehide', () => recorder.stop());

/** For the end-to-end tests: the simulated keyboard and the page's state. */
(window as unknown as { __timing: unknown }).__timing = { device, metronome, store: () => store, runs: () => runs };
