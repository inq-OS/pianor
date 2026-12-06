// Excerpt of tests/e2e/room.spec.ts as it stood: the terrace and harbour tests (they use that file's helpers `toRoom`, `clickButton`, `sceneButton`, `waitForScene`).
  test('ft_1_19.AC2 ft_1_19.AC5 the terrace is shut while closed; opened, its clouds, lantern and pennant move, and Back returns to the map', async ({ page }) => {
    const errors = await toRoom(page);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Door'));
    await waitForScene(page, 'keriMap');
    // the terrace is shut: its name says so, and it opens nothing
    expect(await sceneButton(page, 'keriMap', 'The terrace')).toBe(-1);
    expect(await sceneButton(page, 'keriMap', 'The terrace: not open yet')).toBeGreaterThanOrEqual(0);
    await page.evaluate(() => { const g = window.__game; g.scene.stop('keriMap'); g.scene.start('terrace'); });
    await waitForScene(page, 'terrace');
    // the drifting clouds, what stands before them, the lantern and the pennant on the wind move
    const moving = await page.evaluate(() => (window.__game.scene.getScene('terrace') as unknown as { animators: unknown[] }).animators.length);
    expect(moving).toBeGreaterThan(3);
    await page.keyboard.press('Escape');
    await waitForScene(page, 'keriMap');
    expectNoErrors(errors);
  });

  test('ft_1_19.AC10 the harbour: a press on the water pans down to the reef under the quay, Back rises again, and Back once more returns to the map', async ({ page }) => {
    const errors = await toRoom(page);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Door'));
    await waitForScene(page, 'keriMap');
    await page.evaluate(() => { const g = window.__game; g.scene.stop('keriMap'); g.scene.start('port'); });
    await waitForScene(page, 'port');
    const labelled = (text: string) => page.waitForFunction((t) => (window.__game.scene.getScene('port').buttons as { options: { label: string } }[]).some((b) => b.options.label === t), text);
    // the boats rock, the clouds drift, the sea and the lamp move
    const moving = await page.evaluate(() => (window.__game.scene.getScene('port') as unknown as { animators: unknown[] }).animators.length);
    expect(moving).toBeGreaterThan(4);
    await clickButton(page, 'port', await sceneButton(page, 'port', 'Dive in'));
    await labelled('Back up');
    expect(await sceneButton(page, 'port', 'Dive in')).toBe(-1);
    // down there Back rises first
    await page.keyboard.press('Escape');
    await labelled('Dive in');
    await page.keyboard.press('Escape');
    await waitForScene(page, 'keriMap');
    expectNoErrors(errors);
  });

