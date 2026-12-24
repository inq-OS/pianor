import { describe, expect, it } from 'vitest';
import { DEFAULT_STUDENT_LOOK, LOOK_CHOICES, type LookPart } from '../../../core/character/studentLook';
import { choiceArt } from './studentArt';

describe('the small pictures of the student\'s look (ft_1_07.AC18)', () => {
  const pictures = (look: typeof DEFAULT_STUDENT_LOOK) => (Object.keys(LOOK_CHOICES) as LookPart[]).flatMap((part) => LOOK_CHOICES[part].map((value) => ({ name: `${part}:${value}`, art: choiceArt(part, value, look, 50) })));
  const redrawn = (change: Partial<typeof DEFAULT_STUDENT_LOOK>) => {
    const before = pictures(DEFAULT_STUDENT_LOOK), after = pictures({ ...DEFAULT_STUDENT_LOOK, ...change });
    return after.filter((p, i) => p.art !== before[i]!.art).map((p) => p.name);
  };

  it('draws again only the pictures a choice changes, so a press does not stop the page', () => {
    const heads = LOOK_CHOICES.hair.map((hair) => `hair:${hair}`);
    expect(redrawn({ hat: 'beret' })).toEqual([]);
    expect(redrawn({ hair: 'plaits' })).toEqual([]);
    expect(redrawn({ hairColour: 'auburn' })).toEqual(heads);
    expect(redrawn({ stripes: 'moss' })).toEqual(['hat:sunhat', ...heads]);
  });

  it('has a picture of its own for every choice', () => {
    const drawn = pictures(DEFAULT_STUDENT_LOOK).map(({ art }) => `${art.width}x${art.height}:${Buffer.from(art.rgba).toString('base64')}`);
    expect(new Set(drawn).size).toBe(drawn.length);
  });
});
