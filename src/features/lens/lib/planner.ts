import type { Region, Vector } from '../../../shared/document';
import { facade } from '../../facade/model/building';
import { regionFootprint } from '../../mapping/lib/footprint';
import { clamp, lerp } from '../../../shared/numeric';
import { lensProjectPoint } from './lensCamera';
import type {
  FailureInterval,
  IdealPoint,
  LensKeyframe,
  LensLimits,
  LensMarker,
  LensState,
  LensTrajectory,
  LensVersion,
} from '../model/lens';

export type MarkerGeometry = {
  marker: LensMarker;
  region: Region;
  points: readonly Vector[];
  name: string;
};

export type PlanInput = {
  regions: Region[];
  markers: LensMarker[];
  limits: LensLimits;
  width: number;
  height: number;
  length?: number;
  now?: number;
  id?: string;
};

const VERIFY_DT = 0.02;
const CURVE_DT = 0.1;

/** 解析标记对应的区域足迹（世界坐标四角）。 */
export function resolveMarkerGeometry(markers: LensMarker[], regions: Region[]): MarkerGeometry[] {
  return markers.flatMap(marker => {
    const region = regions.find(item => item.id === marker.regionId);
    const surface = region ? facade.find(item => item.id === region.surfaceId) : undefined;
    if (!region || !surface) return [];
    return [{ marker, region, points: regionFootprint(surface, region), name: region.name }];
  });
}

/** 标记四角是否全部落在镜头安全框内（与画布真实裁切同一投影）。 */
export function markerCovered(points: readonly Vector[], state: LensState, width: number, height: number, margin: number): boolean {
  const x0 = margin * width, x1 = width - margin * width;
  const y0 = margin * height, y1 = height - margin * height;
  for (const p of points) {
    const q = lensProjectPoint(state, p, width, height);
    if (q.x < x0 - 1e-6 || q.x > x1 + 1e-6 || q.y < y0 - 1e-6 || q.y > y1 + 1e-6) return false;
  }
  return true;
}

function boundsCenter(points: readonly Vector[]) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  return { cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
}

/**
 * 给定一组点与光轴中心，求能完整容纳它们的最紧焦段（最大 f）。
 * 焦段越大画面越窄，覆盖关于 f 单调，二分求解。
 */
export function tightFrame(points: readonly Vector[], width: number, height: number, limits: LensLimits, margin: number, center?: { cx: number; cy: number }): LensState & { ok: boolean } {
  const c = center ?? boundsCenter(points);
  const covers = (f: number) => markerCovered(points, { f, cx: c.cx, cy: c.cy }, width, height, margin);
  if (!covers(limits.fMin)) return { f: limits.fMin, cx: c.cx, cy: c.cy, ok: false };
  if (covers(limits.fMax)) return { f: limits.fMax, cx: c.cx, cy: c.cy, ok: true };
  let lo = limits.fMin, hi = limits.fMax;
  for (let i = 0; i < 46; i++) {
    const mid = (lo + hi) / 2;
    if (covers(mid)) lo = mid; else hi = mid;
  }
  return { f: lo, cx: c.cx, cy: c.cy, ok: true };
}

/** 两个镜头状态之间按速度限制所需的最短时间（变焦与平移取约束较大者）。 */
export function moveDuration(a: LensState, b: LensState, limits: LensLimits): number {
  const zoomTime = Math.abs(b.f - a.f) / limits.zoomSpeed;
  const panTime = Math.hypot(b.cx - a.cx, b.cy - a.cy) / limits.panSpeed;
  return Math.max(zoomTime, panTime);
}

/** 在关键帧轨迹上采样任意时刻的镜头状态（相邻关键帧线性插值，全程速度不超限）。 */
export function sampleTrajectory(keyframes: LensKeyframe[], time: number): LensState {
  if (keyframes.length === 0) return { f: 0, cx: 0, cy: 0 };
  if (time <= keyframes[0].t) return { ...keyframes[0].s };
  for (let i = 0; i < keyframes.length - 1; i++) {
    const a = keyframes[i], b = keyframes[i + 1];
    if (time >= a.t && time <= b.t) {
      const u = b.t === a.t ? 1 : clamp((time - a.t) / (b.t - a.t), 0, 1);
      return {
        f: lerp(a.s.f, b.s.f, u),
        cx: lerp(a.s.cx, b.s.cx, u),
        cy: lerp(a.s.cy, b.s.cy, u),
      };
    }
  }
  return { ...keyframes[keyframes.length - 1].s };
}

function mergeRuns(times: number[], dt: number): Array<[number, number]> {
  const sorted = [...new Set(times.map(t => Number(t.toFixed(3))))].sort((a, b) => a - b);
  const runs: Array<[number, number]> = [];
  let start: number | null = null;
  let prev = 0;
  for (const t of sorted) {
    if (start === null) { start = t; prev = t; }
    else if (t - prev <= dt * 1.6) prev = t;
    else { runs.push([start, prev + dt]); start = t; prev = t; }
  }
  if (start !== null) runs.push([start, prev + dt]);
  return runs;
}

