import type { Point, Vector } from '../../../shared/document';
import { orderFaces } from '../../venue/lib/camera';
import type { CameraRig } from '../../venue/lib/camera';
import type { LensState } from '../model/lens';

/**
 * 镜头几何约定（与舞台透视相机同一尺度）：
 *  - 参考距离 D=17.8（与 buildCamera 的 17.8-q.z 一致）；
 *  - 24mm 全画幅传感器高度映射到画布高度，故像素焦距 focalPx = H * f / 24；
 *  - 传感器半高 12mm，在 z=0 幕面处的半高（立面坐标单位）hh = 12*D/f = 213.6/f；
 *  - 半宽 hw = hh * (W/H)。
 * 这样规划器的包含判定与预演画布的真实裁切使用同一套投影。
 */
export const LENS_DISTANCE = 17.8;
export const SENSOR_HEIGHT_MM = 24;
export const SENSOR_HALF_MM = 12;
export const LENS_WORLD_K = SENSOR_HALF_MM * LENS_DISTANCE; // 213.6

export function lensAspect(width: number, height: number): number {
  return width > 0 && height > 0 ? width / height : 16 / 9;
}

export function lensHalfExtents(state: LensState, aspect: number) {
  const hh = LENS_WORLD_K / state.f;
  return { hh, hw: hh * aspect };
}

/** 镜头状态下，把一个立面/三维点投影到舞台 CSS 像素坐标。 */
export function lensProjectPoint(state: LensState, p: Vector, width: number, height: number): Point {
  const focal = height * state.f / SENSOR_HEIGHT_MM;
  const scale = focal / (LENS_DISTANCE - p.z);
  return {
    x: width * 0.5 + (p.x - state.cx) * scale,
    y: height * 0.5 + (p.y - state.cy) * scale,
  };
}

/** 镜头在 z=0 幕面平面上的边界矩形四角（顺序与 face() 一致）。 */
export function lensFrameCorners(state: LensState, aspect: number): Vector[] {
  const { hh, hw } = lensHalfExtents(state, aspect);
  return [
    { x: state.cx - hw, y: state.cy - hh, z: 0 },
    { x: state.cx + hw, y: state.cy - hh, z: 0 },
    { x: state.cx + hw, y: state.cy + hh, z: 0 },
    { x: state.cx - hw, y: state.cy + hh, z: 0 },
  ];
}

/** 供 paintScene 使用的镜头相机 rig（正面跟踪镜头，含透视与背面剔除）。 */
export function buildLensCamera(state: LensState, width: number, height: number): CameraRig {
  const project = (p: Vector): Point => lensProjectPoint(state, p, width, height);
  return { project, order: (surfaces) => orderFaces(project, surfaces) };
}
