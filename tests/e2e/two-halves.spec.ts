// Covers ft_1_88.AC5 and AC6: half a tune learned from the oak spirit on the knoll, reached from the menu, and put to the
// fisherman's half; left early, the half learned is still carried. AC7: a half for each hand.
// AC8: the fiddler's half and the traveler's. AC9: the half in the backpack.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { expectNoErrors, openGame } from './helpers';
import { handsAsked, KNOLL, playOnTime, readsBothStaves, rounds, talkState, talkToGame, turnsState as state, walkToKnoll, type TurnsPlace } from './turns';

/** The character's talk, by "Let's play something!", to the tune in two halves; gives the line it says on the way. */
async function askHalves(page: Page, who: string): Promise<string> {
  await expect.poll(() => page.evaluate(([k, id]) => (window.__game.scene.getScene(k!) as unknown as TurnsPlace).talkTo(id!), [KNOLL, who])).toBe(true);
  await expect.poll(async () => {
    if ((await talkState(page))?.node.startsWith('halves-')) return true;
    if (!(await page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as TurnsPlace).chooseTug('halves'), KNOLL))) await page.keyboard.press('Space');
    return false;
  }).toBe(true);
  const { node } = (await talkState(page))!;
  await talkToGame(page, 'halves');
  await expect.poll(() => state(page)).toMatchObject({ phase: 'ready' });
  return node;
}

/** What lies in the backpack, by its tooltips. */
const carried = (page: Page, scene = KNOLL) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { backpackItems(): { tooltip: string }[] }).backpackItems().map((item) => item.tooltip), scene);

/** A tune as the log keeps it. */
const ASKED = '2:2 3:2 4:2 3:2 2:2 1:2 2:4|4:2 5:2 4:2 2:2 1:4 0:4|2:2 3:2 4:2 3:2 2:2 1:2 2:4|4:2 2:2 3:2 1:2 0:2 2:2 0:4';

