import type { Quad, Vector } from './document';

export const clamp = (value: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, value));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function surfacePoint(quad: Quad<Vector>, u: number, v: number): Vector {
  const [a, b, , d] = quad;
  return { x: a.x + (b.x - a.x) * u + (d.x - a.x) * v,
    y: a.y + (b.y - a.y) * u + (d.y - a.y) * v,
    z: a.z + (b.z - a.z) * u + (d.z - a.z) * v };
}
