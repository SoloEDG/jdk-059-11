export {
  DEFAULT_LENS_LIMITS,
  initialLensMarkers,
  LENS_FALLBACK_SIZE,
  clampLensLimits,
  reviseLensMarker,
} from './model/lens';
export type {
  LensLimits,
  LensMarker,
  LensState,
  LensKeyframe,
  LensTrajectory,
  LensVersion,
  LensViewMode,
  FailureInterval,
} from './model/lens';
export { planLens, sampleTrajectory, resolveMarkerGeometry, evaluateAt, createVersion, markerCovered, tightFrame, moveDuration } from './lib/planner';
export type { PlanInput, MarkerGeometry } from './lib/planner';
export { buildLensCamera, lensProjectPoint, lensFrameCorners, lensHalfExtents } from './lib/lensCamera';
export { LensPanel } from './ui/LensPanel';
export { LensTrackRow, markerColor } from './ui/LensTrackRow';
export { LensChart } from './ui/LensChart';
export { paintLensOverlay } from './ui/lensOverlay';
export type { OverlayMarker } from './ui/lensOverlay';
