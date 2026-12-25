// Covers ft_Y_23.AC6.
import { readFileSync } from 'node:fs';
import { createServer, type ViteDevServer } from 'vite';
import { expect, test } from './fixtures';

/** The audio import utility (`npm run audio-import`, a program beside the game, started here on its own port): a recording read in the browser to a draft piece file. */
const RATE = 22050;

/** A WAV of one note after another, each a few harmonics that fade like a struck string (`synthetic`: no real recording is committed). */
function melodyWav(midis: readonly number[], seconds: number, lead: number): Buffer {
  const total = Math.round((lead + midis.length * seconds + 1) * RATE);
  const samples = new Float32Array(total);
  midis.forEach((midi, n) => {
    const f = 440 * 2 ** ((midi - 69) / 12);
    const from = Math.round((lead + n * seconds) * RATE);
    for (let i = 0; from + i < total && i < seconds * RATE * 1.4; i++) {
      const t = i / RATE;
      const envelope = Math.min(1, t / 0.004) * Math.exp(-t * 2.2);
      let v = 0;
      for (let h = 1; h <= 6; h++) v += Math.sin(2 * Math.PI * f * h * t) / h;
      samples[from + i]! += 0.4 * envelope * v;
    }
  });
  const wav = Buffer.alloc(44 + total * 2);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + total * 2, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(RATE, 24);
  wav.writeUInt32LE(RATE * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(total * 2, 40);
  samples.forEach((v, i) => wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2));
  return wav;
}

test.describe('audio import utility', () => {
  let server: ViteDevServer;
  // a port for each browser side by side: a repeated test has copies running beside it
  const port = () => 5192 + test.info().parallelIndex;
  test.beforeAll(async () => {
    server = await createServer({ configFile: 'tools/audio-import/vite.config.ts', logLevel: 'error', server: { port: port(), strictPort: true } });
    await server.listen();
  });
  test.afterAll(async () => {
    await server.close();
  });

  test('ft_Y_23.AC6 reads a recording in the browser and downloads the draft as an own piece file', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`http://localhost:${port()}/`);
    const tune = [60, 62, 64, 65, 67, 65, 64, 62];
    await page.getByTestId('audio-file').setInputFiles({ name: 'rising tune.wav', mimeType: 'audio/wav', buffer: melodyWav(tune, 0.6, 0.8) });
    await expect(page.getByTestId('audio-summary')).toContainText('notes written', { timeout: 60_000 });
    await expect(page.getByTestId('audio-summary')).toContainText(/\d+ bars at ♩=\d+, 4\/4/);
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('audio-download').click()]);
    expect(download.suggestedFilename()).toBe('own-rising-tune.pianor-piece.json');
    const file = JSON.parse(readFileSync(await download.path(), 'utf-8')) as {
      kind: string;
      piece: { hands: string; bpm: number; notes: { step: string; octave: number }[] };
      meta: string;
    };
    // the model's answer on synthetic tones is not exact: the draft starts on the tune's first note and has most of its notes
    expect(file.kind).toBe('pianor-piece');
    expect(file.piece.hands).toBe('RH');
    expect(file.piece.notes.length).toBeGreaterThanOrEqual(6);
    expect(file.piece.notes[0]).toMatchObject({ step: 'C', octave: 4 });
    expect(JSON.parse(file.meta)).toMatchObject({ license: 'NaN' });
    // the person can put the tempo right and the draft follows
    await page.getByTestId('audio-bpm').fill('50');
    await page.getByTestId('audio-bpm').dispatchEvent('change');
    await expect(page.getByTestId('audio-summary')).toContainText('♩=50');
    await expect(page.getByTestId('audio-heard')).toContainText(/\d+\.\d+ \d+\.\d+ 60 /);
    expect(errors).toEqual([]);
  });
});
