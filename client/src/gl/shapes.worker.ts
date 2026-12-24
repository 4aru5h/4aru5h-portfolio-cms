/** Builds every shape but the letters (those need the page's font) away from the main thread. */
import { network, pitch, shell, traffic, tree, type Shape } from './shapes';

export interface Order {
  key: number;
  id: string;
  n: number;
  tall: number;
}

self.onmessage = (e: MessageEvent<Order>) => {
  const { key, id, n, tall } = e.data;
  const make: Record<string, () => Shape> = {
    network: () => network(n, tall),
    shell: () => shell(n),
    traffic: () => traffic(n, Math.min(1, Math.max(0.5, tall))),
    tree: () => tree(n),
    pitch: () => pitch(n, Math.min(0.95, Math.max(0.45, tall * 0.8))),
  };
  const shape = make[id]();
  self.postMessage({ key, shape }, { transfer: [shape.data.buffer] });
};
