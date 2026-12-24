import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { KiurAct, KiurWish } from '../../core/room/kiurLife';
import type { BirdNote } from '../../core/sound/kiurSong';

const DAWN: KiurWish = { phase: 'dawn', window: false, hold: false, hush: false };

/** Kiur anew, with what is heard of him. */
async function kiur() {
  vi.resetModules();
  const { kiurAt } = await import('./kiurHere');
  const songs: number[] = [];
  let stops = 0;
  const sounds = { kiurSings: (notes: readonly BirdNote[]) => { songs.push(notes.length); }, kiurStops: () => { stops++; } };
  return { at: (time: number, wish = DAWN): KiurAct => kiurAt(time, wish, sounds), songs, stops: () => stops };
}

describe('the one Kiur of the room and of the map over it (ft_1_66)', () => {
  beforeEach(() => { vi.spyOn(Date, 'now').mockReturnValue(4242); });

  it('ft_1_66.AC9 starts each song once, however many screens ask what he does', async () => {
    const { at, songs, stops } = await kiur();
    let sang = 0, last = -1;
    for (let time = 0; time < 300_000; time += 50) {
      const act = at(time);
      at(time);
      if ((act.doing === 'sing' || act.doing === 'songflight') && act.seed !== last) sang++;
      last = act.seed;
    }
    expect(sang).toBeGreaterThan(2);
    // calls as he lands are one or two notes; the songs are longer
    expect(songs.filter((notes) => notes > 2)).toHaveLength(sang);
    expect(stops()).toBe(0);
  });

  it('ft_1_66.AC9 seen again in the middle of a song he is heard from there on', async () => {
    const whole = await kiur();
    let time = 0;
    while (whole.at(time).doing !== 'sing') time += 50;
    const notes = whole.songs.at(-1)!;
    const again = await kiur();
    for (let t = 0; t < time - 50; t += 50) again.at(t);
    again.at(time + 1500);
    expect(again.songs.at(-1)).toBeLessThan(notes);
  });

  it('ft_1_66.AC9 breaks the song off as he is spoken to', async () => {
    const { at, stops } = await kiur();
    let time = 0;
    while (at(time).doing !== 'sing') time += 50;
    at(time + 300, { ...DAWN, hold: true });
    expect(stops()).toBe(1);
  });
});
