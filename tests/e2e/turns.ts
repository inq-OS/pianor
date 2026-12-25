// What the games of rounds in time share in their end-to-end tests ("Pass the ember", ft_1_87; "A tune in two halves", ft_1_88).
import { type Page } from '@playwright/test';
import { expect } from './fixtures';
import { clickButton, menuButton, sceneButton, waitForScene } from './helpers';

export interface Turns { phase: 'ready' | 'round' | 'over'; step: string; round: number; bar: number; ticks: number; bpm: number; glow: number; clean: boolean[]; mine: boolean; fact: string | null; done: boolean }
/** The place a game is played in, as the tests read it. */
export interface TurnsPlace {
  turnsState: Turns | null;
  exchange: {
    studentPhrase: { notes: { midi: number; tick: number }[]; tracks: { hand?: string }[] } | null;
    transport: { timeOfTick(tick: number): number | null; tickAt(ms: number): number | null; follow(tick: number, atMs: number): void } | null;
    hold(): void; goOn(): void;
  } | null;
  talkState: { showing: string; node: string } | null;
  talkTo(id: string): Promise<boolean>;
  choose(o: string): boolean;
}
export const KNOLL = 'knoll';
export const turnsState = (page: Page) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as TurnsPlace).turnsState, KNOLL);
export const talkState = (page: Page) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as TurnsPlace).talkState, KNOLL);

/** From an open talk to the game it leads to: each line pressed on, the choice that leads there picked. */
export async function talkToGame(page: Page, outcome: string): Promise<void> {
  const choose = () => page.evaluate(([k, o]) => (window.__game.scene.getScene(k!) as unknown as TurnsPlace).choose(o!), [KNOLL, outcome]);
  // the talk opens a moment after the press: looked at before that, there is none to press on
  await expect.poll(() => talkState(page)).not.toBeNull();
  for (let i = 0; i < 20 && (await talkState(page)) !== null; i++) if (!(await choose())) await page.keyboard.press('Space');
}

/**
 * Every key on its beat, up to `count` keys, a wrong key before the one at `wrongAt`. The time between the keys is not waited
 * for: the round's own clock is put just before the next one, so a game of some minutes is played in seconds.
 */
export const playOnTime = (page: Page, count = 1e9, wrongAt = -1) => page.evaluate(({ k, count, wrongAt }) => new Promise<number>((done) => {
  const clock = window.__game.registry.get('context').audio.clock;
  const press = (m: number, at = performance.now()) => { window.__virtualDevice!.press(m, 80, at); window.__virtualDevice!.release(m, at); };
  let played = 0, last = '', began = -Infinity;
  const step = () => {
    const scene = window.__game.scene.getScene(k) as unknown as TurnsPlace, game = scene.exchange, now = clock.nowMs(), state = scene.turnsState;
    if (!game || !state || state.phase === 'over' || played >= count) return done(played);
    const { studentPhrase: phrase, transport } = game, tick = transport?.tickAt(now) ?? null;
    // offered once more, it wants a second of silence before the key that begins it
    if (state.phase === 'ready') { if (now - began > 1100) { began = now; press(40); } }
    else if (transport && tick !== null && tick >= 0) {
      const next = phrase?.notes[0], id = next ? `${state.round}:${next.tick}` : '';
      if (next && id !== last) {
        if (tick < next.tick - 40) transport.follow(next.tick - 20, now);
        else if (tick >= next.tick) {
          last = id;
          // the key carries the time of its beat, as a real MIDI message does: a look that comes late does not make it late
          const at = clock.toDomTime(transport.timeOfTick(next.tick)!);
          if (played === wrongAt) press(next.midi + 1, at);
          press(next.midi, at);
          played += 1;
        }
      } else if (!next && tick < state.ticks - 700) transport.follow(state.ticks - 600, now);
    }
    setTimeout(step, 4);
  };
  step();
}), { k: KNOLL, count, wrongAt });

