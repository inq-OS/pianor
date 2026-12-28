// Covers ft_Y_25 rules 4 and 5: the microphone's delay read from the metronome's clicks, on synthetic sound.
import { describe, expect, it } from 'vitest';
import { ClickDelay } from './clickDelay';
import { renderTones, type ToneNote } from './testTones';

const RATE = 48_000;
const CHUNK = 1024;
const HZ = [1600, 1000, 1000, 1000];

/** The delay read after each click at `beatMs` apart is heard `lateMs(i)` later at `level`, with `notes` played over them. */
function delays(options: { lateMs: (i: number) => number; level?: number; notes?: ToneNote[]; beatMs?: number; clicks?: number; noise?: number; rate?: number }): (number | null)[] {
  const { lateMs, level = 0.02, notes = [], beatMs = 500, clicks = 6, noise = 0.001, rate = RATE } = options;
  const sound = renderTones(notes, (clicks * beatMs + 1000) / 1000, rate, noise);
  const heard = new ClickDelay(rate);
  const at = Array.from({ length: clicks }, (_, i) => 300 + i * beatMs);
  at.forEach((ms, i) => {
    const start = Math.round(((ms + lateMs(i)) / 1000) * rate);
    for (let n = 0; n < 0.05 * rate; n++) {
      const t = n / rate;
      const loud = Math.min(1, t / 0.002) * Math.exp(-Math.max(0, t - 0.002) / 0.008);
      sound[start + n]! += level * loud * Math.sign(Math.sin(2 * Math.PI * HZ[i % 4]! * t));
    }
  });
  const out: (number | null)[] = [];
  let told = 0;
  for (let i = 0; i < sound.length; i += CHUNK) {
    const ms = (i / rate) * 1000;
    // the metronome tells of a click a little before it sounds
    while (told < clicks && at[told]! - 100 <= ms) heard.click(at[told]!, HZ[told++ % 4]!);
    heard.push(sound.subarray(i, i + CHUNK), ms);
    out.push(heard.delayMs());
  }
  return out;
}

describe('the microphone\'s delay, read from the clicks (ft_Y_25)', () => {
  it.each([12, 60, 135, 280])('reads a delay of %i ms to within 5', (late) => {
    expect(Math.abs(delays({ lateMs: () => late }).at(-1)! - late)).toBeLessThan(5);
  });

  it('is known once three clicks agree, within a count-in of four', () => {
    const read = delays({ lateMs: () => 90, clicks: 4 });
    expect(read[Math.floor((1.2 * RATE) / CHUNK)]).toBeNull();
    expect(read[Math.ceil((1.8 * RATE) / CHUNK)]).not.toBeNull();
  });

  it('keeps it while the student then plays on the click, and reads it at 44.1 kHz', () => {
    // four clicks alone, then a note on each
    const notes = [60, 64, 67, 72, 76, 84].map((midi, i) => ({ midi, at: 2.39 + i * 0.5, level: 0.05 }));
    delays({ lateMs: () => 90, notes, clicks: 10 }).slice(Math.ceil((1.8 * RATE) / CHUNK)).forEach((ms) => expect(Math.abs(ms! - 90)).toBeLessThan(6));
    expect(Math.abs(delays({ lateMs: () => 90, rate: 44_100 }).at(-1)! - 90)).toBeLessThan(5);
  });

  it('tells nothing when no click is heard (headphones), nor when they do not agree', () => {
    expect(delays({ lateMs: () => 90, level: 0 }).at(-1)).toBeNull();
    expect(delays({ lateMs: () => 90, level: 0, notes: [60, 72, 83, 95, 84, 79].map((midi, i) => ({ midi, at: 0.37 + i * 0.47 })) }).at(-1)).toBeNull();
    expect(delays({ lateMs: (i) => 40 + i * 37 }).at(-1)).toBeNull();
  });
});
