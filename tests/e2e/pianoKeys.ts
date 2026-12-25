// The game from the virtual EZ-220's own keys (ft_1_90): the call, a key as a finger plays it, and a thing chosen by its note.
import { expect, type Page } from '@playwright/test';

export const LOW = 36;
const NEXT = 38, HIGH = 96;

interface Nav { open: boolean; page: number; pages: number; hint: boolean; on: Record<number, string> }
export const nav = (page: Page, scene: string) => page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { pianoNavigator: { now: Nav } }).pianoNavigator.now, scene);

export async function key(page: Page, midi: number): Promise<void> {
  await page.waitForTimeout(300);
  await page.evaluate((m) => window.__virtualDevice!.press(m, 70), midi);
  await page.waitForTimeout(60);
  await page.evaluate((m) => window.__virtualDevice!.release(m), midi);
}

export async function call(page: Page, scene: string): Promise<void> {
  await page.waitForTimeout(800);
  await page.evaluate(([low, next]) => { const d = window.__virtualDevice!; d.press(low!, 70); d.press(next!, 70); d.release(next!); d.release(low!); }, [LOW, NEXT]);
  await expect.poll(async () => (await nav(page, scene)).open).toBe(true);
}

/** Chooses the thing of this name, turning the pages with the highest key until it is there; the notes of a page just closed may take a frame to come back. */
export async function choose(page: Page, scene: string, name: RegExp): Promise<void> {
  const seen: string[] = [];
  await expect.poll(async () => { const now = await nav(page, scene); return now.open && Object.keys(now.on).length; }).toBeTruthy();
  for (let turn = 0; turn < 8; turn++) {
    const now = await nav(page, scene);
    seen.push(...Object.values(now.on));
    const hit = Object.entries(now.on).find(([, label]) => name.test(label));
    if (hit) return key(page, Number(hit[0]));
    if (now.pages < 2) break;
    await key(page, HIGH);
    await expect.poll(async () => { const next = await nav(page, scene); return next.open && next.page !== now.page; }).toBe(true);
  }
  throw new Error(`nothing called ${name} on the notes of ${scene}: ${seen.join(', ')}`);
}

export const shot = async (page: Page, name: string): Promise<void> => {
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png` });
};
