import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { sharpRuns } from '../../../core/text/sharpText';
import { strings } from '../../../core/text/strings';
import { stringsEt } from '../../../core/text/strings.et';
import { hasGlyph } from '../pixel/font';
import { STAFF_FONT, staffFontFaces } from './staffFont';

/** Every .ts file under a folder, tests left out. */
function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return sources(path);
    return e.name.endsWith('.ts') && !e.name.endsWith('.test.ts') ? [path] : [];
  });
}

describe('the staff font (d288)', () => {
  it('every text of the game in a screen font uses the shipped staff font, never one of the computer', () => {
    const named = sources('src/game').flatMap((path) => [...readFileSync(path, 'utf8').matchAll(/fontFamily:\s*([^,}]+)/g)].map((m) => `${path}: ${m[1]!.trim()}`));
    expect(named.length).toBeGreaterThan(0);
    expect(named.filter((line) => !line.endsWith(': STAFF_FONT'))).toEqual([]);
    expect(STAFF_FONT.startsWith('"Pianor Mono"')).toBe(true);
  });

  it('d288 the texts drawn by the page itself (the on-screen keys, the boot and start notices, the too-small cover, the debug button) use the shipped font, the generic fallback only after it', () => {
    const page = ['src/main.ts', 'src/startNotice.ts', 'src/debugSetup.ts', 'src/io/mock/OnScreenKeyboard.ts'];
    for (const path of page) {
      const source = readFileSync(path, 'utf8');
      expect(source, path).not.toMatch(/font:\s*['"`][^'"`]*\b(monospace|sans-serif|serif)\b/);
      expect(source, path).not.toMatch(/fontFamily:\s*['"`](?!"Pianor Mono")/);
    }
    // io may not import game, so the key labels name the family themselves; it must be the shipped one
    expect(readFileSync('src/io/mock/OnScreenKeyboard.ts', 'utf8')).toContain(`fontFamily: '${STAFF_FONT}'`);
    expect(readFileSync('src/main.ts', 'utf8')).toContain('fontFamily: STAFF_FONT');
    expect(readFileSync('src/startNotice.ts', 'utf8')).toContain('fontFamily: STAFF_FONT');
    expect(readFileSync('src/debugSetup.ts', 'utf8')).toContain('fontFamily: STAFF_FONT');
  });

  it('d338 the game\'s own fields and tools over the canvas (a title, a name, the photo and book tools) write in the shipped font, never one of the computer', () => {
    const computer = /(?:px|font:)\s*(?:monospace|system-ui|sans-serif|serif)\b|system-ui|sans-serif/;
    const found = sources('src/game').flatMap((path) => readFileSync(path, 'utf8').split('\n').flatMap((line, i) => (computer.test(line) ? [`${path}:${i + 1}`] : [])));
    expect(found).toEqual([]);
  });

  it('ships every font file it loads, with the licence beside them', () => {
    const faces = staffFontFaces('/');
    expect(faces.map((f) => f.style).sort()).toEqual(['italic', 'italic', 'normal', 'normal']);
    for (const { url } of faces) expect(existsSync(join('public', url)), url).toBe(true);
    expect(readFileSync('public/assets/jetbrains-mono/LICENSE', 'utf8')).toContain('SIL Open Font License');
  });

  it('covers the Estonian letters: Š and Ž in the Latin Extended file, the rest in Latin', () => {
    const [latin, ext] = staffFontFaces('/');
    expect(latin!.unicodeRange).toContain('U+0000-00FF'); // õ ä ö ü
    expect(ext!.unicodeRange).toContain('U+0100-02BA'); // š U+0161, ž U+017E
  });

  it('d338 every letter of every string, in both languages, is in the shipped font or keeps a pixel glyph: a sharp text never falls back to a font of the computer', () => {
    const missing = new Set<string>();
    // `home.*` is the parent's phone page (ft_Y_17) and `manager.*` the manager's page (ft_Y_19), drawn by the browser in its own font
    for (const [key, text] of [...Object.entries(strings), ...Object.entries(stringsEt)]) {
      if (key.startsWith('home.') || key.startsWith('manager.')) continue;
      for (const run of sharpRuns(text)) if (!run.sharp) for (const ch of run.text) if (!hasGlyph(ch)) missing.add(ch);
    }
    expect([...missing]).toEqual([]);
  });
});