function signatureOf(input: PlanInput, geoms: MarkerGeometry[]): string {
  const geom = geoms.map(g => `${g.region.id}:${g.region.u.toFixed(3)},${g.region.v.toFixed(3)},${g.region.width.toFixed(3)},${g.region.height.toFixed(3)}`).join('|');
  const markers = input.markers.map(m => `${m.id}@${m.regionId}[${m.start.toFixed(2)}-${m.end.toFixed(2)}]`).join(';');
  const l = input.limits;
  return [geom, markers, `${l.fMin}-${l.fMax}/${l.zoomSpeed}/${l.panSpeed}/${l.stable}/${l.margin}`, `${input.width}x${input.height}`].join('#');
}

/**
 * 规划可执行的变焦偏移轨迹：
 *  1. 开场从广角端向第一个标记的最紧构图推近（“主墙先被拉近”）；
 *  2. 每个标记按时间轴顺序成为一个镜头节拍，到达其 start 时刻建立该标记的紧构图
 *     （“柱旁另一处很早露出”）；若最短稳定时间 + 移动速度使准点到达不可能，则按
 *     最早可行时刻移动并记录迟到说明；
 *  3. 每次到达后保留 ≥ stable 的稳定停留；
 *  4. 稠密核验整条轨迹，合并出最小失败区间（实际裁缺时间）。
 */
