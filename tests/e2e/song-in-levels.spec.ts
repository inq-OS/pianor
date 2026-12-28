// Covers ft_1_36.AC19 and ft_1_32 rule 2: a character teaches a song piece by piece, then whole: the Tartu student has taught
// both parts of Gaudeamus, so the whole song is next, and learned, it is asked by question and answer to its last bar.
import { type Page } from '@playwright/test';
import { answerKeys, endPhrase, exchange, knoll, seedStudent } from './exchanges';
import { expect, test } from './fixtures';
import { activeScenes, expectNoErrors, letGameRun, openGame, playWithVirtualPiano, waitForScene } from './helpers';

interface TalkState { showing: string; node: string; line: string; choices: string[] }
const SONG = 'song:gaudeamus', TUNES = ['scholar-1', 'scholar-2', 'scholar-3', 'scholar-4'];
const talk = (page: Page) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { talkState: TalkState | null }).talkState, knoll);
const SHOTS = process.env.SHOT_DIR;
if (SHOTS) test.use({ deviceScaleFactor: 2 });
const shot = async (page: Page, name: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };

/** On the knoll, talking to the Tartu student, who is known; `learned` are the pieces learned. */
async function toStudent(page: Page, learned: readonly string[]): Promise<void> {
  await seedStudent(page, true, learned, null, 'scholar');
  await page.evaluate((k) => { window.__game.scene.stop('menu'); window.__game.scene.start(k); }, knoll);
  await waitForScene(page, knoll);
  await letGameRun(page, 3, 50);
  expect(await page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { talkTo(id: string): Promise<boolean> }).talkTo('scholar'), knoll)).toBe(true);
}

/** Goes through the talk by the choices named, pressing on through the lines, until the line `last` is said. */
async function talkOn(page: Page, choices: readonly string[], last: string): Promise<void> {
  await expect(async () => {
    const now = await talk(page);
    if (now?.line === last) return;
    const pick = now?.showing === 'choices' ? now.choices.findIndex((c) => choices.includes(c)) : -1;
    await page.keyboard.press(pick < 0 ? 'Space' : String(pick + 1));
    throw new Error(`not said yet: ${JSON.stringify(now)}`);
  }).toPass({ intervals: [150], timeout: 20_000 });
}

/** What his menu offers, past what he brings up first (the band). */
const menuOf = async (page: Page) => {
  const now = await talk(page), other = now?.choices.indexOf('talk.scholar.askOther') ?? -1;
  if (now?.showing === 'choices' && other < 0) return now.choices;
  await page.keyboard.press(now?.showing === 'choices' ? String(other + 1) : 'Space');
  return null;
};

test('ft_1_36.AC19 with its parts learned, the Tartu student teaches the whole song next', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&actors=1&learn=1');
  await toStudent(page, TUNES);
  await talkOn(page, ['talk.scholar.askOther', 'talk.scholar.askTeach'], 'piece.song-gaudeamus.about');
  await shot(page, 'song-story');
  await expect(async () => {
    if ((await talk(page)) !== null) await page.keyboard.press('Space');
    expect(await activeScenes(page)).toContain('practice');
  }).toPass();
  await waitForScene(page, 'practice');
  expect(await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { fullChart: { id: string; bars: unknown[] } }).fullChart)).toMatchObject({ id: SONG, bars: { length: 16 } });
  await shot(page, 'song-learn');
  expectNoErrors(errors);
});

test('ft_1_36.AC19 learned, the whole song is asked by question and answer, and answers lost at the start do not end it before its last bar', async ({ page }) => {
  test.slow();
  const errors = await openGame(page, '?device=virtual&actors=1&learn=1');
  await toStudent(page, [...TUNES, SONG]);
  await expect.poll(() => menuOf(page)).toEqual(['talk.scholar.askTeach', 'talk.scholar.askWhole', 'talk.scholar.askPlay']);
  await shot(page, 'song-menu');
  await talkOn(page, ['talk.scholar.askWhole'], 'talk.scholar.whole');
  await shot(page, 'song-whole');
  await expect.poll(async () => { if ((await talk(page)) !== null) await page.keyboard.press('Space'); return (await exchange(page))?.who ?? null; }).toBe('visitor');
  // the first four answers with two wrong keys each, the rest clean
  const pairs: string[] = [];
  for (let turn = 0; turn < 7; turn++) {
    await expect.poll(async () => {
      const now = await exchange(page);
      if (now?.who === 'visitor' && now.turn === turn) await endPhrase(page);
      return now?.who === 'student' ? now.turn : -1;
    }, { timeout: 20_000 }).toBe(turn);
    pairs.push((await exchange(page))!.pair!);
    if (turn === 5) await shot(page, 'song-tally');
    await playWithVirtualPiano(page, [...(turn < 4 ? [61, 61] : []), ...(await answerKeys(page))]);
    await expect.poll(async () => { const now = (await exchange(page))!; return now.student + now.visitor; }).toBe(turn + 1);
  }
  await expect.poll(async () => (await exchange(page))?.done).toBe('lost');
  await shot(page, 'song-end');
  expect(pairs).toEqual(['0-1+2-3', '4-5+6-7', '8-9+10-11', '12-13+14-15', '2-3+4-5', '6-7+8-9', '10-11+12-13'].map((bars) => `${SONG}@${bars}`));
  expect(await exchange(page)).toMatchObject({ student: 3, visitor: 4 });
  expectNoErrors(errors);
});

test('ft_1_36.AC19 with a part of the song switched off for playing, the student still asks the whole of it', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&actors=1&learn=1');
  await page.evaluate(() => window.__game.registry.get('context').profiles.setSongPartsOff('gaudeamus', ['close']));
  await toStudent(page, [...TUNES, SONG]);
  await expect.poll(() => menuOf(page)).toEqual(['talk.scholar.askTeach', 'talk.scholar.askWhole', 'talk.scholar.askPlay']);
  // the pairs asked in the other exchange count the song's bars the same way: over every part
  const bars = await page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { studentPairs(): { pairs: { pair: { piece: string }; chart: { bars: unknown[] } }[] } }).studentPairs().pairs.filter((p) => p.pair.piece === 'song:gaudeamus').map((p) => p.chart.bars.length), knoll);
  expect(new Set(bars)).toEqual(new Set([16]));
  await talkOn(page, ['talk.scholar.askWhole'], 'talk.scholar.whole');
  await expect.poll(async () => { if ((await talk(page)) !== null) await page.keyboard.press('Space'); return (await exchange(page))?.who ?? null; }).toBe('visitor');
  // all sixteen bars: seven answers, the last on the closing part
  expect(await page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { songAsked(def: { id: string }): { questions: { pair: string }[] } }).songAsked({ id: 'scholar' }).questions.map((q) => q.pair), knoll)).toHaveLength(7);
  expectNoErrors(errors);
});
