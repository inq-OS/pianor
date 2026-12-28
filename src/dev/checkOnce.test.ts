import { describe, expect, it } from 'vitest';
import { checkOnce, type PieceTexts } from './checkOnce';

describe('checkOnce (ft_0_11.AC1)', () => {
  it('checks a piece again only when its text or its meta file changed', () => {
    const asked: string[] = [];
    const check = checkOnce(({ folder, abc, meta }: PieceTexts) => {
      const answer = `${folder} ${abc} ${meta}`;
      asked.push(answer);
      return answer;
    });
    const book = [{ folder: 'one', abc: 'C', meta: '{}' }, { folder: 'two', abc: 'D', meta: '{}' }, { folder: null, abc: 'E', meta: '{}' }];
    expect(book.map(check)).toEqual(['one C {}', 'two D {}', 'null E {}']);
    expect(book.map(check)).toEqual(['one C {}', 'two D {}', 'null E {}']);
    expect(asked).toHaveLength(3);
    expect(check({ folder: 'two', abc: 'D2', meta: '{}' })).toBe('two D2 {}');
    expect(check({ folder: 'two', abc: 'D2', meta: '{ }' })).toBe('two D2 { }');
    expect(asked).toHaveLength(5);
  });
});
