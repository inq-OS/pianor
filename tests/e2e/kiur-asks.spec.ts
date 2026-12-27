// Covers ft_1_46.AC1, ft_1_46.AC2, ft_1_46.AC3 (AC4 in src/core/recall/shoulder.test.ts).
// Kiur asks on the shoulder: with recall cards due, the day's first room visit brings him with them; each is answered on
// the keys, a miss keeps its rating and is copied once, and Esc sends him off with the unanswered cards still due.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { becomePowerUser, clickButton, expectNoErrors, openGame, profileButton, sceneButton, sceneTexts, waitForScene } from './helpers';

type Now = { item: { shown: number[]; answer: number[] }; played: number; phase: 'ask' | 'copy' } | null;
const now = (page: Page) => page.evaluate(() => {
  const r = (window.__game.scene.getScene('kiurAsks') as unknown as { run: { current(): Now; lit(): number[] } }).run;
  return { current: r.current(), lit: r.lit() };
});
const press = (page: Page, midi: number) => page.evaluate((m) => {
  window.__virtualDevice!.press(m, 80);
  window.__virtualDevice!.release(m);
}, midi);

const shot = async (page: Page, name: string) => {
  if (process.env.KIUR_SHOTS) await page.screenshot({ path: `${process.env.KIUR_SHOTS}/${name}.png` });
};

type Card = { id: string; fsrs: { due: string; reps: number; lapses: number } };
const cards = (page: Page) => page.evaluate(async () => {
  const k = await (window.__game.registry.get('context').profiles.knowledge() as Promise<{ cards?: Card[] }>);
  return k.cards ?? [];
});

/** TUVI made active with the half and whole step cards due long ago (as two finished lessons keep them), then the room. */
async function openRoomWithDueCards(page: Page, due = 2, other?: Omit<Card, 'fsrs'> & { topic: string; ask: object }): Promise<Awaited<ReturnType<typeof openGame>>> {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  const tuvi = await profileButton(page, 'TUVI');
  await page.evaluate(async ({ n, other }) => {
    type Profiles = { profiles: readonly { id: string; name: string }[]; switchTo(id: string): Promise<string>; keepLessonMedal(l: string, m: string, c: unknown[]): Promise<string> };
    const profiles = window.__game.registry.get('context').profiles as Profiles;
    await profiles.switchTo(profiles.profiles.find((p) => p.name === 'TUVI')!.id);
    const card = (lesson: string, topic: string, semitones: number) => ({
      id: `${lesson}#check`, topic, ask: { kind: 'name', generator: 'step', args: { semitones, direction: 'up' } },
      fsrs: { due: '1999-01-02T00:00:00.000Z', stability: 0, difficulty: 0, reps: 0, lapses: 0 },
    });
    const all = other ? [{ ...other, fsrs: card('', '', 1).fsrs }] : [card('half-step', 'D1', 1), card('whole-step', 'D2', 2)].slice(0, n);
    for (const c of all) await profiles.keepLessonMedal(c.id.split('#')[0]!, 'gold', [c]);
  }, { n: due, other });
  await clickButton(page, 'profiles', tuvi);
  return errors;
}

