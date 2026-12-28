import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import { E2E_AREAS } from './tools/e2e/areas.ts';
import { BROWSERS, PORT, SERVERS } from './tests/e2e/servers.ts';
import { E2E_GPU, TARGET_VIEW } from './tests/e2e/targetView.ts';

// Claude Code cloud sessions ship one Chromium build in /opt/pw-browsers and cannot download the build this Playwright version
// expects, so it would fail with "Executable doesn't exist". Use that browser when it is there; PW_CHROMIUM_PATH points at any
// other Chromium. Elsewhere (Windows, CI) Playwright uses its own download as before.
const CLOUD_CHROMIUM = '/opt/pw-browsers/chromium';
const CHROMIUM_PATH = process.env.PW_CHROMIUM_PATH || (existsSync(CLOUD_CHROMIUM) ? CLOUD_CHROMIUM : undefined);

// Headless Chromium draws WebGL on the CPU (SwiftShader): the game then reaches about 25 fps and every test competes for the
// processor (a full run took 28 minutes). On Windows the real GPU is used through Direct3D 11 (60 fps, about 8 minutes).
// CI runners have no GPU and keep SwiftShader; `E2E_GPU=0` turns it off here too, e.g. to compare a screenshot. Without a GPU
// the tests open the game with `?loop=timer` (tests/e2e/helpers.ts `openGame`), which made a cloud run about twice as fast.
const GPU_ARGS = E2E_GPU ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : [];

// No hinting and no LCD (coloured) smoothing of letters (d288): the staff font's edges come out the same on every machine.
const BROWSER_ARGS = ['--autoplay-policy=no-user-gesture-required', '--font-render-hinting=none', '--disable-lcd-text'];

// The tests play a bundled build of the game, not the dev server. On the dev server every page that opens the game asks for
// about 520 separate source files, each run through Vite, and every test opens the game in a new page: a start took about
// 2 s alone and much more with three browsers and the server sharing the processor. The bundle is about 30 files, built
// once before the run (a few seconds; Keri's pictures come from their cache), and a start takes about 1 s. It is built in
// Vite mode `development`, so the dev-only handles the tests use (`window.__game`, the virtual keyboard, draft pieces)
// are in it as on the dev server. `PW_DEV_SERVER=1` runs against the dev server instead, e.g. to debug with live edits.
const E2E_OUT = 'build/e2e';
const SERVER_COMMAND = process.env.PW_DEV_SERVER === '1'
  ? `npx vite --port ${PORT} --strictPort`
  : `npx tsx tools/e2e/serve-cli.ts ${E2E_OUT} ${PORT} ${SERVERS}`;

// Where the browsers of this run take turns with a test that needs the machine alone (tools/e2e/alone.ts); they inherit the variable.
process.env.PW_TURNS ??= mkdtempSync(join(tmpdir(), 'pianor-turns-'));

