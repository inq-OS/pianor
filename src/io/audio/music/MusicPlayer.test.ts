// Covers ft_1_41.AC2, ft_1_41.AC4 (the player: a tune of the hour, quiet between, nothing fetched while off).
import { afterEach, describe, expect, it, vi } from 'vitest';
import tunesJson from '../../../../content/music/tunes.json';
import voicesJson from '../../../../content/music/voices.json';
import { voicesFileSchema, type Hum, type HumRequest, type PlaceNow } from '../../../core/sound/sceneVoices';
import { tunesFileSchema, tuneSeconds } from '../../../core/sound/music';
import { playingAt } from '../../../core/voices';
import { heardHere } from '../../../core/island/earshot';
import { mulberry32 } from '../../../core/random';
import { FakeContext, type FakeParam } from '../../../../tests/helpers/fakeAudio';
import type { MeetingTune } from '../../../core/band/meeting';
import { pianoTrim } from '../mapping';
import { MusicPlayer, TuneVoice } from './MusicPlayer';

/** The size of a voice's file, to tell its notes from the piano's. */
const VOICE_FILE = 16;
const TUNES = tunesFileSchema.parse(tunesJson).tunes;
const at = (phase: PlaceNow['phase'], wind: PlaceNow['wind'] = 1) => (): PlaceNow => ({ phase, wind });

function setup(hum?: Hum, seed = 5, fetchVoice = () => Promise.resolve(new ArrayBuffer(VOICE_FILE)), more: Partial<ConstructorParameters<typeof MusicPlayer>[1]> = {}) {
  const context = new FakeContext();
  const fetched: number[] = [];
  const instruments: string[] = [];
  const player = new MusicPlayer(context as unknown as BaseAudioContext, {
    tunes: TUNES, live: false, rng: mulberry32(seed), ...more,
    sample: (midi) => { fetched.push(midi); return Promise.resolve(new ArrayBuffer(8)); },
    voices: voicesFileSchema.parse(voicesJson).voices,
    voiceSample: (instrument) => { instruments.push(instrument); return fetchVoice(); },
    hum,
  });
  /** Moves the audio clock on to `t`, ticking every half second as the live player does. */
  const runTo = async (t: number) => {
    for (; context.currentTime < t; context.currentTime += 0.5) {
      player.tick();
      await Promise.resolve();
    }
  };
  return { context, player, fetched, instruments, runTo };
}

