import type { Point, Vector } from '../../../shared/document';
import type { CameraRig } from '../../venue/lib/camera';
import { lensFrameCorners } from '../lib/lensCamera';
import type { LensState, LensViewMode } from '../model/lens';

export type OverlayMarker = {
  id: string;
  name: string;
  points: readonly Vector[];
  /** 当前时刻镜头是否完整容纳该标记 */
  ok: boolean;
  /** 是否处于该标记的时间窗内 */
  active: boolean;
};

const OK_COLOR = '#8fdcae';
const BAD_COLOR = '#ff6f5e';
const LENS_COLOR = '#ffd29a';

function tracePath(ctx: CanvasRenderingContext2D, pts: Point[]) {
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
}

function pill(ctx: CanvasRenderingContext2D, x: number, y: number, text: string, color: string, align: 'left' | 'center' = 'left') {
  ctx.save();
  ctx.font = '600 10px "PingFang SC","Microsoft YaHei",sans-serif';
  const padX = 6, h = 17;
  const w = ctx.measureText(text).width + padX * 2;
  let bx = x;
  if (align === 'center') bx = x - w / 2;
  bx = Math.max(4, Math.min(ctx.canvas.width / (ctx.getTransform().a || 1) - w - 4, bx));
  const by = Math.max(4, y - h - 4);
  ctx.fillStyle = 'rgba(20,18,22,.82)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  roundRect(ctx, bx, by, w, h, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, bx + padX, by + h / 2 + .5);
  ctx.restore();
  return { x: bx, y: by, w, h };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function cornerBrackets(ctx: CanvasRenderingContext2D, pts: Point[], color: string, len = 12) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  pts.forEach((p, i) => {
    const next = pts[(i + 1) % 4];
    const prev = pts[(i + 3) % 4];
    const dx1 = Math.sign(next.x - p.x), dy1 = Math.sign(next.y - p.y);
    const dx0 = Math.sign(prev.x - p.x), dy0 = Math.sign(prev.y - p.y);
    ctx.beginPath();
    ctx.moveTo(p.x + dx0 * len, p.y); ctx.lineTo(p.x, p.y); ctx.lineTo(p.x, p.y + dy1 * len);
    ctx.stroke();
    void dx1;
  });
  ctx.restore();
}

export function paintLensOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  args: {
    mode: LensViewMode;
    audience: CameraRig;
    lens: CameraRig;
    state: LensState;
    aspect: number;
    markers: OverlayMarker[];
    failureActive: boolean;
    failureNames: string[];
  },
) {
  const { mode, audience, lens, state, aspect, markers, failureActive, failureNames } = args;
  ctx.save();
  ctx.setLineDash([]);

  if (mode === 'overview') {
    // 镜头边界：镜头在幕面平面上的取景矩形，经观众相机投影到总览
    const framePts = lensFrameCorners(state, aspect).map(p => audience.project(p));
    tracePath(ctx, framePts);
    ctx.fillStyle = 'rgba(255,175,130,.055)';
    ctx.fill();
    ctx.setLineDash([7, 5]);
    ctx.strokeStyle = LENS_COLOR;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.setLineDash([]);
    cornerBrackets(ctx, framePts, LENS_COLOR, 11);
    const top = framePts[0];
    pill(ctx, top.x, top.y - 2, `镜头边界 · ${state.f.toFixed(0)}mm · 偏移 ${state.cx.toFixed(1)},${state.cy.toFixed(1)}`, LENS_COLOR);
  } else {
    // 镜头预演：画布边缘即真实镜头边界，绘制传感器框与限位警示
    const borderColor = failureActive ? BAD_COLOR : 'rgba(255,210,154,.55)';
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = failureActive ? 2.4 : 1.2;
    ctx.strokeRect(1, 1, width - 2, height - 2);
    const tick = 14;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (const [x, y, sx, sy] of [[0, 0, 1, 1], [width, 0, -1, 1], [width, height, -1, -1], [0, height, 1, -1]] as const) {
      ctx.moveTo(x + sx * tick, y); ctx.lineTo(x, y); ctx.lineTo(x, y + sy * tick);
    }
    ctx.stroke();
    if (failureActive) {
      pill(ctx, width / 2, height - 10, `窗缘限位 · ${failureNames.join('、')} 真实裁缺`, BAD_COLOR, 'center');
    } else {
      pill(ctx, 12, height - 10, `镜头 ${state.f.toFixed(0)}mm · 偏移 ${state.cx.toFixed(1)} / ${state.cy.toFixed(1)}`, LENS_COLOR);
    }
  }

  // 标记区轮廓与状态
  const rig = mode === 'lens' ? lens : audience;
  for (const marker of markers) {
    const pts = marker.points.map(p => rig.project(p));
    if (pts.length < 4) continue;
    const color = marker.ok ? OK_COLOR : BAD_COLOR;
    tracePath(ctx, pts);
    ctx.fillStyle = marker.ok ? 'rgba(143,220,174,.07)' : 'rgba(255,111,94,.14)';
    ctx.fill();
    ctx.save();
    ctx.setLineDash(marker.ok ? [5, 3] : [2, 3]);
    ctx.strokeStyle = color;
    ctx.lineWidth = marker.ok ? 1.6 : 2.2;
    ctx.stroke();
    ctx.restore();
    const cx = pts.reduce((s, p) => s + p.x, 0) / 4;
    const cy = pts.reduce((s, p) => s + p.y, 0) / 4;
    const label = marker.active ? `${marker.name} · ${marker.ok ? '完整' : '裁缺'}` : marker.name;
    pill(ctx, clampX(cx, width), clampY(cy, height), label, color, 'center');
  }
  ctx.restore();
}

function clampX(x: number, w: number) { return Math.max(70, Math.min(w - 70, x)); }
function clampY(y: number, h: number) { return Math.max(22, Math.min(h - 26, y)); }
