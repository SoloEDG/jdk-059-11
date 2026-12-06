import { SHOW_LENGTH } from '../../../shared/document';

/** 镜头限制：焦段（毫米）、变焦/平移速度、最短稳定时间与安全边距。 */
export type LensLimits = {
  /** 焦段下限 mm（广角端） */
  fMin: number;
  /** 焦段上限 mm（长焦端） */
  fMax: number;
  /** 变焦速度上限 mm/s */
  zoomSpeed: number;
  /** 平移速度上限（立面坐标单位 / 秒） */
  panSpeed: number;
  /** 到达一个镜头目标后至少保持稳定的秒数 */
  stable: number;
  /** 标记区相对镜头边界的安全内缩比例（0..0.2） */
  margin: number;
};

/** 镜头标记区：绑定一个已有投影区域，并给出必须完整入镜的时间窗。 */
export type LensMarker = {
  id: string;
  regionId: string;
  start: number;
  end: number;
};

/** 镜头状态：焦段 + 光轴在立面平面上的偏移中心。 */
export type LensState = { f: number; cx: number; cy: number };

export type LensKeyframeKind = 'open' | 'shot' | 'hold' | 'end';
export type LensKeyframe = { t: number; s: LensState; kind: LensKeyframeKind };

export type FailureInterval = {
  start: number;
  end: number;
  /** 该区间内被裁缺的标记 id */
  markerIds: string[];
  /** 受影响区域名（供 UI 直接展示） */
  regionNames: string[];
  reason: string;
};

/** 逐时刻最优（不可执行）曲线的采样点。 */
export type IdealPoint = { t: number; s: LensState; jump: boolean };

export type LensTrajectory = {
  id: string;
  createdAt: number;
  /** 输入指纹：区域几何 + 标记窗 + 限制 + 视口 */
  signature: string;
  width: number;
  height: number;
  aspect: number;
  length: number;
  limits: LensLimits;
  markers: LensMarker[];
  /** 可执行关键帧（相邻关键帧之间按速度限制线性插值） */
  keyframes: LensKeyframe[];
  /** 稠密核验得到的最小失败区间（已合并） */
  failures: FailureInterval[];
  /** 逐时刻选最小误差焦距的理想曲线（含跳变标记），仅作对照 */
  ideal: IdealPoint[];
  /** 全时段交集得到的单一静态镜头 */
  intersection: LensState & { ok: boolean };
  notes: string[];
  stats: {
    keyframeMoves: number;
    moveSeconds: number;
    failedSeconds: number;
    idealJumps: number;
    /** 规划时每个标记的最紧构图焦段 */
    tightFocal: Record<string, number>;
  };
};

/** 一次保存的旧方案快照，可在预演中回放其位置。 */
export type LensVersion = {
  id: string;
  name: string;
  savedAt: number;
  plan: LensTrajectory;
};

export type LensViewMode = 'overview' | 'lens';

export const DEFAULT_LENS_LIMITS: LensLimits = {
  fMin: 26,
  fMax: 72,
  zoomSpeed: 22,
  panSpeed: 3,
  stable: 0.8,
  margin: 0.015,
};

/**
 * 默认剧情（对应需求）：
 * 主墙星潮先被拉近（0–6.4s 为主墙镜头），
 * 右立柱金线在 5.6s 很早进入另一处镜头，
 * 交接的一小段（约 4.4–6.5s）受速度/稳定/焦段约束无法两边同时保全。
 */
export const initialLensMarkers: LensMarker[] = [
  { id: 'lm-wall', regionId: 'wall-pattern', start: 0, end: 6.4 },
  { id: 'lm-pillar', regionId: 'pillar-2', start: 5.6, end: SHOW_LENGTH },
];

/** 首帧尺寸尚未测量时使用的典型舞台宽高比。 */
export const LENS_FALLBACK_SIZE = { width: 900, height: 515 };

export function clampLensLimits(input: Partial<LensLimits>): LensLimits {
  const next = { ...DEFAULT_LENS_LIMITS, ...input };
  next.fMin = Math.round(clampNumber(next.fMin, 18, 80));
  next.fMax = Math.round(clampNumber(next.fMax, next.fMin + 4, 140));
  next.zoomSpeed = clampNumber(next.zoomSpeed, 2, 80);
  next.panSpeed = clampNumber(next.panSpeed, 0.2, 10);
  next.stable = clampNumber(next.stable, 0, 4);
  next.margin = clampNumber(next.margin, 0, 0.12);
  return next;
}

export function reviseLensMarker(marker: LensMarker, key: 'start' | 'end', value: number, length = SHOW_LENGTH): LensMarker {
  if (!Number.isFinite(value)) return marker;
  if (key === 'start') return { ...marker, start: clampNumber(value, 0, marker.end - 0.2) };
  return { ...marker, end: clampNumber(value, marker.start + 0.2, length) };
}

function clampNumber(value: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, value));
}
