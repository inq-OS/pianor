import { describe, expect, it } from 'vitest';
import { MidiTimingLog } from '../../core/timing/midiLog';
import { logParams, postLogFile } from './logFiles';

function session() {
  const log = new MidiTimingLog(8, () => new Date(1999, 11, 13, 10, 40, 15).getTime());
  log.enable();
  log.begin('wait:own-tere', { piece: 'own-tere', mode: 'wait' });
  log.midi(0x90, 60, 70, 1, 2, 3);
  return log.end()!;
}

describe('play logs posted as files', () => {
  it('ft_Y_27 tells the server the local day and time, the piece, the mode and the player', () => {
    expect(Object.fromEntries(logParams(session(), 'TUVI'))).toEqual({ day: '1999-12-13', time: '104015', piece: 'own-tere', mode: 'wait', profile: 'TUVI' });
  });

  it('ft_Y_27 posts the CSV, and a failing post is forgotten', async () => {
    const sent: { url: string; body: string }[] = [];
    void postLogFile(session(), 'TUVI', ((url: string, init: RequestInit) => { sent.push({ url, body: init.body as string }); return Promise.reject(new Error('no server')); }) as never);
    await Promise.resolve();
    expect(sent[0]!.url).toContain('/__pianor/log?day=1999-12-13');
    expect(sent[0]!.body).toContain('session,kind,status');
    expect(sent[0]!.body).not.toContain('TUVI');
  });
});
