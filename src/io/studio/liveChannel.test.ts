import { afterEach, describe, expect, it, vi } from 'vitest';
import { openLiveChannel, type LiveChannel } from './liveChannel';

describe('the line between the two windows of live mode (ft_1_43 rule 7)', () => {
  const open: LiveChannel[] = [];
  const line = (id: string) => {
    const message = vi.fn(), picture = vi.fn();
    const channel = openLiveChannel(id, { message, picture });
    open.push(channel);
    return { channel, message, picture };
  };
  afterEach(() => open.splice(0).forEach((c) => c.close()));

  it('carries a step and a picture to the other window of the same run, and to no other run', async () => {
    const teacher = line('a'), student = line('a'), other = line('b');
    teacher.channel.send({ type: 'step', step: 3 });
    student.channel.picture(new Blob(['x']));
    await vi.waitFor(() => { expect(student.message).toHaveBeenCalledWith({ type: 'step', step: 3 }); expect(teacher.picture).toHaveBeenCalledOnce(); });
    expect(teacher.message).not.toHaveBeenCalled();
    expect(other.message).not.toHaveBeenCalled();
    expect(other.picture).not.toHaveBeenCalled();
  });

  it('drops what is not a message of live mode', () => {
    const message = vi.fn(), fake = { onmessage: null as ((e: MessageEvent) => void) | null, close: () => undefined, postMessage: () => undefined };
    openLiveChannel('c', { message }, () => fake as unknown as BroadcastChannel);
    fake.onmessage!({ data: { type: 'step', step: 'x' } } as MessageEvent);
    fake.onmessage!({ data: { type: 'left' } } as MessageEvent);
    expect(message.mock.calls).toEqual([[{ type: 'left' }]]);
  });
});