/** Nobody plays: the round's clock is put half a bar before its end. */
export const toEndOfRound = (page: Page) => page.evaluate((k) => {
  const scene = window.__game.scene.getScene(k) as unknown as TurnsPlace;
  scene.exchange!.transport!.follow(scene.turnsState!.ticks - 960, window.__game.registry.get('context').audio.clock.nowMs());
}, KNOLL);

/** The student reads C3 to C5 on both staves and plays by turns in both hands. */
export const readsBothStaves = (page: Page) => page.evaluate(() => {
  const { profiles } = window.__game.registry.get('context');
  profiles.active = { ...profiles.active, ladderLevels: { ...profiles.active.ladderLevels, 'reading-c4': 7, 'reading-c3': 5, 'reading-g4': 2, 'reading-c5': 1, hands: 3 } };
});

/** Notes from now on which hands each round asks for; gives what was noted so far. */
export const handsAsked = (page: Page) => page.evaluate((k) => {
  const noted = window as unknown as { __hands?: Record<number, string> };
  if (!noted.__hands) {
    const hands: Record<number, string> = (noted.__hands = {});
    setInterval(() => {
      const { exchange, turnsState: now } = window.__game.scene.getScene(k) as unknown as TurnsPlace, phrase = exchange?.studentPhrase;
      if (phrase && now?.phase === 'round' && now.bar > 0) hands[now.round] ??= phrase.tracks.map((t) => t.hand).join('+');
    }, 5);
  }
  return Object.values(noted.__hands);
}, KNOLL);

/** A round as the log keeps it. */
export interface Kept { kind: string; step: string; of: number; right: number; wrong: number; counted: boolean; left?: boolean; by?: string; xp?: number; asked?: string }
export const rounds = (page: Page) => page.evaluate(() => (window.__game.registry.get('context').profiles.profile.rounds ?? []) as Kept[]);

/** The student's own way: the menu, the room, its door, the map of Keri, the knoll, both characters known and well, and the rounds `done` before; with a `visitor` known and there today, in the place of the others who come and go. */
export async function walkToKnoll(page: Page, done: readonly Kept[] = [], visitor?: string, onTheWay?: (scene: string) => Promise<void>): Promise<void> {
  await page.evaluate(async ({ kept, visitor }) => {
    const { profiles } = window.__game.registry.get('context');
    const world = await profiles.worldOf(profiles.profile.id), today = new Date().toLocaleDateString('sv');
    const met = { firstDay: '1998-11-19', lastDay: '1998-11-19', taught: [], tugs: { won: 0, lost: 0, bestLevel: 0 } };
    await profiles.saveWorld(profiles.profile.id, {
      ...world, flags: ['met-puuvaim', 'known-puuvaim', 'met-fisherman', 'known-fisherman'], met: { puuvaim: met, fisherman: met },
      helped: { puuvaim: { rounds: 0, wellOn: today }, fisherman: { rounds: 0, wellOn: today } },
    });
    if (visitor !== undefined) {
      const { id } = profiles.profile, now = await profiles.worldOf(id);
      await profiles.saveCurriculum(id, { base: 85, pieces: [], calendar: [], cast: { characters: { [visitor]: { chance: 1 }, traveller: { on: false }, fisherman: { on: false } } } });
      await profiles.saveWorld(id, { ...now, flags: [...now.flags, `met-${visitor}`, `known-${visitor}`], met: { ...now.met, [visitor]: met } });
    }
    for (const round of kept) await profiles.logRound(round);
  }, { kept: done, visitor });
  await clickButton(page, 'menu', await menuButton(page, 'Back'));
  await waitForScene(page, 'profile');
  await expect.poll(() => sceneButton(page, 'profile', 'Door')).toBeGreaterThanOrEqual(0);
  await onTheWay?.('profile');
  await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Door'));
  await waitForScene(page, 'keriMap');
  await onTheWay?.('keriMap');
  await clickButton(page, 'keriMap', await sceneButton(page, 'keriMap', 'Grassy knoll'));
  await waitForScene(page, KNOLL);
}
