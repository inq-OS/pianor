import { afterEach, describe, expect, it, vi } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { FakeTimers } from '../../../tests/helpers/fakeAudio';
import { Transport } from '../../core/transport';
import { playTogether, scoreOf, touchOf, type PartTaken } from './musiciansUnder';
import { RoundsHeard } from './RoundsHeard';

/** Two bars of 4/4 at 60: a beat is a second, a bar four. */
const chart = { ...chartFromAbc('C D E F | G4 |]'), tempoMap: [{ tick: 0, bpm: 60 }] };
const second = { ...chartFromAbc('E4 | B,4 |]'), tempoMap: [{ tick: 0, bpm: 60 }] };
const PARTS: PartTaken[] = [{ part: 'second', instrument: 'harmonica', chart: second }];

function rig() {
  const timers = new FakeTimers(), blown: [midi: number, at: number][] = [], pressed: [midi: number, at: number][] = [];
  vi.stubGlobal('setInterval', (tick: () => void, ms: number) => timers.setInterval(tick, ms));
  vi.stubGlobal('clearInterval', (handle: unknown) => timers.clearInterval(handle));
  const stopped = { musicians: 0, piano: 0 };
  const audio = {
    clock: { nowMs: () => timers.now },
    musicians: { load: () => Promise.resolve(), play: (_: string, notes: readonly { midi: number; at: number }[], at: number) => { for (const n of notes) blown.push([n.midi, Math.round(at + n.at * 1000)]); }, stop: () => { stopped.musicians++; } },
    piano: { noteOn: (midi: number, _velocity: number, at?: number) => { pressed.push([midi, Math.round(at!)]); }, noteOff: () => undefined, allNotesOff: () => { stopped.piano++; } },
  };
  return { audio: audio as unknown as Parameters<typeof playTogether>[2], blown, pressed, stopped, timers };
}

afterEach(() => vi.unstubAllGlobals());

