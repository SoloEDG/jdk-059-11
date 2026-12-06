import type { Region } from '../../../shared/document';
import type { LensTrajectory } from '../model/lens';

export const MARKER_COLORS = ['#ffaf82', '#83a6fc', '#8fdcae', '#e0a3ff', '#ffd166', '#7fe0e0'];

export function markerColor(index: number): string {
  return MARKER_COLORS[index % MARKER_COLORS.length];
}

function shortName(region?: Region, fallback?: string): string {
  if (region) return region.name;
  return (fallback ?? '标记').replace('light-', '高窗').replace('pillar-', '立柱').replace('wall-', '主墙·').replace('frieze-', '门楣·').replace('door-', '门洞·');
}

export function LensTrackRow({ plan, regions, time, selectedMarkerId, onSeek, onChooseMarker }: {
  plan: LensTrajectory;
  regions: Region[];
  time: number;
  selectedMarkerId?: string | null;
  onSeek: (t: number) => void;
  onChooseMarker?: (id: string) => void;
}) {
  const T = plan.length || 18;
  function trackClick(event: React.MouseEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    onSeek(Math.max(0, Math.min(T, ((event.clientX - rect.left) / rect.width) * T)));
  }
  return <>
    <span className="track-label">镜头</span>
    <div className="track lens-track" onClick={trackClick} role="group" aria-label="镜头轨迹时间轨">
      {plan.failures.map((f, i) => <div key={'lf' + i} className="lens-fail-band"
        style={{ left: (f.start / T * 100) + '%', width: Math.max(0.6, (f.end - f.start) / T * 100) + '%' }}
        title={'最小失败区间 ' + f.start.toFixed(1) + '–' + f.end.toFixed(1) + 's：' + f.regionNames.join('、')} />)}
      {plan.markers.map((m, i) => {
        const color = markerColor(i);
        const region = regions.find(r => r.id === m.regionId);
        const active = time >= m.start && time <= m.end;
        return <button key={m.id} className={'lens-marker-bar' + (selectedMarkerId === m.id ? ' selected' : '') + (active ? ' live' : '')}
          style={{ left: (m.start / T * 100) + '%', width: Math.max(1.2, (m.end - m.start) / T * 100) + '%', '--marker-ink': color } as React.CSSProperties}
          aria-label={'镜头标记 ' + shortName(region, m.regionId) + ' ' + m.start.toFixed(1) + '–' + m.end.toFixed(1) + 's'}
          onClick={event => { event.stopPropagation(); onSeek(m.start); onChooseMarker?.(m.id); }}>
          <span>{shortName(region, m.regionId)}</span>
        </button>;
      })}
      {plan.keyframes.filter(k => k.kind === 'shot' || k.kind === 'open').map((k, i) =>
        <i key={'kf' + i} className="lens-kf-tick" style={{ left: (k.t / T * 100) + '%' }} title={'关键帧 ' + k.t.toFixed(1) + 's · ' + k.s.f.toFixed(0) + 'mm'} />)}
      <i className="playhead" style={{ left: (time / T * 100) + '%' }} />
    </div>
  </>;
}