describe('the music player (ft_1_41)', () => {
  it('ft_0_07.AC8 its piano is as even as the game\'s', async () => {
    const { context, player } = setup();
    const voice = new TuneVoice(context as unknown as BaseAudioContext, TUNES[0]!, await player.ready(), context.destination as unknown as AudioNode, 0, mulberry32(1));
    const gainOf = (midi: number) => {
      voice.play({ kind: 'note', at: 1, midi, velocity: 0.5 });
      return context.gains.at(-1)!.gain.value;
    };
    expect(gainOf(60)).toBeCloseTo(0.5 * pianoTrim(60));
    expect(gainOf(57)).toBeCloseTo(0.5 * pianoTrim(57));
    expect(gainOf(57)).toBeGreaterThan(gainOf(60));
  });

  it('ft_1_41.AC4 fetches nothing and starts no tune while the music is off', async () => {
    const { player, fetched, runTo } = setup();
    player.play(at('day'));
    player.setLevel(0);
    await runTo(30);
    expect(fetched).toEqual([]);
    expect(player.tune).toBeNull();
  });

  it('ft_1_41.AC2 plays a tune of the hour a moment after its screen opens, then rests before the next', async () => {
    const { player, runTo } = setup();
    player.play(at('night'));
    player.setLevel(1);
    await player.ready();
    await runTo(5);
    const first = player.tune;
    expect(TUNES.find((t) => t.id === first)?.phase).toBe('night');
    const length = tuneSeconds(TUNES.find((t) => t.id === first)!);
    // the tune has ended and rung out: quiet, then another night tune
    await runTo(length + 15);
    expect(player.tune).toBeNull();
    await runTo(length + 15 + 70);
    expect(player.tune).not.toBeNull();
    expect(player.tune).not.toBe(first);
  });

  it('ft_1_41.AC2 a screen without music fades the tune out; a new hour lets it play on', async () => {
    const { player, runTo } = setup();
    let hour: 'dawn' | 'day' = 'dawn';
    player.play(at(hour));
    player.setLevel(1);
    await player.ready();
    await runTo(5);
    const tune = player.tune;
    hour = 'day';
    player.play(at(hour));
    await runTo(10);
    expect(player.tune).toBe(tune);
    player.play(null);
    expect(player.tune).toBeNull();
  });

  it('ft_1_41.AC8 fetches an instrument only once its character is there and the music is on, and plays it from the next chord', async () => {
    const { context, player, instruments, runTo } = setup();
    let here: string[] | null = [];
    player.setPresent(() => here);
    player.play(at('day'));
    player.setLevel(1);
    await player.ready();
    await runTo(8);
    expect(instruments).toEqual([]);
    const sung = () => context.sources.filter((s) => (s.buffer as { id: number } | null)?.id === VOICE_FILE).length;
    here = ['fisherman'];
    await runTo(28);
    expect(new Set(instruments)).toEqual(new Set(['harmonica']));
    // nothing new is begun while somebody talks
    here = null;
    await runTo(30);
    const before = sung();
    await runTo(56);
    expect(sung()).toBe(before);
    const talking = player.voicesHushed;
    here = ['fisherman'];
    await runTo(100);
    expect(talking).toBe(true);
    expect(player.voicesHushed).toBe(false);
    expect(sung()).toBeGreaterThan(before);
  });

  it('ft_1_41.AC6 the voices of a place fade as the student walks on to another, while the tune plays on', async () => {
    const { context, player, runTo } = setup();
    player.setPresent(() => ['fisherman']);
    player.play(at('day'));
    player.setLevel(1);
    await player.ready();
    while (player.playingNow === null) await runTo(context.currentTime + 0.5);
    const { tune } = player, left = context.currentTime, voices = context.sources.filter((s) => (s.buffer as { id: number } | null)?.id === VOICE_FILE);
    // on the map nobody stands
    player.setPresent(() => []);
    player.play(at('day'));
    expect(player.playingNow).toBeNull();
    expect(voices.every((s) => s.stoppedAt !== null && s.stoppedAt <= left + 2)).toBe(true);
    player.setPresent(() => ['puuvaim']);
    // the voices' own loudness comes back once the old ones have faded
    expect(context.gains[1]!.gain.calls.at(-1)).toEqual({ type: 'set', args: [expect.closeTo(0.78), left + 2.05] });
    while (player.playingNow === null) await runTo(context.currentTime + 0.5);
    expect(player.playingNow).toBe('puuvaim');
    expect(player.tune).toBe(tune);
  });

  it('ft_1_41.AC7 whoever the student comes to plays within a moment, whatever the music was doing: a slow chord, a tune ringing out, the rest after it', async () => {
    const waits: number[] = [];
    for (let seed = 1; seed <= 60; seed++) {
      const { context, player, runTo } = setup(undefined, seed), start = seed % 2 === 0 ? ['fisherman'] : [];
      player.setPresent(() => start);
      player.play(at('day'));
      player.setLevel(1);
      await player.ready();
      // from anywhere in a tune or after it, over the map, to somebody else
      await runTo(4 + seed * 3);
      player.setPresent(() => []);
      await runTo(context.currentTime + 5);
      const came = context.currentTime;
      player.setPresent(() => ['puuvaim']);
      while (player.playingNow === null && context.currentTime < came + 100) await runTo(context.currentTime + 0.5);
      waits.push(context.currentTime - came);
    }
    expect(Math.max(...waits)).toBeLessThanOrEqual(13);
  });

  it('ft_1_41.AC7 ft_1_82.AC36 one of the lowest level too plays within a moment for a student who comes from another, whose turns for the piano are not kept for it', async () => {
    const waits: number[] = [];
    for (let seed = 1; seed <= 60; seed++) {
      const { context, player, runTo } = setup(undefined, seed, undefined, { playingOf: () => playingAt(1) }), at1 = { at: 'knoll' }, start = ['fisherman'];
      player.setPresent(() => start, undefined, () => heardHere(at1.at));
      player.play(at('day'));
      player.setLevel(1);
      await player.ready();
      // from anywhere in a tune or after it, over the map, to somebody else
      await runTo(4 + seed * 3);
      await runTo(context.currentTime + 5);
      const came = context.currentTime;
      at1.at = 'docks';
      player.setPresent(() => ['puuvaim'], undefined, () => heardHere(at1.at));
      while (player.playingNow === null && context.currentTime < came + 100) await runTo(context.currentTime + 0.5);
      waits.push(context.currentTime - came);
    }
    expect(Math.max(...waits)).toBeLessThanOrEqual(13);
  });

  it('ft_1_41.AC2 a student who walks from place to place without staying hears a tune go along, not one begun after another', async () => {
    const { context, player, runTo } = setup();
    player.play(at('day'));
    player.setLevel(1);
    await player.ready();
    const begun: string[] = [];
    for (let visit = 0; visit < 40; visit++) {
      player.setPresent(() => (visit % 2 === 0 ? ['fisherman'] : []));
      for (let k = 0; k < 10; k++) {
        await runTo(context.currentTime + 0.5);
        if (player.tune !== null && player.tune !== begun.at(-1)) begun.push(player.tune);
      }
    }
    // over three minutes
    expect(begun.length).toBeLessThanOrEqual(4);
  });

  it('ft_1_41.AC2 where somebody plays only a breath passes between two tunes', async () => {
    const { context, player, runTo } = setup();
    player.setPresent(() => ['fisherman']);
    player.play(at('day'));
    player.setLevel(1);
    await player.ready();
    await runTo(20);
    while (player.tune !== null) await runTo(context.currentTime + 0.5);
    const ended = context.currentTime;
    while (player.tune === null) await runTo(context.currentTime + 0.5);
    const quiet = context.currentTime - ended;
    expect(quiet).toBeGreaterThan(3);
    expect(quiet).toBeLessThan(13);
  });

  it('figures missed while the timer was held back are let go, not played at once', async () => {
    const { context, player, runTo } = setup();
    player.setPresent(() => ['fisherman', 'puuvaim']);
    player.play(at('night'));
    player.setLevel(1);
    await player.ready();
    await runTo(30);
    context.currentTime = 90;
    const before = context.sources.length;
    player.tick();
    const late = context.sources.slice(before).filter((s) => (s.buffer as { id: number } | null)?.id === VOICE_FILE);
    for (const s of late) expect(s.startedAt).toBeGreaterThan(90);
  });

  it('ft_1_82.AC16 nobody plays along with a phrase that came too late to be played', async () => {
    const note = { length: 1, level: 0.4, slur: false };
    const { context, player, runTo } = setup((voice) => ({
      phrase: [], said: voice.character, tune: 'own', line: 0, midi: 72, notes: [{ ...note, at: 0, midi: 72 }], second: () => [{ ...note, at: 1, midi: 66 }],
    }));
    player.setPresent(() => ['fisherman', 'puuvaim']);
    player.play(at('day'));
    player.setLevel(1);
    await player.ready();
    await runTo(20);
    // a hidden tab holds the timer back again and again, so now and then a phrase has begun and what goes along with it has not
    const before = context.sources.length;
    for (let k = 0; k < 200; k++) {
      context.currentTime += 2.6;
      player.tick();
    }
    const sung = context.sources.slice(before).filter((s) => (s.buffer as { id: number } | null)?.id === VOICE_FILE);
    // 72 is recorded for both, 66 for neither; a tune up to 0.2 s late begins at once
    const tunes = sung.filter((s) => s.playbackRate.value === 1), along = sung.filter((s) => s.playbackRate.value !== 1);
    expect(along.length).toBeGreaterThan(5);
    for (const s of along) expect(tunes.some((t) => Math.abs(t.startedAt! + 1 - s.startedAt!) < 0.25), `at ${s.startedAt}`).toBe(true);
  });

  it('ft_1_82.AC8 a character with tunes of its own plays what is made up for it, once its turn comes', async () => {
    const asked: string[] = [];
    const { player, runTo } = setup((voice) => {
      asked.push(voice.character);
      return { phrase: [], said: 'a note', tune: 'own', line: 0, midi: 72, notes: [{ at: 0, length: 1, midi: 72, level: 0.4, slur: false }] };
    });
    player.setPresent(() => ['fisherman']);
    player.play(at('day'));
    player.setLevel(1);
    await player.ready();
    await runTo(40);
    expect(new Set(asked)).toEqual(new Set(['fisherman']));
    expect(player.hummed).toEqual(['fisherman']);
  });

  it('ft_1_82.AC11 a character is told the hour and the wind of each phrase, also when they change while a tune plays', async () => {
    let place = at('dusk', 1)();
    const told: HumRequest['now'][] = [];
    const { player, runTo } = setup((_voice, { now }) => {
      told.push(now);
      return { phrase: [], said: 'a note', tune: 'own', line: 0, midi: 72, notes: [{ at: 0, length: 1, midi: 72, level: 0.4, slur: false }] };
    });
    player.setPresent(() => ['fisherman']);
    player.play(() => place);
    player.setLevel(1);
    await player.ready();
    await runTo(30);
    place = { phase: 'night', wind: 3 };
    await runTo(50);
    expect(told[0]).toEqual({ phase: 'dusk', wind: 1 });
    expect(told.at(-1)).toEqual(place);
  });

  it('ft_1_82.AC13 knows the tune a character was heard playing: not a phrase still to come, one it made up, or one of a while ago', async () => {
    const starts: number[] = [];
    const made = new Set([1]);
    const { context, player, runTo } = setup((_voice, { seconds }) => {
      const i = starts.push(context.currentTime) - 1;
      return { phrase: [], said: `${i}`, tune: `tune-${i}`, quotes: !made.has(i), line: 0, midi: 72, notes: [{ at: 0, length: seconds, midi: 72, level: 0.4, slur: false }] };
    });
    let here = ['fisherman'];
    player.setPresent(() => here);
    player.play(at('day'));
    player.setLevel(1);
    await player.ready();
    const until = async (phrases: number) => { while (starts.length < phrases) await runTo(context.currentTime + 0.5); };
    await until(1);
    // planned two seconds ahead: nothing has sounded yet
    expect(player.tuneOf('fisherman')).toBeNull();
    await runTo(context.currentTime + 2.5);
    expect(player.tuneOf('fisherman')).toBe('tune-0');
    expect(player.tuneOf('puuvaim')).toBeNull();
    await until(2);
    await runTo(context.currentTime + 2.5);
    expect(player.tuneOf('fisherman')).toBeNull();
    await until(3);
    here = [];
    await runTo(context.currentTime + 2.5);
    expect(player.tuneOf('fisherman')).toBe('tune-2');
    await runTo(context.currentTime + 30);
    expect(player.tuneOf('fisherman')).toBeNull();
  });

  it('ft_1_82.AC19 the next character to play answers what the student played, once; where nothing fitted the one after it does, but not after a minute', async () => {
    const student = [60, 62, 64, 65].map((midi, i) => ({ at: i, len: 1, midi }));
    const asked: boolean[] = [];
    let fits = false;
    const { player, runTo } = setup((_voice, request) => {
      asked.push(request.asked === true);
      return { phrase: [], said: 'a note', tune: 'own', line: 0, midi: 72, notes: [{ at: 0, length: 1, midi: 72, level: 0.4, slur: false }], answered: request.asked === true && fits };
    });
    player.setPresent(() => ['fisherman']);
    player.play(at('day'));
    player.setLevel(1);
    await player.ready();
    await runTo(20);
    expect(asked.length).toBeGreaterThan(0);
    expect(asked).not.toContain(true);
    asked.length = 0;
    player.answer(student);
    await runTo(38);
    expect(asked.length).toBeGreaterThan(1);
    expect(asked).not.toContain(false);
    fits = true;
    await runTo(60);
    expect(asked.lastIndexOf(true)).toBeLessThan(asked.length - 1);
    asked.length = 0;
    fits = false;
    player.answer(student);
    await runTo(200);
    expect(asked[0]).toBe(true);
    expect(asked.at(-1)).toBe(false);
  });

  it('ft_1_82.AC19 the answer comes within four seconds of the music coming back, wherever in a chord the student began to play', async () => {
    for (const began of [12, 13, 14, 15, 16, 17, 18]) {
      const answers: number[] = [];
      const { context, player, runTo } = setup((_voice, { asked }) => {
        if (asked) answers.push(context.currentTime);
        return { phrase: [], said: 'a note', tune: 'own', line: 0, midi: 72, notes: [{ at: 0, length: 1, midi: 72, level: 0.4, slur: false }], answered: asked === true };
      });
      player.setPresent(() => ['fisherman']);
      player.play(at('day'));
      player.setLevel(1);
      await player.ready();
      await runTo(began);
      player.setLevel(0);
      await runTo(began + 8);
      player.setLevel(1, 3);
      player.answer([60, 62, 64, 65].map((midi, i) => ({ at: i, len: 1, midi })));
      await runTo(began + 20);
      // it is planned two seconds ahead
      expect(answers[0]! + 2 - (began + 8), `${began}`).toBeLessThanOrEqual(4);
    }
  });

  it.each([['while a tune rings out', 3, false], ['between two tunes', 5, false], ['between two tunes, during a talk', 5, true]] as const)('ft_1_82.AC19 a phrase played %s brings the next tune at once, where somebody can answer', async (_, after, talk) => {
    const student = [60, 62, 64, 65].map((midi, i) => ({ at: i, len: 1, midi }));
    for (const someone of [true, false]) {
      const asked: number[] = [];
      const { context, player, runTo } = setup((_voice, request) => {
        if (request.asked) asked.push(context.currentTime);
        return { phrase: [], said: 'a note', tune: 'own', line: 0, midi: 72, notes: [{ at: 0, length: 1, midi: 72, level: 0.4, slur: false }], answered: request.asked === true };
      });
      let present: string[] | null = someone ? ['fisherman'] : [];
      player.setPresent(() => present);
      player.play(at('day'));
      player.setLevel(1);
      await player.ready();
      const first = player as unknown as { current: { done: boolean; end: number } | null };
      let t = 0;
      while (!(first.current?.done && t >= first.current.end + 0.5)) await runTo(t += 0.5);
      if (talk) present = null;
      await runTo(t += after);
      player.answer(student);
      if (talk) {
        await runTo(t += 3);
        expect(asked).toEqual([]);
        present = someone ? ['fisherman'] : [];
      }
      await runTo(t + 8);
      expect(asked.length > 0, `${someone}`).toBe(someone);
    }
  });

  it('ft_1_82.AC16 one who plays along takes no tune from the one it goes along with', async () => {
    const heard: string[] = [];
    const { context, player, runTo } = setup((voice, { seconds }) => ({
      phrase: [], said: voice.character, tune: voice.character, line: 0, midi: 72, quotes: true, notes: [{ at: 0, length: seconds, midi: 72, level: 0.4, slur: false }],
      second: (other) => { heard.push(other.character); return [{ at: 1, length: 1, midi: 64, level: 0.2, slur: false }]; },
    }));
    player.setPresent(() => ['fisherman', 'puuvaim']);
    player.play(at('day'));
    player.setLevel(1);
    await player.ready();
    // once they have both been fetched the turns go round
    for (const until = context.currentTime + 90; heard.length === 0 && context.currentTime < until;) await runTo(context.currentTime + 0.5);
    await runTo(context.currentTime + 2.5);
    const [along] = heard, leads = along === 'puuvaim' ? 'fisherman' : 'puuvaim';
    expect(player.tuneOf(leads)).toBe(leads);
    expect([null, along]).toContain(player.tuneOf(along!));
  });

  it('ft_1_41.AC8 the voices are silent while somebody talks, also when the student has just played', async () => {
    const { player, runTo } = setup();
    player.setPresent(() => null);
    player.play(at('day'));
    player.setLevel(0);
    await runTo(1);
    expect(player.voicesHushed).toBe(true);
  });

  it.each(['talk', 'note of the student'])('ft_1_41.AC7 after a %s the voices are back with the next phrase, not a whole slow chord later', async (what) => {
    let talking = false;
    const quiet = (on: boolean) => (what === 'talk' ? (talking = on) : player.setLevel(on ? 0 : 1));
    const asked: number[] = [];
    const { context, player, runTo } = setup((_voice, { seconds }) => {
      asked.push(context.currentTime);
      return { phrase: [], said: `${asked.length}`, tune: 'own', line: 0, midi: 72, notes: [{ at: 0, length: seconds, midi: 72, level: 0.4, slur: false }] };
    });
    player.setPresent(() => (talking ? null : ['fisherman']));
    player.play(at('day'));
    player.setLevel(1);
    await player.ready();
    await runTo(25);
    expect(asked.length).toBeGreaterThan(1);
    quiet(true);
    await runTo(34);
    const before = asked.length;
    quiet(false);
    await runTo(34 + 8);
    expect(asked.length).toBeGreaterThan(before);
  });

  it('ft_1_41.AC8 with the music off nobody\'s instrument is fetched', async () => {
    const { player, instruments, runTo } = setup();
    player.setPresent(() => ['fisherman', 'puuvaim']);
    player.play(at('day'));
    player.setLevel(0);
    await runTo(40);
    expect(instruments).toEqual([]);
  });

  it('stops its timer when its screen is left, so nothing ticks on in the background', () => {
    vi.useFakeTimers();
    const context = new FakeContext();
    const player = new MusicPlayer(context as unknown as BaseAudioContext, { tunes: TUNES, sample: () => Promise.resolve(new ArrayBuffer(8)) });
    player.play(at('day'));
    expect(vi.getTimerCount()).toBe(1);
    player.play(null);
    expect(vi.getTimerCount()).toBe(0);
  });

  afterEach(() => vi.useRealTimers());

  describe('musicians of the student\'s band who meet (ft_1_82 rule 17)', () => {
    const note = { length: 0.5, midi: 72, level: 0.4, slur: false, slide: 0 };
    /** One begins alone for four seconds, then both play for three times four. */
    const tune = (id: string): MeetingTune => {
      const [one, other] = (['fisherman', 'accordionist'] as const).map((character) => ({ character, instrument: character === 'fisherman' ? 'harmonica' as const : 'accordion' as const, notes: [0, 1, 2, 3].map((at) => ({ ...note, at })) }));
      return { id, leads: 'fisherman', who: ['fisherman', 'accordionist'], stretches: [{ seconds: 4, plays: [one!] }, ...Array.from({ length: 3 }, () => ({ seconds: 4, plays: [one!, other!] }))] };
    };
    const meet = async (made = tune) => {
      const rig = setup(), asked: (readonly string[])[] = [], here: { now: string[] | null } = { now: ['fisherman', 'accordionist'] };
      const together = (_present: readonly string[], _now: PlaceNow, heard: readonly string[]) => { asked.push([...heard]); return made(`t${heard.length}`); };
      const { context, player, runTo } = rig;
      player.setPresent(() => here.now, together);
      player.play(at('day'));
      player.setLevel(1);
      await player.ready();
      const until = async (done: () => boolean, longest = 300) => { const from = context.currentTime; while (!done() && context.currentTime < from + longest) await runTo(context.currentTime + 0.5); };
      await until(() => player.tune === 't0');
      return { ...rig, here, asked, until };
    };

    it('ft_1_82.AC21 play a tune together, one begins and the other joins in, then a quiet tune has its turn', async () => {
      const { context, player, asked, runTo, until } = await meet(), begun = context.currentTime;
      expect(player.tune).toBe('t0');
      await runTo(begun + 2);
      expect([player.plays('fisherman'), player.plays('accordionist')]).toEqual([true, false]);
      expect(player.tuneOf('fisherman')).toBe('band:t0');
      await runTo(begun + 6.5);
      expect([player.plays('fisherman'), player.plays('accordionist')]).toEqual([true, true]);
      // the beat: every note of both a whole number of seconds from the first
      const starts = context.sources.filter((s) => (s.buffer as { id: number } | null)?.id === VOICE_FILE).map((s) => s.startedAt!).filter((t) => t >= begun);
      for (const t of starts) expect(Math.abs((t - starts[0]!) - Math.round(t - starts[0]!))).toBeLessThan(0.05);
      await until(() => player.tune !== 't0');
      await until(() => player.tune !== null);
      expect(TUNES.map((t) => t.id)).toContain(player.tune);
      await until(() => player.tune?.startsWith('t') === true && player.tune !== 't0' && !TUNES.some((t) => t.id === player.tune), 600);
      expect(player.tune).toBe('t1');
      expect(asked.at(-1)).toEqual(['t0']);
    });

    it('ft_1_82.AC39 found while a quiet tune plays, they begin within seconds, and what they play is made once', async () => {
      const { context, player, runTo } = setup(), here: { now: string[] } = { now: [] };
      let made = 0;
      player.setPresent(() => here.now, (present) => (present.length > 1 ? tune(`t${made++}`) : null));
      player.play(at('day'));
      player.setLevel(1);
      await player.ready();
      while (player.tune === null) await runTo(context.currentTime + 0.5);
      await runTo(context.currentTime + 4);
      expect(TUNES.map((t) => t.id)).toContain(player.tune);
      here.now = ['fisherman', 'accordionist'];
      await runTo(context.currentTime + 6);
      expect([player.tune, made]).toEqual(['t0', 1]);
    });

    it('ft_1_82.AC39 back from a piece they play again before any quiet tune', async () => {
      const { context, player, runTo } = await meet();
      await runTo(context.currentTime + 6);
      player.play(null);
      await runTo(context.currentTime + 60);
      player.play(at('day'));
      await runTo(context.currentTime + 6);
      expect(player.tune).toBe('t1');
    });

    it('ft_1_82.AC23 play several in a row where the tune says so, with no long quiet between, and then a quiet one', async () => {
      const { context, player, until } = await meet((id) => ({ ...tune(id), row: 3 })), begun = [context.currentTime];
      for (const id of ['t1', 't2']) {
        await until(() => player.tune === id);
        begun.push(context.currentTime);
      }
      // each lasts sixteen seconds
      expect(begun[1]! - begun[0]!).toBeLessThan(22);
      expect(begun[2]! - begun[1]!).toBeLessThan(22);
      await until(() => player.tune !== 't2' && player.tune !== null);
      expect(TUNES.map((t) => t.id)).toContain(player.tune);
    });

    it('ft_1_82.AC23 after one that ended early, as somebody walked off, the usual quiet is kept', async () => {
      const { context, player, here, until } = await meet((id) => ({ ...tune(id), row: 3 }));
      here.now = ['fisherman'];
      await until(() => player.tune === null);
      const over = context.currentTime;
      await until(() => player.tune !== null);
      expect(context.currentTime - over).toBeGreaterThan(5);
    });

    it.each([['begin before any quiet tune, their instruments fetched first', true], ['leave it to a quiet tune where an instrument does not come', false]] as const)('ft_1_82.AC21 come upon by the student, they %s', async (_what, comes) => {
      const { context, player, runTo } = setup(undefined, 5, comes ? undefined : () => new Promise(() => {}));
      player.setPresent(() => ['fisherman', 'accordionist'], () => tune('t0'));
      player.play(at('day'));
      player.setLevel(1);
      await player.ready();
      while (player.tune === null && context.currentTime < 60) await runTo(context.currentTime + 0.5);
      expect(player.tune === 't0').toBe(comes);
      expect(context.currentTime).toBeLessThan(comes ? 6 : 14);
    });

    it('ft_1_82.AC21 end where they are once one of them has gone, or the student has played something to answer', async () => {
      const left = await meet();
      left.here.now = ['fisherman'];
      await left.runTo(left.context.currentTime + 5);
      expect(left.player.plays('fisherman')).toBe(false);
      // nor does anybody go on without the one who has the tune
      const lead = await meet();
      lead.here.now = ['accordionist', 'puuvaim', 'traveller'];
      await lead.runTo(lead.context.currentTime + 7);
      expect(lead.player.plays('accordionist')).toBe(false);
      const answered = await meet();
      answered.player.answer([{ midi: 60, beats: 1 }, { midi: 62, beats: 1 }, { midi: 64, beats: 1 }, { midi: 65, beats: 1 }] as unknown as Parameters<MusicPlayer['answer']>[0]);
      await answered.runTo(answered.context.currentTime + 1);
      expect(TUNES.map((t) => t.id)).toContain(answered.player.tune);
    });

    it('ft_1_82.AC21 play on unheard while somebody talks, and stop as the student walks off', async () => {
      const { context, player, here, runTo } = await meet();
      here.now = null;
      await runTo(context.currentTime + 6);
      expect(player.tune).toBe('t0');
      expect(player.plays('fisherman')).toBe(false);
      here.now = ['fisherman', 'accordionist'];
      await runTo(context.currentTime + 2);
      expect(player.plays('accordionist')).toBe(true);
      player.setPresent(() => []);
      expect(player.tune).toBeNull();
      expect(player.plays('accordionist')).toBe(false);
    });
  });

  it('ft_1_41.AC9 leads into the key of a piece opened from a place with music, and is over for good once the student plays', async () => {
    const { context, player, runTo } = setup();
    player.play(at('day'));
    player.setLevel(1);
    await player.ready();
    await runTo(8);
    const started = () => context.sources.length;
    player.play(null);
    const before = started();
    player.leadInto({ tonic: 2, mode: 'major' });
    // two chords of four notes
    expect(started() - before).toBe(8);
    // a piece begun again from its own screen, long after the music: nothing
    player.leadInto({ tonic: 2, mode: 'major' });
    expect(started() - before).toBe(8);
    player.setLevel(0, 0.05);
    expect(context.sources.slice(before).every((s) => s.stoppedAt! <= context.currentTime + 0.11)).toBe(true);
  });

  it('ft_1_41.AC9 with the music off, or a while after it was left, no key is led into', async () => {
    const { context, player, runTo } = setup();
    player.play(at('day'));
    player.setLevel(1);
    await player.ready();
    await runTo(8);
    player.setLevel(0);
    player.play(null);
    const before = context.sources.length;
    player.leadInto({ tonic: 0, mode: 'minor' });
    player.play(at('day'));
    player.setLevel(1);
    player.play(null);
    context.currentTime += 5;
    player.leadInto({ tonic: 0, mode: 'minor' });
    expect(context.sources.length).toBe(before);
  });

  it('ft_1_41.AC9 gives way to whatever else begins to sound, and to the piece begun again', async () => {
    const { player, runTo } = setup();
    for (const [i, begins] of [() => player.giveWay(), () => player.play(null)].entries()) {
      player.play(at('day'));
      player.setLevel(1);
      await player.ready();
      await runTo(8 * (i + 1));
      player.play(null);
      player.leadInto({ tonic: 7, mode: 'major' });
      expect(player.ledInto).toEqual({ tonic: 7, mode: 'major' });
      begins();
      expect(player.ledInto).toBeNull();
    }
  });

  it('ft_1_82.AC32 one alone plays two ballads in a row, goes on as the student walks closer, and fades out behind one who leaves', async () => {
    const note = { at: 0, length: 1, level: 0.5, midi: 60, slur: false, slide: 0 };
    const ballad = (id: string): MeetingTune => ({ id, own: true, leads: 'traveller', who: ['traveller'], row: 2, rest: 7, stretches: Array.from({ length: 10 }, () => ({ seconds: 2, plays: [{ character: 'traveller', instrument: 'nylon' as const, notes: [note] }] })) });
    const { context, player, runTo } = setup();
    const together = (present: readonly string[], _: unknown, heard: readonly string[]) => (present.includes('traveller') ? ballad(`ballad-${heard.length}`) : null);
    const docks = () => heardHere('docks');
    player.setPresent(() => ['traveller'], together, docks);
    player.play(at('night', 3));
    player.setLevel(1);
    await player.ready();
    while (player.playingNow === null) await runTo(context.currentTime + 0.5);
    const began = context.currentTime;
    expect(player.tune).toBe('ballad-0');
    // the next view opens, and finds out a moment later who is there
    let here: string[] = [];
    player.setPresent(() => [], undefined, () => null);
    player.setPresent(() => here, together, () => (here.length > 0 ? docks() : null));
    await runTo(began + 2);
    here = ['traveller'];
    await runTo(began + 12);
    expect(player.tune).toBe('ballad-0');
    expect(player.playingNow).toBe('traveller');
    expect(player.tuneOf('traveller')).toBe('ballad-0');
    // the second, after a longer breath
    while (player.tune !== null) await runTo(context.currentTime + 0.5);
    const ended = context.currentTime;
    while (player.tune === null) await runTo(context.currentTime + 0.5);
    expect(player.tune).toBe('ballad-1');
    expect(context.currentTime - ended).toBeGreaterThan(6);
    player.setPresent(() => []);
    await runTo(context.currentTime + 8);
    expect(player.tune).not.toBe('ballad-1');
    expect(player.playingNow).toBeNull();
  });

  it('ft_1_82.AC37 the music of a place goes on as the student hears it from the next one, softer and duller, and another place\'s begins anew', async () => {
    const { context, player, runTo } = setup();
    const far = { at: 'knoll', level: 0.4, toneHz: 1500 };
    player.setPresent(() => ['fisherman'], undefined, () => heardHere('knoll'));
    player.play(at('day'));
    player.setLevel(1);
    await player.ready();
    await runTo(20);
    const players = player as unknown as { players: { stop: (s: number) => void }; distance: { gain: FakeParam }; air: { frequency: FakeParam } }, stops = vi.spyOn(players.players, 'stop'), tune = player.tune;
    const reached = (param: FakeParam) => param.calls.filter((c) => c.type === 'linear').at(-1)?.args[0];
    expect(reached(players.distance.gain)).toBeUndefined();
    // the scene closes, and the next one tells a moment later who is heard there
    let heard: typeof far | null = null;
    player.setPresent(() => [], undefined, () => null);
    player.setPresent(() => (heard ? ['fisherman'] : []), undefined, () => heard);
    await runTo(22);
    heard = far;
    await runTo(25);
    expect(stops).not.toHaveBeenCalled();
    expect(player.tune).toBe(tune);
    expect(reached(players.distance.gain)).toBe(0.4);
    expect(reached(players.air.frequency)).toBe(1500);
    heard = { ...far, at: 'docks' };
    await runTo(context.currentTime + 1);
    expect(stops).toHaveBeenCalled();
  });

  it('ft_1_82.AC37 where nobody is heard in the next place whoever played falls silent within some seconds', async () => {
    const { context, player, runTo } = setup();
    player.setPresent(() => ['fisherman'], undefined, () => heardHere('knoll'));
    player.play(at('day'));
    player.setLevel(1);
    await player.ready();
    await runTo(20);
    const stop = vi.spyOn((player as unknown as { players: { stop: (s: number) => void } }).players, 'stop');
    player.setPresent(() => [], undefined, () => null);
    await runTo(context.currentTime + 5);
    expect(stop).toHaveBeenCalled();
  });
});
