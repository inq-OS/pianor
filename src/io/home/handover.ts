/**
 * The pairing key handed from the errand manager to the parent's page opened on the laptop itself (SEC-11 in
 * docs/home-network-security.md): never in the address (a browser keeps addresses in its history), but by a message to the
 * one window the manager opened, at the home port's own origin, after that page says it is ready.
 */

/**
 * Where the errand manager leaves the power user at the desk (ft_Y_17.AC27), in this browser's session: the parent's page it
 * opens on the game's own port gets a copy and stamps what they set with it (ft_Y_17.AC28). A name and id, no key.
 */
export const DESK_ME_STORE = 'pianor-desk-me';

/** What the parent's page opened on the laptop sends its opener when it is ready for the key. */
export const HOME_READY = 'pianor-home-ready';

/** Whether a host name is this machine itself: a page there keeps no key (SEC-11). */
export function isLoopback(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '[::1]' || hostname === '::1' || /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/u.test(hostname);
}

/** Hands `key` to `child` once it says it is ready, and only at `origin`; stops listening after that or after `ms`. */
export function handKeyOver(child: Window, origin: string, key: string, ms = 10_000): void {
  const onMessage = (e: MessageEvent) => {
    if (e.source !== child || e.origin !== origin || e.data !== HOME_READY) return;
    child.postMessage({ k: key }, origin);
    stop();
  };
  const stop = () => window.removeEventListener('message', onMessage);
  window.addEventListener('message', onMessage);
  setTimeout(stop, ms);
}