export default defineConfig({
  testDir: 'tests/e2e',
  // The target laptop is slow under load: generous limits, so a busy machine is not a failure. On CI, side by side, a test takes
  // twice as long as alone.
  timeout: process.env.CI ? 180_000 : 90_000,
  fullyParallel: true,
  // Each test runs a WebGL game with audio; too many at once on a laptop makes them time out, so two with a GPU. Without one
  // each browser's software GPU keeps about one core busy: one browser per core but one (three on a 4-core cloud session,
  // 20.5 to about 16 minutes), never fewer than two and, until more is measured, never more than four.
  // CI: three on each machine (tests/e2e/servers.ts). One was the most a hosted runner of four cores could play until the tests
  // left out most paintings (tests/e2e/drawLess.ts).
  workers: BROWSERS,
  forbidOnly: !!process.env.CI,
  // One retry everywhere: a test that times out on a slow machine and passes the second time is reported as flaky, one that
  // fails twice still fails.
  retries: 1,
  // The run log (tools/e2e/runLogReporter.ts) writes test-logs/runs/<start>_<areas>/ and test-logs/history.jsonl.
  // PW_SHARDED: a CI shard (browser-tests.yml) writes a blob report, which the `e2e report` job joins into one HTML report.
  reporter: [['list'], ...(process.env.CI ? [process.env.PW_SHARDED === '1' ? ['blob'] as const : ['html', { open: 'never' }] as const] : []), ['./tools/e2e/runLogReporter.ts']],
  use: {
    baseURL: `http://localhost:${PORT}`, // the first browser's; the others play from the next ports (tests/e2e/fixtures.ts)
    // The one size (d105): the 1920x1080 full screen at Windows 125% scaling, as Chrome sees it.
    ...TARGET_VIEW,
    // Off on CI: a trace films every test, a quarter more time with the drawing on the processor, and the job's log already has
    // a failure's error, its browser console and the game's timeline. To look at one, run the test here.
    trace: process.env.CI ? 'off' : 'retain-on-failure',
    launchOptions: {
      ...(CHROMIUM_PATH ? { executablePath: CHROMIUM_PATH } : {}),
      args: [...BROWSER_ARGS, ...GPU_ARGS],
    },
  },
  // One baseline per screen (d289): no text asks the computer for a font and the screenshot tests always draw WebGL in
  // software (the visual project below), so every machine makes the same pixels; the 2 percent tolerance covers what is left.
  // PW_EXPECT_TIMEOUT: a slow runner making baselines, where one screenshot of the software-drawn page can take over 20 s
  expect: { timeout: Number(process.env['PW_EXPECT_TIMEOUT']) || 20_000, toHaveScreenshot: { maxDiffPixelRatio: 0.02 } },
  // The baselines were named for the single project `chromium`; keep that name now that every area is a project. No
  // platform in the name (d289): every machine checks the same file.
  snapshotPathTemplate: '{snapshotDir}/{testFileDir}/{testFileName}-snapshots/{arg}-chromium{ext}',
  // One project per area (tools/e2e/areas.ts): `--project=editor` runs one area, `npm run test:e2e:affected` the changed ones.
  projects: E2E_AREAS.map((area) => ({
    name: area.name,
    testMatch: area.specs.map((spec) => `**/${spec}.spec.ts`),
    use: {
      ...devices['Desktop Chrome'],
      ...TARGET_VIEW,
      // the screenshot area never uses a GPU, so a baseline is the same pixels on every machine (d289)
      ...(area.name === 'visual' ? { launchOptions: { ...(CHROMIUM_PATH ? { executablePath: CHROMIUM_PATH } : {}), args: BROWSER_ARGS } } : {}),
    },
  })),
  webServer: {
    command: SERVER_COMMAND,
    url: `http://localhost:${PORT}`,
    // Off by default: a server already on the port may be another worktree's code, and the tests would
    // silently run against it. Playwright then fails with "port already used". Set PW_REUSE_SERVER=1 to
    // reuse a server you started yourself on purpose.
    reuseExistingServer: process.env.PW_REUSE_SERVER === '1',
    // the pieces in the machine's gitignored private/pieces/ would change the piece lists the tests see
    // PIANOR_E2E, VITE_PIANOR_E2E: the bundle carries the tests' own pieces and songs (tests/fixtures/e2e); the preview server answers the preview tool's requests as the dev server does (tools/vite-pieces.ts)
    // NODE_ENV: without it `vite build` makes `import.meta.env.DEV` false even in mode development, and the handles are gone
    env: { PIANOR_NO_PRIVATE_PIECES: '1', PIANOR_E2E: '1', VITE_PIANOR_E2E: '1', ...(process.env.PW_DEV_SERVER === '1' ? {} : { NODE_ENV: 'development' }) },
    // A cold start paints Keri's pictures first (tools/vite-keri.ts): minutes on a slow machine since the
    // room's set grew and the walk round the pier came (some four minutes in a cloud session); the painting is cached after that.
    timeout: 600_000,
  },
});
