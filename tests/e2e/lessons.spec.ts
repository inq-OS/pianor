// Covers ft_1_39.AC1, ft_1_16.AC8, ft_1_39.AC3, ft_1_39.AC4, ft_1_39.AC5, ft_1_39.AC7, ft_1_39.AC8, ft_1_39.AC12, ft_1_39.AC13, core_14.AC2.
// The stand opens the lesson book: every catalog topic by area, the written lessons pressable, the rest ghosted. A lesson
// runs its six steps on the keys: Kiur's show, copy, pitfall, try until a clean run, the tune, the check and its medal.
import lessonBook from '../../content/curricula/lesson-book.json' with { type: 'json' };
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, letteredTexts, misplacedWriting, openFromStand, openGame, profileButton, sceneButton, sceneTexts, totalXp, waitForScene } from './helpers';

type Run = { step(): string; current(): { shown: number[]; answer: number[]; played: number } | null; medal(): string | null };
const run = (page: Page) => page.evaluate(() => {
  const r = (window.__game.scene.getScene('lesson') as unknown as { run: Run }).run;
  return { step: r.step(), current: r.current(), medal: r.medal() };
});
/** The keys the virtual EZ-220 has lit: the light messages it was sent, on channel 0. */
const lampsLit = (page: Page) => page.evaluate(() => {
  const lit = new Set<number>();
  for (const { data } of (window as unknown as { __virtualDevice: { output: { sent: { data: number[] }[] } } }).__virtualDevice.output.sent) {
    if (data[0] === 0x90) lit.add(data[1]!);
    if (data[0] === 0x80) lit.delete(data[1]!);
  }
  return [...lit];
});
const press = (page: Page, midi: number) => page.evaluate((m) => {
  window.__virtualDevice!.press(m, 80);
  window.__virtualDevice!.release(m);
}, midi);
/** Plays the rest of the current item right. */
async function playItem(page: Page): Promise<void> {
  const { current } = await run(page);
  for (const midi of current!.answer.slice(current!.played)) await press(page, midi);
}
const shot = async (page: Page, name: string) => {
  if (process.env.LESSON_SHOTS) await page.screenshot({ path: `${process.env.LESSON_SHOTS}/${name}.png` });
};

/** The lessons the book's road leads through before the half step, in order. */
const ORDER = lessonBook.nodes.filter((n) => n.kind === 'lesson').map((n) => n.id);
const BEFORE_HALF = ORDER.slice(0, ORDER.indexOf('half-step'));
const openBook = async (page: Page, medals: readonly string[] = []) => {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
  await waitForScene(page, 'profile');
  for (const id of medals) await page.evaluate((lesson) => (window.__game.registry.get('context') as { profiles: { keepLessonMedal(id: string, medal: string): Promise<unknown> } }).profiles.keepLessonMedal(lesson, 'gold').then(() => undefined), id);
  await openFromStand(page, 'Lessons');
  await waitForScene(page, 'lessonBook');
  return errors;
};

type Bar = { running: boolean; waits: boolean; run: { question: { step: string; chart: { notes: { midi: number; tick: number; dur: number }[] } }; transport: { timeOfTick(tick: number): number } } };
/** The step, the bar asked, whether it waits for its first key, and whether the game plays it. */
const barOn = (page: Page) => page.evaluate(() => {
  const scene = window.__game.scene.getScene('lesson') as unknown as { bar: Bar | null; run: Run & { barAsked(): string | null } };
  return { step: scene.run.step(), asked: scene.run.barAsked(), waits: scene.bar?.running === true && scene.bar.waits, heard: scene.bar?.run.question.step };
});
/** Taps the bar asked, each key held for `held` of its length. */
const tapBar = async (page: Page, held = 1) => {
  await expect.poll(async () => (await barOn(page)).waits, { timeout: 15_000 }).toBe(true);
  await page.waitForTimeout(300); // the key that brought the bar does not start it
  const { asked } = await barOn(page);
  await page.evaluate(async (share) => {
    const { run: played } = (window.__game.scene.getScene('lesson') as unknown as { bar: Bar }).bar;
    const { audio } = window.__game.registry.get('context') as unknown as { audio: { clock: { nowMs(): number; toDomTime(songMs: number): number } } };
    const at = (ms: number) => new Promise((done) => { setTimeout(done, Math.max(0, ms - audio.clock.nowMs())); });
    const { press: down, release: up } = window.__virtualDevice!;
    const strike = async (midi: number, from: number, to: number) => {
      await at(from);
      down.call(window.__virtualDevice, midi, 80, audio.clock.toDomTime(from));
      await at(to);
      up.call(window.__virtualDevice, midi, audio.clock.toDomTime(to));
    };
    down.call(window.__virtualDevice, 60, 80);
    up.call(window.__virtualDevice, 60);
    await new Promise((done) => { setTimeout(done, 50); });
    for (const note of played.question.chart.notes) {
      const from = played.transport.timeOfTick(note.tick), to = played.transport.timeOfTick(note.tick + note.dur);
      await strike(60, from, from + (to - from) * share - 40);
    }
  }, held);
  await expect.poll(async () => (await barOn(page)).asked, { timeout: 15_000 }).not.toBe(asked);
};