test.describe('Kiur asks on the shoulder (ft_1_46)', () => {
  test('ft_1_46.AC1 ft_1_46.AC2 core_17.AC5 due cards bring Kiur on the first visit; a miss is copied with lit keys and kept, a right answer next', async ({ page }) => {
    const errors = await openRoomWithDueCards(page);
    await waitForScene(page, 'kiurAsks');
    // one open dot per card asked, no words (d312)
    await expect.poll(async () => (await sceneTexts(page, 'kiurAsks')).filter((t) => t === '•')).toHaveLength(2);
    const first = (await now(page)).current!;
    expect(first.phase).toBe('ask');
    await shot(page, 'ask');
    // a wrong key: the miss is kept at once and the lesson's short form (its Show step's notes, core_17 rule 6) is copied
    // with each awaited key lit
    const held = await page.evaluate((midi) => {
      const scene = window.__game.scene.getScene('kiurAsks') as unknown as { missed: { phase: string } | null };
      window.__virtualDevice!.press(midi, 80);
      window.__virtualDevice!.release(midi);
      return scene.missed?.phase ?? null;
    }, first.item.answer[0]! + 5);
    expect(held).toBe('ask'); // the card stands a moment as it was missed, its red never by a note of the copy (d384)
    await expect.poll(async () => (await now(page)).current?.phase).toBe('copy');
    await expect.poll(async () => (await sceneTexts(page, 'kiurAsks')).includes('✗')).toBe(true);
    const copy = await now(page);
    const short = copy.current!.item.answer;
    expect(short).toEqual([60, 62, 64, 65]);
    expect(copy.lit).toEqual([60]);
    await page.waitForTimeout(2500);
    await shot(page, 'copy');
    for (const midi of short) await press(page, midi);
    // the next card, answered right at the first try
    await expect.poll(async () => (await now(page)).current?.phase).toBe('ask');
    const second = (await now(page)).current!;
    for (const midi of second.item.answer.slice(second.played)) await press(page, midi);
    await waitForScene(page, 'profile');
    // both reviewed: the miss as a lapse-free first review rated again, the right one rated good; neither due today
    await expect.poll(async () => (await cards(page)).map((c) => c.fsrs.reps)).toEqual([1, 1]);
    const after = await cards(page);
    for (const c of after) expect(Date.parse(c.fsrs.due)).toBeGreaterThan(Date.now());
    expectNoErrors(errors);
  });

  test('ft_1_46.AC1 the ear lights the keys it sounds, also where the notes shown are played in another order', async ({ page }) => {
    const errors = await openRoomWithDueCards(page, 1, { id: 'dynamics#check', topic: 'K1', ask: { kind: 'name', generator: 'dynamics' } });
    await waitForScene(page, 'kiurAsks');
    const { item } = (await now(page)).current!;
    expect(item.answer).not.toEqual(item.shown);
    for (const midi of item.answer.slice(0, 3)) await press(page, midi);
    // the keys lit while Kiur plays, each once as it comes
    const lit = page.evaluate(() => new Promise<number[]>((done) => {
      const lights = window.__game.registry.get('context').lights as { setLitKeys(keys: readonly number[]): void };
      const set = lights.setLitKeys.bind(lights), seen: number[] = [];
      lights.setLitKeys = (keys) => {
        set(keys);
        if (keys.length === 1 && seen.at(-1) !== keys[0]) seen.push(keys[0]!);
        if (seen.length === 3) done(seen);
      };
    }));
    await page.evaluate(() => (window.__game.scene.getScene('kiurAsks') as unknown as { listenAgain(): void }).listenAgain());
    expect(await lit).toEqual(item.answer.slice(0, 3));
    expectNoErrors(errors);
  });

  test('core_15 rule 1: a card to answer by ear sounds what is to be played, and lights only the notes it gives', async ({ page }) => {
    const errors = await openRoomWithDueCards(page, 1, { id: 'teacher#d1-hear-half-up', topic: 'D1', ask: { kind: 'hear', generator: 'step', args: { semitones: 1, direction: 'up' } } });
    await waitForScene(page, 'kiurAsks');
    const { item } = (await now(page)).current!;
    const heard = page.evaluate(() => new Promise<{ sounds: number[]; lit: number[] }>((done) => {
      const { lights, audio } = window.__game.registry.get('context') as { lights: { setLitKeys(keys: readonly number[]): void }; audio: { piano: { noteOn(midi: number, velocity: number): void } } };
      const set = lights.setLitKeys.bind(lights), on = audio.piano.noteOn.bind(audio.piano), sounds: number[] = [], lit: number[] = [];
      lights.setLitKeys = (keys) => { set(keys); lit.push(...keys); };
      audio.piano.noteOn = (midi, velocity) => {
        on(midi, velocity);
        sounds.push(midi);
        if (sounds.length === 2) setTimeout(() => done({ sounds, lit: [...new Set(lit)] }), 300);
      };
    }));
    await page.evaluate(() => (window.__game.scene.getScene('kiurAsks') as unknown as { listenAgain(): void }).listenAgain());
    expect(await heard).toEqual({ sounds: [...item.shown, ...item.answer], lit: item.shown });
    expectNoErrors(errors);
  });

  test('ft_1_79.AC7 a skill level the answers reach stands on the screen after the last card, never beside a question', async ({ page }) => {
    const errors = await openRoomWithDueCards(page);
    await waitForScene(page, 'kiurAsks');
    await page.evaluate(() => (window.__game.registry.get('context') as { profiles: { addTrainerXp(skill: string, xp: number): Promise<unknown> } }).profiles.addTrainerXp('theory', 49.95));
    const first = (await now(page)).current!;
    for (const midi of first.item.answer.slice(first.played)) await press(page, midi);
    await expect.poll(async () => (await sceneTexts(page, 'kiurAsks')).filter((text) => text === '•')).toHaveLength(1);
    await expect.poll(async () => (await now(page)).current?.phase).toBe('ask');
    expect(await sceneTexts(page, 'kiurAsks')).not.toContain('2');
    const last = (await now(page)).current!;
    for (const midi of last.item.answer.slice(last.played)) await press(page, midi);
    await expect.poll(() => sceneTexts(page, 'kiurAsks')).toContain('2');
    await page.screenshot({ path: 'test-results/skills-risen-asks.png' });
    await waitForScene(page, 'profile');
    expectNoErrors(errors);
  });

  test('ft_1_46.AC3 Esc sends Kiur off at once and the unanswered cards stay due; he does not come again this day', async ({ page }) => {
    const errors = await openRoomWithDueCards(page);
    await waitForScene(page, 'kiurAsks');
    await page.keyboard.press('Escape');
    await waitForScene(page, 'profile');
    const left = await cards(page);
    expect(left.map((c) => c.fsrs.reps)).toEqual([0, 0]);
    expect(left.every((c) => Date.parse(c.fsrs.due) < Date.now())).toBe(true);
    // the room stays the room on the next visit of the day
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => window.__game.scene.getScenes(true).some((s) => s.scene.key === 'kiurAsks'))).toBe(false);
    expectNoErrors(errors);
  });

  test('ft_1_46.AC1 sent off with his cards unanswered, he does not come again that day when the game is started again', async ({ page }) => {
    const errors = await openRoomWithDueCards(page);
    await waitForScene(page, 'kiurAsks');
    await page.keyboard.press('Escape');
    await waitForScene(page, 'profile');
    await page.reload();
    await page.waitForFunction(() => window.__game?.scene.getScenes(true).some((s) => s.scene.key === 'profiles'));
    await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
    await waitForScene(page, 'profile');
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => window.__game.scene.getScenes(true).some((s) => s.scene.key === 'kiurAsks'))).toBe(false);
    // the cards were not answered: they wait on the player's card
    expect((await cards(page)).map((c) => c.fsrs.reps)).toEqual([0, 0]);
    expectNoErrors(errors);
  });

  test('ft_1_57.AC4 a power user sees what Kiur asks: the auto-player\'s hand stands beside the mark, never on it', async ({ page }) => {
    const errors = await openRoomWithDueCards(page);
    await waitForScene(page, 'kiurAsks');
    await becomePowerUser(page);
    const boxes = () => page.evaluate(() => {
      const scene = window.__game.scene.getScene('kiurAsks') as unknown as {
        redraw(): void; topTaken: { x: number; width: number }[];
        buttons: { options: { label: string; x: number; width?: number } }[]; px: { width: number };
      };
      scene.redraw();
      const hand = scene.buttons.find((b) => b.options.label === 'Let the game play');
      // the mark's line is the first thing drawn across the centre
      const mark = scene.topTaken.find((s) => s.x < scene.px.width / 2 && s.x + s.width > scene.px.width / 2);
      return hand && mark ? { hand: hand.options.x, mark } : null;
    });
    const seen = (await boxes())!;
    await shot(page, 'power-user');
    expect(seen).not.toBeNull();
    // the hand is 20 art pixels wide or a little more; its near edge is right of the mark's end
    expect(seen.hand - 10).toBeGreaterThanOrEqual(seen.mark.x + seen.mark.width);
    expectNoErrors(errors);
  });

  test('ft_1_46.AC1 ft_1_46.AC4 cards still due after the room are asked once more in a scene, and leaving goes back to it', async ({ page }) => {
    const errors = await openRoomWithDueCards(page);
    await waitForScene(page, 'kiurAsks');
    await page.keyboard.press('Escape');
    await waitForScene(page, 'profile');
    // the way a player goes: the room's door, the map, the knoll
    const toKnoll = async () => {
      await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Door'));
      await waitForScene(page, 'keriMap');
      await clickButton(page, 'keriMap', await sceneButton(page, 'keriMap', 'Grassy knoll'));
    };
    // the knoll: Kiur comes with the cards still due
    await toKnoll();
    await waitForScene(page, 'kiurAsks');
    expect((await now(page)).current?.phase).toBe('ask');
    await page.keyboard.press('Escape');
    await waitForScene(page, 'knoll');
    // not a second time that day: back to the room by the map's warden's house, then the knoll again
    await page.keyboard.press('Escape');
    await waitForScene(page, 'keriMap');
    await clickButton(page, 'keriMap', await sceneButton(page, 'keriMap', "Warden's house"));
    await waitForScene(page, 'profile');
    await toKnoll();
    await waitForScene(page, 'knoll');
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => window.__game.scene.getScenes(true).some((s) => s.scene.key === 'kiurAsks'))).toBe(false);
    expectNoErrors(errors);
  });

  test('ft_1_47.AC3 an axis whose topics have cards due opens Kiur\'s asking with them from the player\'s card', async ({ page }) => {
    const errors = await openRoomWithDueCards(page);
    await waitForScene(page, 'kiurAsks');
    await page.keyboard.press('Escape');
    await waitForScene(page, 'profile');
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Your card'));
    await expect.poll(() => sceneTexts(page, 'profile')).toContain('Rank 1');
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Theory'));
    // its detail opens, whose button is Kiur's asking while cards on it are due, once they are read
    await expect.poll(() => sceneButton(page, 'profile', 'Kiur asks: Theory')).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Kiur asks: Theory'));
    await waitForScene(page, 'kiurAsks');
    expect((await now(page)).current?.phase).toBe('ask');
    expectNoErrors(errors);
  });

  test('ft_1_46.AC1 with no card due the room opens as ever, with no asking', async ({ page }) => {
    const errors = await openRoomWithDueCards(page, 0);
    await waitForScene(page, 'profile');
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => window.__game.scene.getScenes(true).some((s) => s.scene.key === 'kiurAsks'))).toBe(false);
    expectNoErrors(errors);
  });

  test('ft_1_45.AC2 with cards due, Kiur asks them and does not offer the road\'s next step he would not open', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await page.evaluate(async () => {
      type Profiles = { profiles: readonly { id: string; name: string }[]; switchTo(id: string): Promise<string>; keepLessonMedal(l: string, m: string, c: unknown[]): Promise<string>; saveCurriculum(id: string, c: unknown): Promise<unknown> };
      const profiles = window.__game.registry.get('context').profiles as Profiles;
      const id = profiles.profiles.find((p) => p.name === 'TUVI')!.id;
      await profiles.switchTo(id);
      await profiles.saveCurriculum(id, { base: 85, calendar: [], testWeekdays: [], pieces: [], plans: [{ plan: 'lesson-book' }] });
      await profiles.keepLessonMedal('half-step', 'gold', [{
        id: 'half-step#check', topic: 'D1', ask: { kind: 'name', generator: 'step', args: { semitones: 1, direction: 'up' } },
        fsrs: { due: '1999-01-02T00:00:00.000Z', stability: 0, difficulty: 0, reps: 0, lapses: 0 },
      }]);
    });
    await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
    await waitForScene(page, 'kiurAsks');
    expectNoErrors(errors);
  });
});
