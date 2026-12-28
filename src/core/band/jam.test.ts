import { describe, expect, it } from 'vitest';
import blues from '../../../content/solo/blues-cells.json';
import cool from '../../../content/solo/cool-cells.json';
import manouche from '../../../content/solo/manouche-cells.json';
import { loadCells } from '../solo/cells.ts';
import { VOICE_SAMPLES, type VoiceInstrument, type VoiceNote } from '../sound/sceneVoices';
import { JAM_STYLES, jamTune, type JamRequest } from './jam.ts';
import type { MeetingTune } from './meeting.ts';

const cells = { manouche: loadCells(manouche), blues: loadCells(blues), cool: loadCells(cool) } as JamRequest['cells'];
const player = (character: string, instrument: VoiceInstrument) => ({ character, instrument });
const TRIO = [player('fiddler', 'fiddle'), player('scholar', 'clarinet'), player('accordionist', 'accordion')];
const jam = (over: Partial<JamRequest> = {}): MeetingTune =>
  jamTune({ id: 'a', style: JAM_STYLES[0]!, rhythm: player('traveller', 'nylon'), leads: TRIO, rich: 0.5, cells, level: 0.9, ...over });

/** The notes of `who` over the whole jam, in seconds from its beginning. */
function notesOf(tune: MeetingTune, who: string): (VoiceNote & { readonly start: number })[] {
  let from = 0;
  return tune.stretches.flatMap(({ seconds, plays }) => {
    const at = from;
    from += seconds;
    return plays.filter((p) => p.character === who).flatMap((p) => p.notes.map((n) => ({ ...n, start: at + n.at })));
  });
}
const lengthOf = (tune: MeetingTune): number => tune.stretches.reduce((sum, { seconds }) => sum + seconds, 0);

describe('a jam (ft_1_82 rule 27)', () => {
  it.each(JAM_STYLES.map((style) => [style.id, style] as const))('ft_1_82.AC38 in %s one keeps the rhythm all along and each of the others leads in turn, every note in reach of its instrument', (_, style) => {
    for (const id of ['a', 'b', 'c']) {
      const tune = jam({ id, style }), end = lengthOf(tune);
      expect(tune.leads).toBe('traveller');
      const ground = notesOf(tune, 'traveller').map((n) => n.start).sort((a, b) => a - b);
      expect(Math.max(...ground.slice(1).map((at, i) => at - ground[i]!))).toBeLessThan(4);
      for (const { character, instrument } of TRIO) {
        const notes = notesOf(tune, character), all = VOICE_SAMPLES[instrument];
        expect(notes.length).toBeGreaterThan(30);
        expect(notes.every((n) => n.midi >= all[0] - 1 && n.midi <= all.at(-1)! + 1 && n.level > 0 && n.level <= 1 && n.length > 0)).toBe(true);
        expect(Math.max(...notes.map((n) => n.start))).toBeLessThan(end);
      }
    }
  });

  it('ft_1_82.AC38 is the same for the same day and another on the next', () => {
    expect(jam()).toEqual(jam());
    expect(notesOf(jam({ id: 'b' }), 'fiddler').map((n) => n.midi)).not.toEqual(notesOf(jam(), 'fiddler').map((n) => n.midi));
  });

  it('ft_1_82.AC38 is more of a jam the higher the levels: longer, with others behind the one who plays', () => {
    const [plain, full] = [jam({ rich: 0 }), jam({ rich: 1 })];
    expect(lengthOf(full)).toBeGreaterThan(lengthOf(plain) * 1.5);
    const together = (tune: MeetingTune) => tune.stretches.filter(({ plays }) => plays.length > 2).length / tune.stretches.length;
    expect(together(full)).toBeGreaterThan(together(plain));
  });

  it('ft_1_82.AC38 is slower in rain and at night', () => {
    expect(lengthOf(jam({ soft: true }))).toBeGreaterThan(lengthOf(jam()) * 1.2);
  });
});
