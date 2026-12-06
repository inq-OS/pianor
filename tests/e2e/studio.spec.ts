import type { Page } from '@playwright/test';
import { clickButton, expectNoErrors, openGame, profileButton, sceneButton, waitForScene } from './helpers';
import { expect, test } from './fixtures';

/**
 * The lesson studio (ft_1_43): from the menu through the teacher's gate to the Studio button, which opens the studio in a
 * new tab; a shipped lesson copied into the teacher's lessons is kept, undone and redone; a tab opened any other way stays shut.
 */

async function toStudio(page: Page) {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await clickButton(page, 'profiles', await profileButton(page, 'Teacher'));
  await waitForScene(page, 'teacherGate');
  await page.keyboard.type('pianor');
  await page.keyboard.press('Enter');
  await waitForScene(page, 'teacher');
  const popup = page.waitForEvent('popup');
  await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Studio'));
  const studio = await popup;
  await studio.waitForLoadState();
  return { errors, studio };
}

test.describe('the lesson studio (ft_1_43)', () => {
  test('ft_1_43.AC1 ft_1_43.AC4 the teacher opens the studio from the register, copies a shipped lesson, undoes and redoes it, and finds it kept', async ({ page }) => {
    const { errors, studio } = await toStudio(page);
    const mine = studio.locator('[data-part="mine"]');
    await expect(mine).toContainText('No lesson of yours yet');
    // the shipped lesson's steps are shown before it is copied (d286)
    const shipped = studio.locator('[data-shipped="half-step"]');
    await expect(shipped).toContainText('Half steps');
    await expect(shipped.locator('.chip')).toHaveCount(6);

    await shipped.getByRole('button', { name: /Copy to mine/ }).click();
    await expect(mine.locator('[data-lesson="my-half-step"]')).toContainText('from Half steps, version 1');

    await studio.getByRole('button', { name: 'Undo' }).click();
    await expect(mine.locator('[data-lesson]')).toHaveCount(0);
    await studio.keyboard.press('Control+Shift+Z');
    await expect(mine.locator('[data-lesson="my-half-step"]')).toHaveCount(1);

    // kept as it was made: once it says saved, a reload of the tab reads it back
    await expect(studio.locator('[data-saved="yes"]')).toHaveCount(1);
    await studio.reload();
    await expect(studio.locator('[data-lesson="my-half-step"]')).toHaveCount(1);
    // the lock shuts the studio
    await studio.getByRole('button', { name: 'Lock' }).click();
    await expect(studio.locator('body')).toContainText('Open the studio from the teacher\'s register');
    expectNoErrors(errors);
  });

  test('ft_1_43 rule 3: the teacher writes a lesson on the picture of the student\'s screen, with a teacher-only note beside it, and leaving it keeps a new version', async ({ page }) => {
    const { errors, studio } = await toStudio(page);
    await studio.locator('#topic').selectOption('D1');
    await studio.getByRole('button', { name: /New lesson/ }).click();
    const desk = studio.locator('[data-part="desk"]');
    await expect(desk).toBeVisible();
    // the six steps of the default template along the foot
    await expect(studio.locator('[data-step]')).toHaveCount(6);

    // words on the teacher's card, on the picture
    await studio.locator('[data-block-type="say"]').click();
    await studio.locator('[data-part="tools"] textarea').fill('Count the keys.');
    await studio.locator('[data-part="tools"] textarea').press('Tab');
    await expect(studio.locator('svg.stage')).toContainText('Count the keys.');

    // a staff, and a note put on its G line by a click
    await studio.locator('[data-block-type="staff"]').click();
    await expect(studio.locator('svg.stage [data-note]')).toHaveCount(1);
    await expect(studio.locator('svg.stage [data-chosen]')).toHaveCount(1);
    const box = (await studio.locator('svg.stage').boundingBox())!;
    const [, , vw, vh] = (await studio.locator('svg.stage').getAttribute('viewBox'))!.split(' ').map(Number);
    await studio.mouse.click(box.x + box.width * (150 / vw!), box.y + box.height * (76 / vh!));
    await expect(studio.locator('svg.stage [data-note="67"]')).toHaveCount(1);
    // the teacher's card has a band of its own: it never covers the staff
    const card = (await studio.locator('svg.stage .card').boundingBox())!;
    const staffTop = (await studio.locator('svg.stage [data-hit="staff"]').boundingBox())!;
    expect(card.y).toBeGreaterThan(staffTop.y + staffTop.height);

    // the teacher's own note is beside the picture, never on it
    await studio.locator('[data-block-type="note"]').click();
    await studio.locator('[data-part="teacher-notes"] textarea').fill('Watch the wrist.');
    await studio.locator('[data-part="teacher-notes"] textarea').press('Tab');
    await expect(studio.locator('[data-part="teacher-notes"] textarea')).toHaveValue('Watch the wrist.');
    await expect(studio.locator('svg.stage')).not.toContainText('Watch the wrist.');

    // a step added after the first
    await studio.locator('.stepTools select').selectOption('explain');
    await expect(studio.locator('[data-step]')).toHaveCount(7);

    await expect(studio.locator('[data-saved="yes"]')).toHaveCount(1);
    await studio.getByRole('button', { name: /My lessons/ }).click();
    await expect(studio.locator('[data-part="mine"] [data-lesson]')).toContainText('version 2');
    expectNoErrors(errors);
  });

  test('ft_1_43.AC1 a studio tab not opened through the teacher\'s gate stays shut', async ({ page }) => {
    await page.goto('/studio.html?lang=en');
    await expect(page.locator('body')).toContainText('Open the studio from the teacher\'s register');
    await expect(page.locator('[data-part="mine"]')).toHaveCount(0);
  });
});