describe('the musicians under the student (ft_1_83, slice 2)', () => {
  it('ft_1_83.AC2 come in on the first beat after the count, on their own part, and the piano is the student\'s', () => {
    const { audio, blown, pressed, timers } = rig(), transport = new Transport(chart, { countInBars: 1, tempoPercent: 100 });
    playTogether({ parts: PARTS, percent: 100, loops: false }, transport, audio, null);
    transport.start(1000);
    timers.advance(15_000);
    expect(blown.map(([, at]) => at)).toEqual([5000, 9000]);
    expect(pressed).toEqual([]);
  });

  it('ft_1_82.AC15 play by their own nature, with the dials the admin turned', () => {
    const turned: { characters?: Record<string, { nature: { firm: number } }> } = {};
    const scene = { registry: { get: () => ({ castDefaults: { latest: () => ({ cast: turned }) } }) } } as unknown as Phaser.Scene;
    const day = { phase: 'day', wind: 1 } as const, own = touchOf(scene, 'fisherman', day)!;
    expect(touchOf(scene, 'accordionist', day)).not.toEqual(own);
    expect(touchOf(scene, 'nobody', day)).toBeUndefined();
    turned.characters = { fisherman: { nature: { firm: 1 } } };
    const firm = touchOf(scene, 'fisherman', day)!;
    expect(firm).toEqual({ ...own, firm: 1 });
    const loudness = (touch: typeof own) => {
      const { audio, timers } = rig(), levels: number[] = [], transport = new Transport(chart, { countInBars: 0, tempoPercent: 100 });
      (audio as unknown as { musicians: { play: unknown } }).musicians.play = (_: string, notes: readonly { level: number }[]) => { for (const n of notes) levels.push(n.level); };
      playTogether({ parts: [{ ...PARTS[0]!, touch }], percent: 100, loops: false }, transport, audio, null);
      transport.start(0);
      timers.advance(9000);
      return levels[0]!;
    };
    expect(loudness(firm)).toBeGreaterThan(loudness(own));
  });

  it('ft_1_83.AC2 play only the bars practiced, from their first beat', () => {
    // as the practice screen plays a section: the bar by itself
    const { audio, blown, timers } = rig(), section = { first: 1, last: 1 }, bar = { ...chartFromAbc('G4 |]'), tempoMap: [{ tick: 0, bpm: 60 }] };
    const transport = new Transport(bar, { countInBars: 0, tempoPercent: 100 });
    playTogether({ parts: PARTS, section, percent: 100, loops: false }, transport, audio, null);
    transport.start(0);
    timers.advance(6000);
    expect(blown).toHaveLength(1);
    expect(blown[0]![1]).toBeLessThan(100);
    // on the key it has in the whole part, not on the octave the bar alone would ask for
    expect(blown[0]![0]).toBe(71);
  });

  it('ft_1_83.AC6 a round leads into the next without a gap: nobody is silenced, no note comes twice, and who rested comes in on the first beat', () => {
    const { audio, blown, pressed, stopped, timers } = rig(), heard = new RoundsHeard({ own: chart, percent: 100, rounds: [[], PARTS, []] }, audio);
    heard.begin(1000);
    timers.advance(7900);
    expect(heard.step(timers.now)).toBe('plays');
    // the screen's frame comes a little after the round's end, the first notes of the next long handed over
    timers.advance(1140);
    expect(heard.step(timers.now)).toBe('next');
    timers.advance(8000);
    expect(heard.step(timers.now)).toBe('next');
    timers.advance(7000);
    expect(heard.step(timers.now)).toBe('plays');
    timers.advance(1000);
    expect(heard.step(timers.now)).toBe('over');
    expect(heard.round).toBe(2);
    expect(stopped).toEqual({ musicians: 0, piano: 0 });
    expect(blown.map(([, at]) => at)).toEqual([9000, 13_000]);
    expect(pressed.map(([, at]) => at)).toEqual([0, 1, 2].flatMap((round) => [1000, 2000, 3000, 4000, 5000].map((at) => at + round * 8000)));
  });

  it('ft_1_83.AC8 what a musician joins in one breath waits for the student all the same, and goes at the pace of the round it is in', () => {
    const { audio, blown, timers } = rig(), slurred = { ...chartFromAbc('E3/4D/4 E3/4D/4 E3/4D/4 E3/4D/4 | E4 |]'), tempoMap: [{ tick: 0, bpm: 60 }] };
    const parts: PartTaken[] = [{ part: 'second', instrument: 'harmonica', chart: slurred }], lead = { played: 0 as number | null, awaited: 360 as number | null };
    const at = () => blown.map(([, ms]) => ms), under = (transport: Transport, before: ReturnType<typeof playTogether> | null) => playTogether({ parts, percent: 100, loops: false, lead: { at: () => lead, ticks: [0, 360] } }, transport, audio, before);
    const transport = new Transport(chart, { countInBars: 0, tempoPercent: 100 });
    const player = under(transport, null);
    transport.start(0);
    timers.advance(3000);
    // the short note is joined to the one before it, and yet it is the student's to begin
    expect(at()).toEqual([50]);
    transport.follow(360, 3000, 2);
    Object.assign(lead, { played: 360, awaited: null });
    player.beat();
    timers.advance(100);
    expect(at().slice(0, 2)).toEqual([50, 3000]);
    // the next lap, at another pace, by the same players
    timers.advance(8000);
    blown.length = 0;
    const slow = new Transport(chart, { countInBars: 0, tempoPercent: 100 });
    slow.start(20_000);
    slow.follow(480, 21_000, 0.5);
    Object.assign(lead, { played: null, awaited: null });
    under(slow, player);
    timers.advance(20_000);
    const beat = at().indexOf(21_000);
    expect(at()[beat + 1]! - at()[beat]!).toBe(1500);
  });

  it('ft_1_83.AC8 no breath runs on over a note of the student that falls between two of its own', () => {
    const joined = { ...chartFromAbc('E3/2D/2 E2 | E4 |]'), tempoMap: [{ tick: 0, bpm: 60 }] }, parts: PartTaken[] = [{ part: 'second', instrument: 'harmonica', chart: joined }];
    const starts = (ticks: number[]) => scoreOf({ parts, percent: 100, lead: { at: () => ({ played: null, awaited: null }), ticks } }).map((n) => n.tick);
    // the eighth at 720 is joined to the note at 0, and the student plays at 480
    expect(starts([0])).not.toContain(720);
    expect(starts([0, 480, 960])).toContain(720);
  });

  it('ft_1_83.AC2 a tune only listened to has the student\'s part on the piano, and both fall silent when it is stopped', () => {
    const { audio, blown, pressed, stopped, timers } = rig(), transport = new Transport(chart, { countInBars: 0, tempoPercent: 100 });
    const player = playTogether({ parts: PARTS, own: chart, percent: 100, loops: false }, transport, audio, null);
    transport.start(0);
    timers.advance(2500);
    expect(pressed.map(([midi]) => midi)).toEqual([60, 62, 64]);
    expect(blown).toHaveLength(1);
    player.stop();
    timers.advance(10_000);
    expect(pressed).toHaveLength(3);
    expect(stopped).toEqual({ musicians: 1, piano: 1 });
  });
});