test.describe('theory lessons (ft_1_39)', () => {
  test('ft_1_39.AC1 every line of the Estonian book is written whole and none runs into the line beside it, the suggested lesson marked', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&learn=1', 'et', 'profiles');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    await page.evaluate(() => { (window.__game.scene.getScene('profile') as unknown as { scene: { start(key: string): void } }).scene.start('lessonBook'); });
    await waitForScene(page, 'lessonBook');
    const lines = () => page.evaluate(() => {
      type Text = { sharpText?: boolean; visible: boolean; text?: string; x: number; y: number; width: number; scaleX: number };
      const scene = window.__game.scene.getScene('lessonBook') as unknown as { root: { list: Text[] } };
      return scene.root.list.filter((o) => o.sharpText && o.visible && (o.text?.length ?? 0) > 0).map((o) => ({ text: o.text!, left: o.x, right: o.x + o.width * o.scaleX, y: o.y }));
    });
    expect((await lines()).map((l) => l.text)).toContain('▶');
    for (let area = 0; area < 18; area++) {
      const on = await lines();
      expect(on.filter((l) => /(\.\.\.|…)$/.test(l.text)).map((l) => l.text)).toEqual([]);
      for (const a of on) for (const b of on) if (a !== b && Math.abs(a.y - b.y) < 4 && a.left < b.left) expect(a.right, `"${a.text}" runs into "${b.text}"`).toBeLessThanOrEqual(b.left);
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(60);
    }
    expectNoErrors(errors);
  });

  test('ft_1_39.AC1 the book lists every topic of the open areas; a placeholder says not yet; Right turns the page', async ({ page }) => {
    const errors = await openBook(page, BEFORE_HALF);
    const texts = await sceneTexts(page, 'lessonBook');
    expect(texts).toEqual(expect.arrayContaining(['Half steps', 'Whole steps', '▶']));
    // the book's title in the display lettering (d321), on its left page
    const [heading] = await letteredTexts(page, 'lessonBook');
    expect(heading).toBeDefined();
    expect(await misplacedWriting(page, 'lessonBook')).not.toContain(`"${heading}" off the book's pages`);
    await shot(page, 'book');
    await clickButton(page, 'lessonBook', await sceneButton(page, 'lessonBook', 'Whole steps'));
    await waitForScene(page, 'lesson');
    await page.keyboard.press('Escape');
    await waitForScene(page, 'lessonBook');
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => sceneTexts(page, 'lessonBook')).not.toContain('Half steps');
    // every topic of areas D and E has its lesson; area C has a placeholder
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await expect.poll(() => sceneTexts(page, 'lessonBook')).toContain('Counting aloud');
    await clickButton(page, 'lessonBook', await sceneButton(page, 'lessonBook', 'Counting aloud'));
    await expect.poll(() => sceneTexts(page, 'lessonBook')).toContain('Not written yet');
    expectNoErrors(errors);
  });

  test('ft_1_39.AC3 ft_1_39.AC5 ft_1_39.AC4 ft_1_39.AC7 core_17.AC1 Enter opens the suggested lesson; its six steps run on the keys and end with a medal and XP', async ({ page }) => {
    const errors = await openBook(page, BEFORE_HALF);
    await page.keyboard.press('Enter');
    await waitForScene(page, 'lesson');
    await expect.poll(() => sceneTexts(page, 'lesson')).toContain('Half step');
    await page.waitForTimeout(1500);
    await shot(page, 'show');
    await expect.poll(async () => (await run(page)).step, { timeout: 10_000 }).toBe('copy');
    // a hair under the second level of Theory: the end shows it was reached (ft_1_79.AC7)
    await page.evaluate(() => (window.__game.registry.get('context') as { profiles: { addTrainerXp(skill: string, xp: number): Promise<unknown> } }).profiles.addTrainerXp('theory', 49.95));
    const before = await totalXp(page);
    await shot(page, 'copy');
    await playItem(page);
    await expect.poll(async () => (await run(page)).step).toBe('pitfall');
    await shot(page, 'pitfall');
    // Esc halfway through asks first, and No stays where the lesson was
    await page.keyboard.press('Escape');
    await expect.poll(() => sceneTexts(page, 'lesson')).toContain('Leave the lesson?');
    await shot(page, 'leave');
    await page.keyboard.press('Enter');
    await expect.poll(() => sceneTexts(page, 'lesson')).not.toContain('Leave the lesson?');
    expect((await run(page)).step).toBe('pitfall');
    // the question's focus is gone with it, so Space goes on in the lesson and presses no hidden button (ft_Y_13.AC7)
    expect(await page.evaluate(() => (window.__game.scene.getScene('lesson') as unknown as { focusShown: boolean }).focusShown)).toBe(false);
    // ft_1_39.AC7: the number of a done step plays it again, then the lesson goes on where it was
    await clickButton(page, 'lesson', await sceneButton(page, 'lesson', 'Play step 2 again'));
    await expect.poll(async () => (await run(page)).step).toBe('copy');
    await shot(page, 'copy-again');
    // its own number goes back to the step left, without playing the done one to its end
    await clickButton(page, 'lesson', await sceneButton(page, 'lesson', 'Back to step 3'));
    await expect.poll(async () => (await run(page)).step).toBe('pitfall');
    await clickButton(page, 'lesson', await sceneButton(page, 'lesson', 'Play step 2 again'));
    await expect.poll(async () => (await run(page)).step).toBe('copy');
    await playItem(page);
    await expect.poll(async () => (await run(page)).step).toBe('pitfall');
    await playItem(page);
    await expect.poll(async () => (await run(page)).step).toBe('try');
    const awaited = (await run(page)).current!.answer[0]!;
    // ft_1_39.AC4: Try's light goes out to the keyboard itself, silently on channel 0 (the virtual EZ-220)
    await expect.poll(() => lampsLit(page)).toEqual([awaited]);
    // the neighbour key: the pitfall's reason brings its card back, the step drawn as keys (d312)
    await press(page, awaited + 1);
    await expect.poll(() => page.evaluate(() => {
      type Node = { name?: string; visible: boolean; list?: Node[] };
      const has = (nodes: Node[]): boolean => nodes.some((o) => o.visible && (o.name === 'pitfallKeys' || (o.list !== undefined && has(o.list))));
      const list: unknown = window.__game.scene.getScene('lesson').children.list;
      return has(list as Node[]);
    })).toBe(true);
    await shot(page, 'try-pitfall-card');
    while ((await run(page)).step === 'try') await playItem(page);
    await shot(page, 'play-along');
    await playItem(page);
    await expect.poll(async () => (await run(page)).step).toBe('check');
    await shot(page, 'check');
    while ((await run(page)).step === 'check') await playItem(page);
    await expect.poll(async () => (await run(page)).medal).toBe('gold');
    expect(await sceneTexts(page, 'lesson')).toEqual(expect.arrayContaining(['✓8/8', '2']));
    await page.screenshot({ path: 'test-results/skills-risen-lesson.png' });
    await shot(page, 'done');
    expect(await totalXp(page)).toBeGreaterThan(before);
    // the medal and the steps are kept in the knowledge document (core_14, ft_1_39 slice 2), and the book's suggestion moves on
    const knowledge = () => page.evaluate(async () => {
      const k = await (window.__game.registry.get('context').profiles.knowledge() as Promise<{ medals: Record<string, string>; evidence: { ref: string }[] }>);
      return { medals: k.medals, refs: k.evidence.map((e) => e.ref) };
    });
    await expect.poll(knowledge).toEqual({ medals: Object.fromEntries([...BEFORE_HALF, 'half-step'].map((id) => [id, 'gold'])), refs: ['half-step#copy', 'half-step#copy', 'half-step#pitfall', 'half-step#try', 'half-step#playAlong', 'half-step#check'] });
    // the medal just won is known at once: the Show played again from the end writes its step as ½ (ft_1_39.AC8)
    const marks = async () => (await sceneTexts(page, 'lesson')).filter((text) => ['Whole step', 'Half step', '½'].includes(text)).sort();
    await clickButton(page, 'lesson', await sceneButton(page, 'lesson', 'Play step 1 again'));
    await expect.poll(marks).toEqual(['Whole step', 'Whole step', '½']);
    await expect.poll(() => sceneTexts(page, 'lesson'), { timeout: 15_000 }).toContain('✓8/8');
    // the end offers the book's next lesson
    await clickButton(page, 'lesson', await sceneButton(page, 'lesson', 'Next lesson'));
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('lesson') as unknown as { source: { id: string } }).source.id)).toBe('sharps-and-flats');
    await page.keyboard.press('Escape');
    await waitForScene(page, 'lessonBook');
    await shot(page, 'book-medal');
    // the lesson with a medal wears it before its name
    await expect.poll(() => page.evaluate(() => {
      type Node = { name?: string; list?: Node[] };
      const has = (nodes: Node[]): boolean => nodes.some((o) => o.name === 'medal:gold' || (o.list !== undefined && has(o.list)));
      return has(window.__game.scene.getScene('lessonBook').children.list);
    })).toBe(true);
    // ▶ stands before the suggested lesson: now the sharps and flats, not the half step
    await expect.poll(async () => {
      const texts = await sceneTexts(page, 'lessonBook');
      return texts[texts.indexOf('▶') + 1];
    }).toBe('Sharps, flats and naturals');
    // the lesson again: its half step has a medal, so the Show writes ½ alone and still names the whole step (ft_1_39.AC8)
    await page.evaluate(() => {
      const book = window.__game.scene.getScene('lessonBook') as unknown as { scene: { start(key: string, data: object): void } };
      book.scene.start('lesson', { id: 'half-step' }); // nothing returned: the scene plugin would take seconds to send over
    });
    await expect.poll(marks).toEqual(['Whole step', 'Whole step', '½']);
    await shot(page, 'show-known');
    // begun again from its first step, it still knows it
    await page.evaluate(() => (window.__game.scene.getScene('lesson') as unknown as { again(): void }).again());
    await expect.poll(marks).toEqual(['Whole step', 'Whole step', '½']);
    expectNoErrors(errors);
  });

  test('ft_1_39.AC10 ft_1_39.AC11 a new student starts at the black keys: the note with its letter, its key lit under the staff, the light gone in the check', async ({ page }) => {
    const errors = await openBook(page);
    await page.keyboard.press('Enter');
    await waitForScene(page, 'lesson');
    const drawn = () => page.evaluate(() => {
      const scene = window.__game.scene.getScene('lesson') as unknown as { source: { id: string }; shownKeys: { lit: number[]; groups: number[] } | null };
      return { id: scene.source.id, keys: scene.shownKeys };
    });
    await expect.poll(drawn).toMatchObject({ id: 'black-keys', keys: { groups: [2, 3, 2, 3] } });
    await expect.poll(async () => (await run(page)).step, { timeout: 15_000 }).toBe('copy');
    await expect.poll(async () => (await drawn()).keys?.lit).toEqual([60]);
    // a right key right after a wrong one ends its red at once, or it would stand by the next note (d384)
    const red = await page.evaluate(() => {
      const scene = window.__game.scene.getScene('lesson') as unknown as { run: Run; wrongUntil: number; playNow(): number };
      const { answer, played } = scene.run.current()!;
      return [answer[played]! + 1, answer[played]!].map((midi) => {
        window.__virtualDevice!.press(midi, 80);
        window.__virtualDevice!.release(midi);
        return scene.playNow() < scene.wrongUntil;
      });
    });
    expect(red).toEqual([true, false]);
    await expect.poll(async () => (await run(page)).current).not.toBeNull();
    for (const step of ['copy', 'pitfall']) {
      await expect.poll(async () => (await run(page)).step).toBe(step);
      await playItem(page);
    }
    await expect.poll(async () => (await run(page)).step).toBe('try');
    await expect.poll(async () => (await drawn()).keys?.lit).toEqual([(await run(page)).current!.answer[0]]);
    while ((await run(page)).step === 'try') await playItem(page);
    await playItem(page);
    await expect.poll(async () => (await run(page)).step).toBe('check');
    await expect.poll(async () => (await drawn()).keys).toBeNull();
    while ((await run(page)).step === 'check') await playItem(page);
    await expect.poll(async () => (await run(page)).medal).toBe('gold');
    expectNoErrors(errors);
  });

  test('ft_1_39.AC16 a note found by ear: the question sounds by itself, a key stops it and rings on, and the next one sounds after it', async ({ page }) => {
    const errors = await openBook(page);
    await page.evaluate(() => {
      const { piano } = (window.__game.registry.get('context') as unknown as { audio: { piano: { noteOn(m: number, v: number): void; noteOff(m: number): void } } }).audio;
      const heard: string[] = ((window as unknown as { heard: string[] }).heard = []);
      const on = piano.noteOn.bind(piano), off = piano.noteOff.bind(piano);
      piano.noteOn = (m, v) => { heard.push(`+${m}`); on(m, v); };
      piano.noteOff = (m) => { heard.push(`-${m}`); off(m); };
      (window.__game.scene.getScene('lessonBook') as unknown as { scene: { start(key: string, data: object): void } }).scene.start('lesson', { id: 'finding-a-heard-note' });
    });
    await waitForScene(page, 'lesson');
    const heard = () => page.evaluate(() => (window as unknown as { heard: string[] }).heard);
    const clear = () => page.evaluate(() => { (window as unknown as { heard: string[] }).heard.length = 0; });
    // to the check, where nothing is shown before it is played
    await page.evaluate(() => {
      const scene = window.__game.scene.getScene('lesson') as unknown as { run: { startAt(i: number): void; count(): number }; hush(): void; enterStep(): void; redraw(): void };
      scene.hush();
      scene.run.startAt(scene.run.count() - 1);
      scene.redraw();
      scene.enterStep();
    });
    await clear();
    const { shown, answer } = (await run(page)).current!;
    // the first note is cut short by a wrong key: it does not ring on, and the answer after it is not played
    await expect.poll(heard).toContain(`+${shown[0]}`);
    const wrong = answer[0] === 72 ? 71 : 72;
    await press(page, wrong);
    await expect.poll(heard).toContain(`-${shown[0]}`);
    await page.waitForTimeout(1200);
    expect(await heard()).not.toContain(`+${answer[0]}`);
    // the ear plays both, once each however often it is pressed
    await clear();
    await clickButton(page, 'lesson', await sceneButton(page, 'lesson', 'Listen again'));
    await clickButton(page, 'lesson', await sceneButton(page, 'lesson', 'Listen again'));
    await expect.poll(heard, { timeout: 4000 }).toContain(`-${answer[0]}`);
    expect((await heard()).filter((key) => key === `+${answer[0]}`)).toHaveLength(1);
    // found: it stands on the staff, then the next question sounds by itself
    await clear();
    await press(page, answer[0]!);
    const next = async () => (await run(page)).current!;
    await expect.poll(async () => (await next()).played, { timeout: 4000 }).toBe(0);
    const after = await next();
    await expect.poll(heard, { timeout: 4000 }).toContain(`+${after.answer[0]}`);
    expectNoErrors(errors);
  });

  test('ft_1_39.AC12 a chord is struck in any order, a "?" for each key still to strike', async ({ page }) => {
    const errors = await openBook(page, ORDER.filter((id) => id !== 'triads'));
    await page.keyboard.press('Enter');
    await waitForScene(page, 'lesson');
    const waiting = async () => (await sceneTexts(page, 'lesson')).filter((text) => text === '?').length;
    await press(page, 60); // a key ends the show
    while ((await run(page)).step !== 'try') await playItem(page);
    await expect.poll(waiting).toBe(3);
    const [root, third, fifth] = (await run(page)).current!.answer as [number, number, number];
    await press(page, fifth);
    await expect.poll(waiting).toBe(2);
    await press(page, third);
    await expect.poll(waiting).toBe(1);
    await press(page, root);
    await expect.poll(async () => (await run(page)).current).toMatchObject({ played: 0 });
    while ((await run(page)).step !== 'done') await playItem(page);
    expect((await run(page)).medal).toBe('gold');
    expectNoErrors(errors);
  });

  test('ft_1_39.AC8 ft_1_39.AC12 a cadence is named over the pair being copied, asked by that name with its chords beside it, then by the name alone', async ({ page }) => {
    const errors = await openBook(page);
    await page.evaluate(() => { window.__game.scene.stop('lessonBook'); window.__game.scene.start('lesson', { id: 'cadences' }); });
    await waitForScene(page, 'lesson');
    const names = async () => (await sceneTexts(page, 'lesson')).filter((text) => ['Perfect', 'Imperfect', 'Plagal', 'Interrupted'].includes(text));
    await press(page, 60); // a key ends the show
    for (const name of ['Perfect', 'Imperfect', 'Plagal', 'Interrupted']) {
      await expect.poll(names).toEqual([name]);
      for (let key = 0; key < 6; key++) {
        const { answer, played } = (await run(page)).current!;
        await press(page, answer[played]!);
      }
    }
    while ((await run(page)).step !== 'try') await playItem(page);
    const asked = async () => (await sceneTexts(page, 'lesson')).find((text) => /^[A-G]♭?: [a-z]/.test(text));
    await expect.poll(asked).toMatch(/: (perfect V→I|plagal IV→I|imperfect I→V|interrupted V→vi)$/);
    while ((await run(page)).step !== 'check') await playItem(page);
    await expect.poll(asked).toMatch(/: (perfect|plagal|imperfect|interrupted)$/);
    while ((await run(page)).step !== 'done') await playItem(page);
    expect((await run(page)).medal).toBe('gold');
    expectNoErrors(errors);
  });

  test('ft_1_39.AC12 the seventh of V7 is asked beside its chord by its place in the key, and an interval is turned over by both its keys', async ({ page }) => {
    const errors = await openBook(page);
    const open = async (id: string) => {
      await page.evaluate((lesson) => { window.__game.scene.stop('lessonBook'); window.__game.scene.stop('lesson'); window.__game.scene.start('lesson', { id: lesson }); }, id);
      await waitForScene(page, 'lesson');
      await press(page, 60); // a key ends the show
      while ((await run(page)).step !== 'try') await playItem(page);
    };
    const asked = async (sign: RegExp) => (await sceneTexts(page, 'lesson')).find((text) => sign.test(text));
    await open('seventh-goes');
    await expect.poll(() => asked(/^[47]→/)).toMatch(/^(4→3|7→1)$/);
    while ((await run(page)).step !== 'check') await playItem(page);
    await expect.poll(() => asked(/^[47]→/)).toMatch(/^[47]→\?$/);
    while ((await run(page)).step !== 'done') await playItem(page);
    expect((await run(page)).medal).toBe('gold');
    await open('turn-over');
    await expect.poll(() => asked(/^[2-7]→\?/)).toBeTruthy();
    // the upper key first: the other "?" stays by it
    const marks = () => page.evaluate(() => {
      const find = (o: Phaser.GameObjects.GameObject): Phaser.GameObjects.GameObject[] => [o, ...((o as Phaser.GameObjects.Container).list ?? []).flatMap(find)];
      return window.__game.scene.getScene('lesson').children.list.flatMap(find).filter((o: Phaser.GameObjects.GameObject) => o.name === 'answerMark').length;
    });
    expect(await marks()).toBe(2);
    const { answer } = (await run(page)).current!;
    await press(page, answer[1]!);
    expect(await marks()).toBe(1);
    expect((await run(page)).current!.played).toBe(1);
    await press(page, answer[0]!);
    expect((await run(page)).current!.played).toBe(0);
    expectNoErrors(errors);
  });

  test('ft_1_39.AC12 a scale is asked by its name and a progression without its last chord, both told in full only while Try helps', async ({ page }) => {
    const errors = await openBook(page);
    const open = async (id: string) => {
      await page.evaluate((lesson) => { window.__game.scene.stop('lessonBook'); window.__game.scene.stop('lesson'); window.__game.scene.start('lesson', { id: lesson }); }, id);
      await waitForScene(page, 'lesson');
      while ((await run(page)).step !== 'try') {
        if ((await run(page)).step === 'show') await press(page, 60); // a key ends the show
        else await playItem(page);
      }
    };
    const asked = async (sign: RegExp) => (await sceneTexts(page, 'lesson')).find((text) => sign.test(text));
    await open('modes');
    await expect.poll(() => asked(/ = [A-G]m?: /)).toBeTruthy();
    while ((await run(page)).step !== 'check') await playItem(page);
    await expect.poll(() => asked(/^[A-G] (Dorian|Phrygian|Lydian|Mixolydian|Locrian)▲$/)).toBeTruthy();
    while ((await run(page)).step !== 'done') await playItem(page);
    expect((await run(page)).medal).toBe('gold');
    await open('common-progressions');
    await expect.poll(() => asked(/^[A-G]♭?: (I V vi IV|ii V I|I vi IV V)$/)).toBeTruthy();
    while ((await run(page)).step !== 'check') await playItem(page);
    await expect.poll(() => asked(/^[A-G]♭?: (I V vi|ii V|I vi IV) \?$/)).toBeTruthy();
    expectNoErrors(errors);
  });

  test('ft_1_39.AC12 the twelve-bar blues turns its page with the cursor and asks a bar by its number, and a slash chord is asked on both staves', async ({ page }) => {
    const errors = await openBook(page);
    const open = async (id: string) => {
      await page.evaluate((lesson) => { window.__game.scene.stop('lessonBook'); window.__game.scene.stop('lesson'); window.__game.scene.start('lesson', { id: lesson }); }, id);
      await waitForScene(page, 'lesson');
      await press(page, 60); // a key ends the show
    };
    const texts = () => sceneTexts(page, 'lesson');
    const numerals = async () => (await texts()).filter((text) => /^(I|IV|V)$/.test(text));
    await open('twelve-bar-blues');
    await expect.poll(numerals).toEqual(['I', 'I', 'I', 'I', 'IV', 'IV', 'I', 'I']);
    for (let bar = 0; bar < 8; bar++) for (const midi of (await run(page)).current!.answer.slice(3 * bar, 3 * bar + 3)) await press(page, midi);
    await expect.poll(numerals).toEqual(['V', 'IV', 'I', 'I']);
    while ((await run(page)).step !== 'check') await playItem(page);
    await expect.poll(async () => (await texts()).find((text) => /^[A-G]♭? blues: bar ([1345678]|9|10|11)$/.test(text))).toBeTruthy();
    await open('slash-chords');
    while ((await run(page)).step !== 'check') await playItem(page);
    await expect.poll(async () => (await texts()).find((text) => /^[A-G]m?\/[A-G]♯?$/.test(text))).toBeTruthy();
    expect(await page.evaluate(() => (window.__game.scene.getScene('lesson') as unknown as { staff: { layout: { systems: { staves: unknown[] }[] } } }).staff.layout.systems[0]!.staves.length)).toBe(2);
    expectNoErrors(errors);
  });

  test('ft_1_39.AC8 ft_1_39.AC12 a line, a finger and a chord are asked by name, number and symbol, with the check\'s count apart from them, and chords are read to a medal', async ({ page }) => {
    const errors = await openBook(page);
    const texts = async () => (await sceneTexts(page, 'lesson')).map((text) => text.trim());
    const toCheck = async (id: string, shown?: string) => {
      await page.evaluate((lesson) => { window.__game.scene.stop('lessonBook'); window.__game.scene.stop('lesson'); window.__game.scene.start('lesson', { id: lesson }); }, id);
      await waitForScene(page, 'lesson');
      if (shown) await expect.poll(texts).toContain(shown); // its name in words, for it has no sign
      while ((await run(page)).step !== 'check') {
        if ((await run(page)).step === 'show') await press(page, 60); // a key ends the show
        else await playItem(page);
      }
    };
    for (const [id, shown, sign] of [['lines-and-spaces', 'Line 1', /^(Line [2-5]|Space [1-4])$/], ['hand-positions', 'C position', /^[ACDFG] position: finger [1-5]$/], ['consonance-and-dissonance', 'Consonant', /^(Consonant|Dissonant)\?$/], ['thumb-under', 'Under: 3→1', /^[134]→[134]→[1-5][▲▼]$/], ['sequences', 'Motif', /^→\?$/], ['scale-fingerings', 'Under: 4→1', /^Thumb: [A-G]♭? scale▲$/], ['ninth-chords', undefined, /^[A-G](9|maj9|m9)$/], ['chord-symbols', undefined, /^[ACDEFG](m|dim|\+|sus4|7|maj7|m7)?$/]] as const) {
      await toCheck(id, shown);
      await expect.poll(async () => (await texts()).some((text) => sign.test(text))).toBe(true);
      expect((await texts()).some((text) => /^\(1\/[68]\)$/.test(text))).toBe(true);
    }
    await toCheck('chords-on-the-staff');
    while ((await run(page)).step !== 'done') await playItem(page);
    expect((await run(page)).medal).toBe('gold');
    expectNoErrors(errors);
  });

  test('ft_1_39.AC8 ft_1_39.AC12 a tie and a slur stand by name, and a tied note struck once more is a wrong key', async ({ page }) => {
    const errors = await openBook(page);
    await page.evaluate(() => { window.__game.scene.stop('lessonBook'); window.__game.scene.start('lesson', { id: 'slur-or-tie' }); });
    await waitForScene(page, 'lesson');
    const texts = async () => (await sceneTexts(page, 'lesson')).map((text) => text.trim());
    await expect.poll(texts).toContain('Tie: 1 key');
    expect(await texts()).toContain('Slur: 2 keys');
    await press(page, 60); // a key ends the show
    expect((await run(page)).step).toBe('copy');
    await press(page, 67); // the tied G, whose second head is held
    expect((await run(page)).current!.played).toBe(1);
    await press(page, 67);
    expect((await run(page)).current!.played).toBe(1);
    while ((await run(page)).step !== 'done') await playItem(page);
    expect((await run(page)).medal).not.toBeNull();
    expectNoErrors(errors);
  });

  test('ft_1_39.AC14 a dotted note held on is asked again, its hold and what was wanted over the staff, and let go early it counts', async ({ page }) => {
    const errors = await openBook(page);
    await page.evaluate(() => { window.__game.scene.stop('lessonBook'); window.__game.scene.start('lesson', { id: 'staccato' }); });
    await waitForScene(page, 'lesson');
    await page.evaluate(() => { const lesson = window.__game.scene.getScene('lesson') as unknown as { endShow(): void; run: { startAt(index: number): void }; redraw(): void }; lesson.endShow(); lesson.run.startAt(2); lesson.redraw(); });
    // the pitfall: a long plain note, a dotted one, a long plain one, a dotted one; the pace is the page's own clock
    const play = (dotted: number) => page.evaluate(async (hold) => {
      // each key says when it was meant, so a late timer does not change how long it was held
      const until = (at: number) => new Promise((ok) => setTimeout(ok, at - performance.now()));
      let at = performance.now();
      for (const [midi, slot, held] of [[64, 900, 800], [62, 300, hold], [60, 900, 800], [62, 300, hold]] as const) {
        window.__virtualDevice!.press(midi, 80, at);
        await until(at + held);
        window.__virtualDevice!.release(midi, at + held);
        await until(at += slot);
      }
    }, dotted);
    const touched = () => page.evaluate(() => (window.__game.scene.getScene('lesson') as unknown as { run: { touched(): { heldRight: boolean }[] | null } }).run.touched()?.map((n) => n.heldRight) ?? null);
    await play(290);
    expect((await touched())?.[1]).toBe(false);
    expect((await run(page)).step).toBe('pitfall');
    await play(60);
    await expect.poll(async () => (await run(page)).step).toBe('try');
    expectNoErrors(errors);
  });

  test('ft_1_39.AC15 notes with loudness signs are played in the order of their loudness, the cursor quiet about it in the check', async ({ page }) => {
    const errors = await openBook(page);
    await page.evaluate(() => { window.__game.scene.stop('lessonBook'); window.__game.scene.start('lesson', { id: 'dynamics' }); });
    await waitForScene(page, 'lesson');
    await page.evaluate(() => { const lesson = window.__game.scene.getScene('lesson') as unknown as { endShow(): void; run: { startAt(index: number): void }; redraw(): void }; lesson.endShow(); lesson.run.startAt(5); lesson.redraw(); });
    expect((await sceneTexts(page, 'lesson')).some((text) => /^(Soft to loud|Loud to soft)$/.test(text))).toBe(true);
    const item = await page.evaluate(() => { const now = (window.__game.scene.getScene('lesson') as unknown as { run: { current(): { shown: number[]; answer: number[] } } }).run.current(); return { shown: now.shown, answer: now.answer }; });
    expect([...item.answer].sort()).toEqual([...item.shown].sort());
    expect(item.answer).not.toEqual(item.shown);
    for (const midi of item.answer) await press(page, midi);
    await expect.poll(async () => (await sceneTexts(page, 'lesson')).map((text) => text.trim())).toContain('(2/8)');
    expectNoErrors(errors);
  });

  test('ft_1_39.AC15 a tune of five bars to find a part in stands whole on its paper in the check, where no cursor turns its page', async ({ page }) => {
    const errors = await openBook(page);
    await page.evaluate(() => { window.__game.scene.stop('lessonBook'); window.__game.scene.start('lesson', { id: 'sonata-form' }); });
    await waitForScene(page, 'lesson');
    await page.evaluate(() => { const lesson = window.__game.scene.getScene('lesson') as unknown as { endShow(): void; run: { startAt(index: number): void }; redraw(): void }; lesson.endShow(); lesson.run.startAt(7); lesson.redraw(); });
    expect((await run(page)).step).toBe('check');
    for (let i = 0; i < 6; i++) {
      expect(await page.evaluate(() => (window.__game.scene.getScene('lesson') as unknown as { staff: { layout: { pageCount: number } } }).staff.layout.pageCount)).toBe(1);
      await playItem(page);
      if (i < 5) await expect.poll(async () => (await sceneTexts(page, 'lesson')).map((text) => text.trim())).toContain(`(${i + 2}/6)`);
    }
    expectNoErrors(errors);
  });

  test('ft_1_39.AC13 a pick-up is counted in from a downbeat and tapped to the end of its short last measure', async ({ page }) => {
    const errors = await openBook(page);
    await page.evaluate(() => { window.__game.scene.stop('lessonBook'); window.__game.scene.start('lesson', { id: 'pick-up-bars' }); });
    await waitForScene(page, 'lesson');
    await clickButton(page, 'lesson', await sceneButton(page, 'lesson', 'Next'));
    expect((await sceneTexts(page, 'lesson')).filter((text) => /^[1-4]$/.test(text)).join('')).toContain('312312');
    await tapBar(page);
    expect(await barOn(page)).toMatchObject({ step: 'copy' });
    await tapBar(page);
    expect((await run(page)).step).toBe('pitfall');
    expectNoErrors(errors);
  });

  test('ft_1_39.AC13 a lesson on rhythm: the game plays a bar, a bar cut short is asked again, the check is tapped to its medal, and its end leads into the rhythm trainer', async ({ page }) => {
    test.slow();
    const errors = await openBook(page, ORDER.slice(0, ORDER.indexOf('note-values')));
    await page.keyboard.press('Enter');
    await waitForScene(page, 'lesson');
    await expect.poll(async () => (await barOn(page)).heard).toBe('hear');
    // a lesson left at the end of a longer show does not hold up the next one
    await page.evaluate(() => {
      const scene = window.__game.scene.getScene('lesson') as unknown as { showBar: number };
      scene.showBar = 9;
      window.__game.scene.start('lesson', { id: 'note-values' });
    });
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('lesson') as unknown as { showBar: number }).showBar)).toBe(0);
    await expect.poll(async () => (await barOn(page)).heard).toBe('hear');
    await press(page, 60); // a key in the show is a tap along
    expect(await barOn(page)).toMatchObject({ step: 'show' });
    await clickButton(page, 'lesson', await sceneButton(page, 'lesson', 'Next'));
    await tapBar(page);
    expect(await barOn(page)).toMatchObject({ step: 'copy' });
    const second = (await barOn(page)).asked!;
    await tapBar(page, 0.3); // two half notes let go at once are none
    expect((await barOn(page)).asked!.split(':').slice(0, -1)).toEqual(second.split(':').slice(0, -1));
    await page.evaluate(() => { (window.__game.scene.getScene('lesson') as unknown as { run: { startAt(index: number): void }; redraw(): void }).run.startAt(5); });
    await page.evaluate(() => { (window.__game.scene.getScene('lesson') as unknown as { redraw(): void }).redraw(); });
    for (let i = 0; i < 5; i++) await tapBar(page);
    expect(await run(page)).toMatchObject({ step: 'done', medal: 'gold' });
    // how the last bar went stands a while before the end
    await expect.poll(async () => (await barOn(page)).heard).toBeUndefined();
    await clickButton(page, 'lesson', await sceneButton(page, 'lesson', 'Rhythm: hear it, tap it, play it'));
    await waitForScene(page, 'rhythm');
    expectNoErrors(errors);
  });

  test('ft_1_16.AC8 a bar of a lesson that ran under the help begins again from its count: the student\'s waits for a key, the game\'s is played anew', async ({ page }) => {
    const errors = await openBook(page);
    await page.evaluate(() => { window.__game.scene.stop('lessonBook'); window.__game.scene.start('lesson', { id: 'note-values' }); });
    await waitForScene(page, 'lesson');
    await expect.poll(async () => (await barOn(page)).heard).toBe('hear');
    /** The bar on the staff: whether it is another run than the one marked before, whether it waits, and whether it still counts in. */
    const now = () => page.evaluate(() => {
      const scene = window.__game.scene.getScene('lesson') as unknown as { showBar: number; bar: { seen?: boolean; waits: boolean; view: object | null; run: { tickAt(ms: number): number | null } } };
      const { audio } = window.__game.registry.get('context') as unknown as { audio: { clock: { nowMs(): number } } };
      return { again: scene.bar.seen !== true, drawn: scene.bar.view !== null, waits: scene.bar.waits, counts: (scene.bar.run.tickAt(audio.clock.nowMs()) ?? -1) < 0, showBar: scene.showBar };
    });
    const mark = () => page.evaluate(() => { (window.__game.scene.getScene('lesson') as unknown as { bar: { seen?: boolean } }).bar.seen = true; });
    const helped = async () => {
      await mark();
      await page.keyboard.press('F1');
      await waitForScene(page, 'help');
      // the bar stays in sight under the help
      expect(await now()).toMatchObject({ again: false, drawn: true });
      await page.keyboard.press('Escape');
      await waitForScene(page, 'lesson');
      await expect.poll(async () => (await now()).again).toBe(true);
    };
    const { showBar } = await now();
    await helped();
    expect(await now()).toEqual({ again: true, drawn: true, waits: false, counts: true, showBar });
    await clickButton(page, 'lesson', await sceneButton(page, 'lesson', 'Next'));
    await expect.poll(async () => (await barOn(page)).waits).toBe(true);
    const { asked } = await barOn(page);
    await page.waitForTimeout(300);
    await press(page, 60);
    await expect.poll(async () => (await now()).waits).toBe(false);
    await helped();
    expect(await now()).toMatchObject({ again: true, drawn: true, waits: true });
    expect((await barOn(page)).asked).toBe(asked);
    expectNoErrors(errors);
  });

  test('ft_1_39.AC19 a rhythm to play back is heard with no note written, and stands written once it was tapped', async ({ page }) => {
    const errors = await openBook(page);
    await page.evaluate(() => { (window.__game.scene.getScene('lessonBook') as unknown as { scene: { start(key: string, data: object): void } }).scene.start('lesson', { id: 'playing-back-a-rhythm' }); });
    await waitForScene(page, 'lesson');
    await page.evaluate(() => {
      const scene = window.__game.scene.getScene('lesson') as unknown as { run: { startAt(i: number): void; count(): number }; hush(): void; enterStep(): void; redraw(): void };
      scene.hush();
      scene.run.startAt(scene.run.count() - 1);
      scene.redraw();
      scene.enterStep();
    });
    const hidden = () => page.evaluate(() => (window.__game.scene.getScene('lesson') as unknown as { bar: { view: { staff: { hidden: Set<number> } } } }).bar.view.staff.hidden.size);
    expect((await barOn(page)).heard).toBe('hear');
    expect(await hidden()).toBeGreaterThan(0);
    await tapBar(page);
    // judged: the notes are written over the taps
    expect(await hidden()).toBe(0);
    expect((await run(page)).current).not.toBeNull();
    expectNoErrors(errors);
  });

  test('ft_1_39.AC13 a bar of several measures is tapped to its end, and a struck-out metronome says where its click is silent', async ({ page }) => {
    const errors = await openBook(page);
    await page.evaluate(() => { window.__game.scene.stop('lessonBook'); window.__game.scene.start('lesson', { id: 'pulse' }); });
    await waitForScene(page, 'lesson');
    await clickButton(page, 'lesson', await sceneButton(page, 'lesson', 'Next'));
    await page.evaluate(() => {
      const scene = window.__game.scene.getScene('lesson') as unknown as { run: { startAt(index: number): void }; redraw(): void };
      scene.run.startAt(2);
      scene.redraw();
    });
    const now = () => page.evaluate(() => {
      const { bar } = window.__game.scene.getScene('lesson') as unknown as { bar: { run: { silentAt(tick: number): boolean; question: { chart: { bars: { startTick: number }[] } } }; view: { clicks: { name: string }[] } } };
      return { silent: bar.run.question.chart.bars.map((b) => bar.run.silentAt(b.startTick)), signs: bar.view.clicks.filter((c) => c.name.startsWith('click:')).length };
    });
    expect(await now()).toEqual({ silent: [false, false, true], signs: 3 });
    await tapBar(page);
    expect((await run(page)).step).toBe('try');
    expectNoErrors(errors);
  });

  test('a teacher\'s lesson goes on past its bars to a step read and to notes played, and a medal won is kept when the student leaves at once', async ({ page }) => {
    const errors = await openBook(page);
    await page.evaluate(() => {
      const own = {
        schemaVersion: 2, id: 'own-rhythm', version: 1, topic: 'C2', needs: [], encompasses: [],
        steps: [
          { kind: 'copy', blocks: [{ type: 'staff', notes: [71], marks: [], rhythm: '1' }, { type: 'task' }] },
          { kind: 'explain', blocks: [{ type: 'say', text: 'Now the notes' }] },
          { kind: 'explain', id: 'heard', blocks: [{ type: 'staff', notes: [71], marks: [], rhythm: '1' }] },
          { kind: 'copy', id: 'notes', blocks: [{ type: 'staff', notes: [60, 62], marks: [] }, { type: 'task' }] },
          { kind: 'check', blocks: [{ type: 'task', items: { kind: 'rhythm', bars: ['1', '2 2'] }, count: 1 }] },
        ],
      };
      window.__game.scene.stop('lessonBook');
      window.__game.scene.start('lesson', { id: own.id, own });
    });
    await waitForScene(page, 'lesson');
    const at = () => page.evaluate(() => (window.__game.scene.getScene('lesson') as unknown as { run: { at(): number } }).run.at());
    await tapBar(page);
    // how the bar went stands a while, and a late tap does not pass the words that come next; then a key ends them
    await press(page, 60);
    expect(await at()).toBe(1);
    await page.waitForTimeout(1_500);
    await press(page, 60);
    expect(await at()).toBe(2);
    // the game's bar plays to its end, and the step waits to be read
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('lesson') as unknown as { showing: unknown }).showing), { timeout: 12_000 }).toBeNull();
    expect(await at()).toBe(2);
    await press(page, 60);
    expect(await at()).toBe(3);
    await press(page, 60);
    await press(page, 62);
    expect(await at()).toBe(4);
    await tapBar(page);
    await page.keyboard.press('Escape');
    await waitForScene(page, 'road');
    const medals = () => page.evaluate(() => (window.__game.registry.get('context') as unknown as { profiles: { knowledge(): Promise<{ medals: unknown }> } }).profiles.knowledge().then(({ medals: kept }) => JSON.stringify(kept)));
    await expect.poll(medals).toContain('own-rhythm');
    expectNoErrors(errors);
  });

  test('core_17 rule 11: a teacher\'s own question is answered on the keys, a wrong answer goes back to what was told, and the third time its answer is lit', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await page.evaluate(() => {
      const source = { schemaVersion: 2, id: 'my-minor', version: 1, topic: 'G4', needs: [], steps: [
        { id: 'told', kind: 'explain', blocks: [{ type: 'say', text: 'C minor has E flat' }, { type: 'staff', notes: [60, 63, 67], chords: [3], marks: [] }] },
        { id: 'minor', kind: 'copy', blocks: [{ type: 'say', text: 'Play C minor' }, { type: 'task', ask: { notes: [60, 63, 67], chords: [3], anyOctave: true } }], way: { wrong: 'told' } },
        { id: 'end', kind: 'explain', blocks: [{ type: 'say', text: 'Well heard' }] },
      ] };
      (window.__game.scene.getScene('profiles') as unknown as { scene: { start(k: string, data: unknown): void } }).scene.start('lesson', { id: 'my-minor', preview: { source, step: 1 } });
    });
    await waitForScene(page, 'lesson');
    const step = () => page.evaluate(() => (window.__game.scene.getScene('lesson') as unknown as { run: { at(): number } }).run.at());
    const lit = () => lampsLit(page).then((keys) => keys.sort((a, b) => a - b));
    await expect.poll(() => sceneTexts(page, 'lesson')).toContain('Play C minor');
    // nothing gives the answer away: no light, and no ear to hear it
    expect(await lit()).toEqual([]);
    expect(await sceneButton(page, 'lesson', 'Listen again')).toBe(-1);
    for (let i = 0; i < 2; i++) {
      await press(page, 64);
      await expect.poll(step).toBe(0);
      await expect.poll(async () => (await sceneButton(page, 'lesson', 'Next')) >= 0, { timeout: 15_000 }).toBe(true);
      await clickButton(page, 'lesson', await sceneButton(page, 'lesson', 'Next'));
      await expect.poll(step).toBe(1);
    }
    await expect.poll(lit).toEqual([60, 63, 67]);
    // an octave lower is right too
    for (const midi of [48, 51, 55]) await press(page, midi);
    await expect.poll(step).toBe(2);
    expectNoErrors(errors);
  });
});