export function planLens(input: PlanInput): LensTrajectory {
  const length = input.length ?? 18;
  const width = Math.max(1, input.width);
  const height = Math.max(1, input.height);
  const aspect = width / height;
  const limits = input.limits;
  const geoms = resolveMarkerGeometry(input.markers, input.regions);
  const byId = new Map(geoms.map(g => [g.marker.id, g]));
  const ordered = [...input.markers]
    .map(m => byId.get(m.id))
    .filter((g): g is MarkerGeometry => !!g)
    .sort((a, b) => a.marker.start - b.marker.start || a.marker.end - b.marker.end);

  const signature = signatureOf(input, geoms);
  const id = input.id ?? `lens-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const createdAt = input.now ?? Date.now();
  const notes: string[] = [];
  const keyframes: LensKeyframe[] = [];
  const tightFocal: Record<string, number> = {};

  if (ordered.length === 0) {
    return {
      id, createdAt, signature, width, height, aspect, length, limits: { ...limits }, markers: [...input.markers],
      keyframes: [{ t: 0, s: { f: limits.fMin, cx: 0, cy: 0 }, kind: 'end' }, { t: length, s: { f: limits.fMin, cx: 0, cy: 0 }, kind: 'end' }],
      failures: [], ideal: [], intersection: { f: limits.fMin, cx: 0, cy: 0, ok: true },
      notes: ['尚未选择标记区。'], stats: { keyframeMoves: 0, moveSeconds: 0, failedSeconds: 0, idealJumps: 0, tightFocal },
    };
  }

  const frames = ordered.map(g => {
    const frame = tightFrame(g.points, width, height, limits, limits.margin);
    tightFocal[g.marker.id] = frame.f;
    if (!frame.ok) notes.push(`「${g.name}」在广角端仍超出镜头边界，焦段范围需要放宽。`);
    return frame;
  });

  // 开场：广角建立 → 推近到第一个标记的紧构图
  const first = frames[0];
  const wide: LensState = { f: limits.fMin, cx: first.cx, cy: first.cy };
  const openDuration = moveDuration(wide, first, limits);
  keyframes.push({ t: 0, s: wide, kind: 'open' });
  keyframes.push({ t: round2(openDuration), s: first, kind: 'shot' });
  let arrival = openDuration;
  let moveSeconds = openDuration;
  let moves = 1;

  for (let i = 1; i < ordered.length; i++) {
    const prev = frames[i - 1];
    const target = frames[i];
    const marker = ordered[i].marker;
    const duration = moveDuration(prev, target, limits);
    const earliestStart = arrival + limits.stable;
    // 以“在标记 start 时刻到位”为锚点，取最晚可行出发时刻 => 交接裁缺最短
    let start = marker.start - duration;
    let late = 0;
    if (start < earliestStart) {
      start = earliestStart;
      late = Math.max(0, start + duration - marker.start);
    }
    start = Math.max(0, start);
    if (late > 0.05) notes.push(`「${ordered[i].name}」受最短稳定时间/移动速度限制，到位晚 ${late.toFixed(1)}s。`);
    keyframes.push({ t: round2(start), s: prev, kind: 'hold' });
    keyframes.push({ t: round2(start + duration), s: target, kind: 'shot' });
    arrival = start + duration;
    moveSeconds += duration;
    moves += 1;
  }
  keyframes.push({ t: length, s: frames[frames.length - 1], kind: 'end' });

  // ---- 稠密核验：逐时刻检查每个处于时间窗内的标记 ----
  const badTimes = new Map<string, number[]>();
  const unionBad: number[] = [];
  for (let t = 0; t <= length + 1e-9; t += VERIFY_DT) {
    const state = sampleTrajectory(keyframes, t);
    for (const g of ordered) {
      const m = g.marker;
      const active = t >= m.start - 1e-9 && t <= m.end + 1e-9;
      if (active && !markerCovered(g.points, state, width, height, limits.margin)) {
        const list = badTimes.get(m.id) ?? [];
        list.push(Number(t.toFixed(3)));
        badTimes.set(m.id, list);
        unionBad.push(Number(t.toFixed(3)));
      }
    }
  }

  const failures = buildFailures(ordered, badTimes, unionBad, VERIFY_DT);
  const failedSeconds = failures.reduce((sum, f) => sum + (f.end - f.start), 0);

  // ---- 对照策略 A：逐时刻最小误差焦距（理想但会跳变，不可执行） ----
  const ideal = buildIdealCurve(ordered, width, height, limits, length);

  // ---- 对照策略 B：全时段交集（单一静态镜头，压掉所有转场） ----
  const allPoints = ordered.flatMap(g => g.points);
  const intersection = tightFrame(allPoints, width, height, limits, limits.margin);

  return {
    id, createdAt, signature, width, height, aspect, length,
    limits: { ...limits }, markers: [...input.markers],
    keyframes, failures, ideal, intersection, notes,
    stats: {
      keyframeMoves: moves,
      moveSeconds: round2(moveSeconds),
      failedSeconds: round2(failedSeconds),
      idealJumps: ideal.filter(p => p.jump).length,
      tightFocal,
    },
  };
}

function buildFailures(ordered: MarkerGeometry[], badTimes: Map<string, number[]>, unionBad: number[], dt: number): FailureInterval[] {
  const runs = mergeRuns(unionBad, dt);
  return runs.map(([start, end]) => {
    const markerIds = new Set<string>();
    const regionNames: string[] = [];
    for (const g of ordered) {
      const times = badTimes.get(g.marker.id) ?? [];
      if (times.some(t => t >= start - dt && t <= end + dt)) {
        markerIds.add(g.marker.id);
        if (!regionNames.includes(g.name)) regionNames.push(g.name);
      }
    }
    const reason = markerIds.size > 1
      ? '交接段内镜头受焦段/速度/稳定约束，两处纹样无法同时完整入镜。'
      : '镜头在该标记窗缘先碰到焦段或位移限制，纹样被真实裁缺。';
    return { start: round1(start), end: round1(end), markerIds: [...markerIds], regionNames, reason };
  });
}

/** 逐时刻对“当前激活标记集合”求最紧构图；相邻采样状态突变即记为跳变。 */
function buildIdealCurve(ordered: MarkerGeometry[], width: number, height: number, limits: LensLimits, length: number): IdealPoint[] {
  const points: IdealPoint[] = [];
  let prev: LensState | null = null;
  for (let t = 0; t <= length + 1e-9; t += CURVE_DT) {
    const active = ordered.filter(g => t >= g.marker.start - 1e-9 && t <= g.marker.end + 1e-9);
    const pts = active.length ? active.flatMap(g => g.points) : ordered.flatMap(g => g.points);
    const frame = tightFrame(pts, width, height, limits, limits.margin);
    const jump = !!prev && (Math.abs(frame.f - prev.f) > 1.5 || Math.hypot(frame.cx - prev.cx, frame.cy - prev.cy) > 0.25);
    points.push({ t: round2(t), s: { f: frame.f, cx: frame.cx, cy: frame.cy }, jump });
    prev = frame;
  }
  return points;
}

/** 预演时按当前播放时刻求镜头状态与各标记完整度（供 Stage 覆盖层着色）。 */
export function evaluateAt(plan: LensTrajectory, geoms: MarkerGeometry[], time: number, width: number, height: number) {
  const state = sampleTrajectory(plan.keyframes, time);
  const status: Record<string, boolean> = {};
  const activeIds: string[] = [];
  for (const g of geoms) {
    const active = time >= g.marker.start - 1e-9 && time <= g.marker.end + 1e-9;
    const ok = markerCovered(g.points, state, width, height, plan.limits.margin);
    status[g.marker.id] = ok;
    if (active) activeIds.push(g.marker.id);
  }
  return { state, status, activeIds };
}

export function createVersion(name: string, plan: LensTrajectory): LensVersion {
  return { id: `lv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, name, savedAt: Date.now(), plan };
}

function round1(v: number) { return Math.round(v * 10) / 10; }
function round2(v: number) { return Math.round(v * 100) / 100; }