test.describe('a tune in two halves (ft_1_88)', () => {
  test('ft_1_88.AC5 from the menu to the oak spirit\'s half, played with its rests, and to the fisherman, who has the other: the tune is whole, both are kept and pay', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await walkToKnoll(page);
    expect(await askHalves(page, 'puuvaim')).toBe('halves-first');
    const half = await playOnTime(page, 1e9, 1);
    await expect.poll(async () => (await state(page))?.fact ?? null).toBe('7/8');
    await expect.poll(() => state(page)).toBeNull();
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ kind: 'first-half', step: 'half-bars', of: 8, right: 7, counted: true, by: 'puuvaim', xp: half - 1 });
    // he says who has the other half
    await expect.poll(async () => (await talkState(page))?.node).toBe('go');
    await page.keyboard.press('Space');
    await expect.poll(() => talkState(page)).toBeNull();
    // ft_1_88.AC9: the half lies in the backpack and says who knows the rest
    expect(await carried(page)).toContain('Half a tune. Who knows the rest: Fisherman');
    expect(await askHalves(page, 'fisherman')).toBe('halves-other');
    const whole = await playOnTime(page);
    await expect.poll(async () => (await state(page))?.fact ?? null).toBe('12/12');
    await page.keyboard.press('Escape');
    await expect.poll(() => state(page)).toBeNull();
    await expect.poll(async () => (await rounds(page)).at(-1)?.kind).toBe('two-halves');
    const [first, last] = (await rounds(page)).slice(-2) as [Awaited<ReturnType<typeof rounds>>[number], Awaited<ReturnType<typeof rounds>>[number]];
    expect(last).toMatchObject({ kind: 'two-halves', step: 'half-bars', of: 12, right: 12, wrong: 0, counted: true, by: 'fisherman', xp: whole, asked: first.asked });
    await expect.poll(() => carried(page)).toContain('A tune made whole');
    expect((await carried(page)).filter((name) => name.startsWith('Half a tune'))).toEqual([]);
    // the two parts, then all of it
    expect(whole % 2).toBe(0);
    expectNoErrors(errors);
  });

  test('ft_1_88.AC6 left with Esc the notes played are paid and the half learned before is still carried', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    // ft_1_88.AC9: it is in the backpack in the room and on the map too
    const seen: string[] = [];
    await walkToKnoll(page, [{ kind: 'first-half', step: 'half-bars', of: 8, right: 8, wrong: 0, counted: true, by: 'fisherman', asked: ASKED }], undefined, async (scene) => {
      if ((await carried(page, scene)).includes('Half a tune. Who knows the rest: Oak spirit')) seen.push(scene);
    });
    expect(seen).toEqual(['profile', 'keriMap']);
    expect(await askHalves(page, 'puuvaim')).toBe('halves-other');
    expect(await playOnTime(page, 3)).toBe(3);
    await page.keyboard.press('Escape');
    await expect.poll(() => state(page)).toBeNull();
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ kind: 'two-halves', counted: false, left: true, xp: 3, asked: ASKED });
    expect(await askHalves(page, 'puuvaim')).toBe('halves-other');
    await page.keyboard.press('Escape');
    await expect.poll(() => state(page)).toBeNull();
    // its own giver only plays it once more
    expect(await askHalves(page, 'fisherman')).toBe('halves-mine');
    expectNoErrors(errors);
  });

  test('ft_1_88.AC7 who plays by turns in both hands gets the other half for the left, and at last plays both alone', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await readsBothStaves(page);
    await walkToKnoll(page, [{ kind: 'two-halves', step: 'own-part', of: 12, right: 12, wrong: 0, counted: true, by: 'fisherman', asked: ASKED }]);
    expect(await askHalves(page, 'puuvaim')).toBe('halves-first');
    expect(await state(page)).toMatchObject({ step: 'two-hands' });
    await playOnTime(page);
    await expect.poll(async () => (await talkState(page))?.node).toBe('go');
    await page.keyboard.press('Space');
    await expect.poll(() => talkState(page)).toBeNull();
    expect(await askHalves(page, 'fisherman')).toBe('halves-other');
    await handsAsked(page);
    await playOnTime(page);
    await expect.poll(async () => (await state(page))?.fact ?? null).toBe('12/12');
    expect(await handsAsked(page)).toEqual(['RH', 'LH', 'RH+LH']);
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ kind: 'two-halves', step: 'two-hands', counted: true });
    expectNoErrors(errors);
  });

  test('ft_1_88.AC8 the fiddler gives half a tune too, the traveler has the rest of it, and the oak spirit\'s own half is carried beside it', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await walkToKnoll(page, [], ['fiddler', 'traveller']);
    expect(await askHalves(page, 'fiddler')).toBe('halves-first');
    await playOnTime(page);
    await expect.poll(async () => (await talkState(page))?.node).toBe('go');
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ kind: 'first-half', counted: true, by: 'fiddler' });
    await page.keyboard.press('Space');
    await expect.poll(() => talkState(page)).toBeNull();
    expect(await askHalves(page, 'traveller')).toBe('halves-other');
    expect(await playOnTime(page, 3)).toBe(3);
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ kind: 'two-halves', left: true, by: 'traveller', xp: 3 });
    // the oak spirit's tune is another one
    expect(await askHalves(page, 'puuvaim')).toBe('halves-first');
    await playOnTime(page);
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ kind: 'first-half', counted: true, by: 'puuvaim' });
    await page.keyboard.press('Space');
    await expect.poll(() => talkState(page)).toBeNull();
    expect(await carried(page)).toEqual(expect.arrayContaining(['Half a tune. Who knows the rest: Traveler', 'Half a tune. Who knows the rest: Fisherman']));
    // still carried: its giver only plays it once more
    expect(await askHalves(page, 'fiddler')).toBe('halves-mine');
    expectNoErrors(errors);
  });
});
