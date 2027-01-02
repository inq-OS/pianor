// What the tests of an exchange on the knoll share (ft_1_21.AC26): a student with learned pieces, the talk that leads to it, what it shows.
import { type Page } from '@playwright/test';
import { expect } from './fixtures';
import { clickButton, letGameRun, sceneButton, waitForScene } from './helpers';

export interface ExchangeView { showing: boolean; who: 'visitor' | 'student' | null; turn: number; pair: string | null; student: number; visitor: number; token: 'whole' | 'cracked' | 'visitor' | null; fact: string | null; done?: 'won' | 'lost' | 'left'; staffPair: string | null; made: 'level' | 'next' | null; level: number | null; warmUp: 'plain' | 'changed' | 'echo' | null; move: string | null; replaying: boolean; choice: 'right' | 'other' | null }
interface TalkState { showing: 'line' | 'student' | 'choices'; node: string }

export const knoll = 'knoll';
export const exchange = (page: Page) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { exchangeState: ExchangeView | null }).exchangeState, knoll);
export const talk = (page: Page) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { talkState: TalkState | null }).talkState, knoll);
export const endPhrase = (page: Page) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { endPhrase(): void }).endPhrase(), knoll);
export const answerKeys = (page: Page) => page.evaluate((k) => ((window.__game.scene.getScene(k) as unknown as { exchangePhrase: { notes: { midi: number; tick: number }[] } | null }).exchangePhrase?.notes ?? []).map((n) => n.midi), knoll);

/** Four learned pieces with six sure pairs between them (au-clair 1, both-hands 2, twinkle 1, cave-rumble 2). */
export const LEARNED = ['au-clair-de-la-lune', 'both-hands', 'twinkle-twinkle', 'cave-rumble'];

/** A student with learned pieces who knows the visitor (Puuvaim); `levels` puts them on the concept ladders and leaves the concept form on. */
export async function seedStudent(page: Page, shown: boolean, learnedPieces: readonly string[], levels: Record<string, number> | null, visitor = 'puuvaim'): Promise<void> {
  await page.evaluate(async ({ learned, shown, levels, visitor }) => {
    const { profiles } = window.__game.registry.get('context');
    if (levels) profiles.active = { ...profiles.active, ladderLevels: { ...profiles.active.ladderLevels, ...levels } };
    else await profiles.updateLearnSettings({ conceptExchange: false });
    for (const piece of learned) {
      await profiles.saveLearnProgress(piece, { step: 0, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: [], lastDay: '1998-11-18', learnedAt: '1998-11-18T10:00:00.000Z' });
    }
    const world = await profiles.worldOf(profiles.profile.id);
    await profiles.saveWorld(profiles.profile.id, {
      ...world,
      flags: [`met-${visitor}`, `known-${visitor}`, `${visitor}-taught-said`, ...(shown ? ['exchange-shown'] : [])],
      // made well this minute, so his talk is of nothing else first (ft_1_73)
      helped: { [visitor]: { rounds: 0, wellOn: new Date().toLocaleDateString('sv') } },
      met: { [visitor]: { firstDay: '1998-11-19', lastDay: '1998-11-19', taught: [], tugs: { won: 0, lost: 0, bestLevel: 0 } } },
    });
  }, { learned: [...learnedPieces], shown, levels, visitor });
}

/** On the knoll: the visitor's talk (Puuvaim's) to its exchange, once the generator has made its questions. */
export async function askForExchange(page: Page, visitor = 'puuvaim'): Promise<void> {
  await waitForScene(page, knoll);
  await letGameRun(page, 3, 50);
  expect(await page.evaluate(([k, who]) => (window.__game.scene.getScene(k!) as unknown as { talkTo(id: string): Promise<boolean> }).talkTo(who!), [knoll, visitor])).toBe(true);
  await expect.poll(() => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { makingQuestions: boolean }).makingQuestions, knoll), { timeout: 30_000 }).toBe(false);
  for (let i = 0; i < 12 && (await talk(page))?.showing !== 'choices'; i++) await page.keyboard.press('Space');
  expect(await page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { choose(o: string): boolean }).choose('exchange'), knoll)).toBe(true);
  for (let i = 0; i < 6 && (await talk(page)) !== null; i++) await page.keyboard.press('Space');
  await expect.poll(() => exchange(page)).not.toBeNull();
}

export async function openExchange(page: Page, shown = true, learnedPieces: readonly string[] = LEARNED, levels: Record<string, number> | null = null): Promise<void> {
  await seedStudent(page, shown, learnedPieces, levels);
  await page.evaluate((k) => { window.__game.scene.stop('menu'); window.__game.scene.start(k); }, knoll);
  await askForExchange(page);
}

/** What is asked once a character's game is over (ft_1_22.AC24). */
export interface WhatNow { who: string; result: { right: number; of: number } | null; gave: { xp: number; item: string | null }; learned: { sign: string; level: number; from?: number } | null; again: boolean }
export const whatNow = (page: Page, scene = knoll) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { whatNowState: WhatNow | null }).whatNowState, scene);

/** Waits until it is asked, and picks one of its cards with the mouse. */
export async function pickNext(page: Page, card: 'Play again' | 'Something else' | 'Leave', scene = knoll): Promise<void> {
  await expect.poll(() => whatNow(page, scene)).not.toBeNull();
  // a press sooner after it showed is a double tap
  await page.waitForTimeout(1300);
  await clickButton(page, scene, await sceneButton(page, scene, card));
}
