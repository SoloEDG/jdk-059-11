import { useRef } from 'react';
import { SHOW_LENGTH } from '../../../shared/document';
import type { LensTrajectory } from '../model/lens';

const W = 300;
const ML = 30;
const MR = 8;
const PW = W - ML - MR;
const F_TOP = 12;
const F_H = 46;
const P_TOP = 78;
const P_H = 46;
const AXIS_Y = 138;

export function LensChart({ plan, time, onSeek }: { plan: LensTrajectory; time: number; onSeek: (t: number) => void }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const T = plan.length || SHOW_LENGTH;
  const x = (t: number) => ML + (clamp(t, 0, T) / T) * PW;
  const fy = (f: number) => F_TOP + ((plan.limits.fMax - f) / Math.max(1, plan.limits.fMax - plan.limits.fMin)) * F_H;

  const cxValues = plan.keyframes.map(k => k.s.cx).concat(plan.ideal.map(p => p.s.cx));
  const cxMin = Math.min(-1, ...cxValues) - 0.6;
  const cxMax = Math.max(1, ...cxValues) + 0.6;
  const py = (cxv: number) => P_TOP + ((cxMax - cxv) / Math.max(0.01, cxMax - cxMin)) * P_H;

  const focalPath = plan.keyframes.map((k, i) => `${i === 0 ? 'M' : 'L'}${x(k.t).toFixed(1)},${fy(k.s.f).toFixed(1)}`).join(' ');
  const panPath = plan.keyframes.map((k, i) => `${i === 0 ? 'M' : 'L'}${x(k.t).toFixed(1)},${py(k.s.cx).toFixed(1)}`).join(' ');
  const idealFocal = plan.ideal.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.t).toFixed(1)},${fy(p.s.f).toFixed(1)}`).join(' ');
  const idealPan = plan.ideal.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.t).toFixed(1)},${py(p.s.cx).toFixed(1)}`).join(' ');
  const jumpPoints = plan.ideal.filter(p => p.jump);
  const playX = x(time);

  function seekFromEvent(event: React.MouseEvent<SVGSVGElement>) {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const vx = ((event.clientX - rect.left) / rect.width) * W;
    onSeek(clamp(((vx - ML) / PW) * T, 0, T));
  }

  return <svg ref={svgRef} className="lens-chart" viewBox={`0 0 ${W} ${AXIS_Y + 18}`} role="img"
    aria-label="变焦偏移轨迹图：实线为可执行轨迹，虚线为逐时刻最优（会跳变），红色阴影为失败区间"
    onClick={seekFromEvent}>
    {plan.failures.map((f, i) => <g key={'fail' + i}>
      <rect x={x(f.start)} y={F_TOP - 2} width={Math.max(1.5, x(f.end) - x(f.start))} height={F_H + 4} className="chart-fail"/>
      <rect x={x(f.start)} y={P_TOP - 2} width={Math.max(1.5, x(f.end) - x(f.start))} height={P_H + 4} className="chart-fail"/>
    </g>)}
    {[0, 6, 12, 18].map(t => <g key={'gx' + t}>
      <line x1={x(t)} y1={F_TOP} x2={x(t)} y2={AXIS_Y} className="chart-grid"/>
      <text x={x(t)} y={AXIS_Y + 11} textAnchor="middle" className="chart-axis">{t}s</text>
    </g>)}
    <line x1={ML} y1={F_TOP + F_H} x2={W - MR} y2={F_TOP + F_H} className="chart-axis-line"/>
    <line x1={ML} y1={P_TOP + P_H} x2={W - MR} y2={P_TOP + P_H} className="chart-axis-line"/>
    <text x={ML - 4} y={F_TOP + 8} textAnchor="end" className="chart-axis">{plan.limits.fMax}</text>
    <text x={ML - 4} y={F_TOP + F_H - 2} textAnchor="end" className="chart-axis">{plan.limits.fMin}</text>
    <text x={ML - 4} y={P_TOP + 8} textAnchor="end" className="chart-axis">{cxMax.toFixed(0)}</text>
    <text x={ML - 4} y={P_TOP + P_H - 2} textAnchor="end" className="chart-axis">{cxMin.toFixed(0)}</text>
    <text x={4} y={F_TOP + F_H / 2} className="chart-title">焦段</text>
    <text x={4} y={P_TOP + P_H / 2} className="chart-title">偏移</text>
    <path d={idealFocal} className="chart-ideal"/>
    <path d={idealPan} className="chart-ideal"/>
    {jumpPoints.map((p, i) => <circle key={'j' + i} cx={x(p.t)} cy={fy(p.s.f)} r={2.4} className="chart-jump"/>)}
    <path d={focalPath} className="chart-focal"/>
    <path d={panPath} className="chart-pan"/>
    {plan.keyframes.filter(k => k.kind === 'shot' || k.kind === 'open').map((k, i) =>
      <circle key={'kf' + i} cx={x(k.t)} cy={fy(k.s.f)} r={2.6} className="chart-kf"/>)}
    <line x1={playX} y1={F_TOP - 4} x2={playX} y2={P_TOP + P_H + 2} className="chart-play"/>
    <circle cx={playX} cy={fy(sampleF(plan, time))} r={3.2} className="chart-play-dot"/>
  </svg>;
}

function sampleF(plan: LensTrajectory, time: number): number {
  const kfs = plan.keyframes;
  if (time <= kfs[0].t) return kfs[0].s.f;
  for (let i = 0; i < kfs.length - 1; i++) {
    const a = kfs[i], b = kfs[i + 1];
    if (time >= a.t && time <= b.t) {
      const u = b.t === a.t ? 1 : (time - a.t) / (b.t - a.t);
      return a.s.f + (b.s.f - a.s.f) * u;
    }
  }
  return kfs[kfs.length - 1].s.f;
}

function clamp(v: number, lo: number, hi: number) { return Math.max(lo, Math.min(hi, v)); }
