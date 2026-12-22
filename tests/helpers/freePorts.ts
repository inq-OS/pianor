import { createServer, type AddressInfo } from 'node:net';

/**
 * `count` ports of 127.0.0.1 that nothing listens on, all different: every one is held until the last is drawn. Drawn one
 * after the other, the system can hand out the port it was just given back, and two servers of a test then share it.
 */
export async function freePorts(count: number): Promise<number[]> {
  const held = await Promise.all(Array.from({ length: count }, async () => {
    const server = createServer();
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    return server;
  }));
  const ports = held.map((server) => (server.address() as AddressInfo).port);
  await Promise.all(held.map((server) => new Promise<void>((resolve) => server.close(() => resolve()))));
  return ports;
}
