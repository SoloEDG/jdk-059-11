import type { Quad, Rect, Surface, Vector } from '../../../shared/document';
import { surfacePoint } from '../../../shared/numeric';

export function regionFootprint(surface: Surface, r: Rect): Quad<Vector> {
  return [surfacePoint(surface.corners,r.u,r.v),surfacePoint(surface.corners,r.u+r.width,r.v),
    surfacePoint(surface.corners,r.u+r.width,r.v+r.height),surfacePoint(surface.corners,r.u,r.v+r.height)];
}
