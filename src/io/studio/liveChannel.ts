/**
 * The line between the teacher's window and the student's lesson screen in live mode (ft_1_43 rule 7): a `BroadcastChannel`
 * of their own, named by the lesson's run, so two open lessons never hear each other. It carries the messages of
 * `core/studio/live.ts` and small pictures of the lesson screen.
 */
import { liveMessage, type LiveMessage } from '../../core/studio/live';

export interface LiveChannel {
  send(message: LiveMessage): void;
  picture(picture: Blob): void;
  close(): void;
}

export interface LiveListener {
  message(message: LiveMessage): void;
  picture?(picture: Blob): void;
}

/** The line of run `id`; `make` is the browser's channel, or a test's. */
export function openLiveChannel(id: string, listener: LiveListener, make: (name: string) => BroadcastChannel = (name) => new BroadcastChannel(name)): LiveChannel {
  const channel = make(`pianor-live-${id}`);
  channel.onmessage = ({ data }: MessageEvent<unknown>) => {
    if (data instanceof Blob) return listener.picture?.(data);
    const message = liveMessage(data);
    if (message) listener.message(message);
  };
  return {
    send: (message) => channel.postMessage(message),
    picture: (picture) => channel.postMessage(picture),
    close: () => channel.close(),
  };
}
