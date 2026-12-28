import { readdirSync, readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { describe, expect, it } from 'vitest';

const pack = readFileSync('tools/release/pack.sh', 'utf8');
const reportScreen = readFileSync('src/game/ReportScene.ts', 'utf8');
const main = readFileSync('src/main.ts', 'utf8');
const requests = readFileSync('src/game/TeacherRequestScene.ts', 'utf8');
const launcher = readFileSync('tools/release/windows/pianor.ps1', 'utf8');

describe('the release zip (tools/release/pack.sh)', () => {
  it('ft_1_16.AC4 builds with VITE_PIANOR_RELEASE, tested inline where the report code hangs so it is dropped', () => {
    expect(pack).toMatch(/VITE_PIANOR_RELEASE=1 npm run build/);
    // written out at both places, not through a helper: the bundler drops only a branch it can see is dead
    expect(requests.match(/import\.meta\.env\.VITE_PIANOR_RELEASE === '1'/g)).toHaveLength(2);
    // the System config page loads whole modules, and shares them with the game
    expect(readFileSync('src/sysconfig/sweep.ts', 'utf8').match(/'!\/src\/\{core,io\}\/report\/\*\*'/g)).toHaveLength(2);
    // the teacher's desk is loaded with the game: through it the links would come into every page's code
    expect(readFileSync('src/io/teacher/teacherDesk.ts', 'utf8')).not.toMatch(/report\/(request|bugReportLink)/);
    expect(readFileSync('src/core/report/contact.ts', 'utf8')).not.toMatch(/^import/m);
    expect(reportScreen).toMatch(/import\.meta\.env\.VITE_PIANOR_RELEASE === '1'/);
    expect(main.match(/import\.meta\.env\.VITE_PIANOR_RELEASE [!=]== '1'/g)).toHaveLength(3);
  });

  it('refuses a checkout with a private folder and builds without private pieces', () => {
    expect(pack).toContain('if [ -e private ]; then echo "refusing: this checkout has a private/ folder; pack from a clean clone" >&2; exit 1; fi');
    expect(pack).toContain('PIANOR_NO_PRIVATE_PIECES=1');
  });

  it('leaves out the hardware check page and its script, and packs with zip or PowerShell', () => {
    expect(pack).toContain('rm -f "$out/game/spike.html" "$out/game/assets"/spike-*');
    expect(pack).toContain('command -v zip');
    expect(pack).toContain('Compress-Archive');
  });

  it('leaves out the repository README pictures (public/readme): they are not part of the game', () => {
    expect(pack).toContain('rm -rf "$out/game/readme"');
  });

  it('a failed start keeps its message on screen: the launcher waits for Enter and the start files pause on an error', () => {
    expect(launcher).toMatch(/Pianor could not start[\s\S]*Read-Host 'Press Enter to close'/);
    for (const name of ['Start Pianor.cmd', 'Start Pianor (English).cmd']) {
      expect(readFileSync(`tools/release/windows/${name}`, 'utf8'), name).toMatch(/^if errorlevel 1 pause\r?$/m);
    }
  });

  it('the launcher sends every kind of file the game is built of with its type (a module script as octet-stream will not run)', () => {
    const types = new Set([...launcher.matchAll(/'(\.[a-z0-9]+)' = '/g)].map((m) => m[1]));
    const publicFiles = (readdirSync('public', { recursive: true, withFileTypes: true }) as { name: string; isFile(): boolean }[])
      .filter((f) => f.isFile()).map((f) => extname(f.name).toLowerCase()).filter((ext) => ext !== ''); // a LICENSE file goes out as bytes, which is harmless
    // the bundle's own: the page, its scripts and styles, and the PDF reader's worker, a module (.mjs)
    for (const ext of new Set(['.html', '.js', '.mjs', '.css', ...publicFiles])) expect(types, ext).toContain(ext);
  });
});
