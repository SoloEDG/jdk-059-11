import { AlertTriangle, Camera, CheckCircle2, Crosshair, History, Plus, RotateCcw, Save, X } from 'lucide-react';
import type { Artwork, Cue, Region } from '../../../shared/document';
import { reviseLensMarker, type LensLimits, type LensMarker, type LensVersion, type LensTrajectory, type LensViewMode } from '../model/lens';
import { LensChart } from './LensChart';
import { markerColor } from './LensTrackRow';

type Props = {
  limits: LensLimits;
  changeLimits: (patch: Partial<LensLimits>) => void;
  markers: LensMarker[];
  regions: Region[];
  cues: Cue[];
  artworks: Artwork[];
  selectedMarkerId: string | null;
  chooseMarker: (id: string) => void;
  addMarker: () => void;
  editMarker: (marker: LensMarker) => void;
  removeMarker: (id: string) => void;
  mode: LensViewMode;
  setMode: (mode: LensViewMode) => void;
  plan: LensTrajectory;
  time: number;
  seek: (t: number) => void;
  locateFailure: (start: number, end: number) => void;
  reverify: () => void;
  versions: LensVersion[];
  replayVersionId: string | null;
  saveVersion: () => void;
  replayVersion: (id: string | null) => void;
};

const limitFields: Array<{ key: keyof LensLimits; label: string; min: number; max: number; step: number; unit: string; integer?: boolean }> = [
  { key: 'fMin', label: '焦段下限', min: 18, max: 80, step: 1, unit: 'mm', integer: true },
  { key: 'fMax', label: '焦段上限', min: 40, max: 140, step: 1, unit: 'mm', integer: true },
  { key: 'zoomSpeed', label: '变焦速度', min: 2, max: 80, step: 1, unit: 'mm/s', integer: true },
  { key: 'panSpeed', label: '平移速度', min: 0.2, max: 10, step: 0.1, unit: 'u/s' },
  { key: 'stable', label: '最短稳定', min: 0, max: 4, step: 0.1, unit: 's' },
  { key: 'margin', label: '安全边距', min: 0, max: 12, step: 0.5, unit: '%' },
];

const kindLabel: Record<string, string> = { open: '开场推近', shot: '镜头到位', hold: '稳定停留', end: '段末' };

export function LensPanel(props: Props) {
  const { limits, changeLimits, markers, regions, cues, artworks, selectedMarkerId, chooseMarker, addMarker, editMarker, removeMarker,
    mode, setMode, plan, time, seek, locateFailure, reverify, versions, replayVersionId, saveVersion, replayVersion } = props;
  const replaying = replayVersionId !== null;
  const replayName = versions.find(v => v.id === replayVersionId)?.name;
  const failCount = plan.failures.length;

  return <section className="panel lens-panel" aria-labelledby="lens-heading">
    <div className="section-heading">
      <h2 id="lens-heading">变焦偏移镜头</h2>
      <Camera size={17} aria-hidden="true" />
    </div>

    <div className="lens-mode-switch" role="group" aria-label="舞台视图模式">
      <button className={mode === 'overview' ? 'active' : ''} aria-pressed={mode === 'overview'} onClick={() => setMode('overview')}>总览 · 边界</button>
      <button className={mode === 'lens' ? 'active' : ''} aria-pressed={mode === 'lens'} onClick={() => setMode('lens')}>镜头预演 · 裁切</button>
    </div>

    {replaying && <div className="lens-replay-banner" role="status">
      <History size={13} />
      <span>回放旧方案：{replayName}</span>
      <button className="icon" aria-label="返回当前规划" onClick={() => replayVersion(null)}><RotateCcw size={13} /></button>
    </div>}

    <div className="lens-limits">
      {limitFields.map(field => {
        const raw = limits[field.key];
        const value = field.key === 'margin' ? Math.round(raw * 100) : raw;
        const display = field.key === 'margin' ? value + '%' : field.integer ? Math.round(value) + field.unit : value.toFixed(1) + field.unit;
        return <label key={field.key} className="range-field lens-limit">
          <span>{field.label}</span>
          <output>{display}</output>
          <input type="range" aria-label={field.label} min={field.min} max={field.max} step={field.step} value={value}
            onChange={event => {
              const num = Number(event.target.value);
              changeLimits({ [field.key]: field.key === 'margin' ? num / 100 : num } as Partial<LensLimits>);
            }} />
        </label>;
      })}
    </div>

    <div className="lens-markers">
      <div className="lens-subhead">
        <span>标记区 · 须完整入镜</span>
        <button className="subtle lens-add" onClick={addMarker}><Plus size={13} />标记</button>
      </div>
      <div className="lens-marker-list">
        {markers.map((m, index) => {
          const region = regions.find(r => r.id === m.regionId);
          const selected = selectedMarkerId === m.id;
          const linked = cues.filter(cue => cue.regionId === m.regionId);
          const cueTitle = linked.map(cue => {
            const material = artworks.find(item => item.id === cue.artworkId)?.name ?? cue.artworkId;
            return `${cue.start.toFixed(1)}–${cue.end.toFixed(1)}s ${material}`;
          }).join('；');
          return <div key={m.id} className={'lens-marker-row' + (selected ? ' selected' : '')}
            style={{ '--marker-ink': markerColor(index) } as React.CSSProperties}
            onClick={() => chooseMarker(m.id)}>
            <div className="lens-marker-pick">
              <i className="lens-dot" />
              <select aria-label={'标记区域 ' + (region?.name ?? m.regionId)} value={m.regionId}
                onFocus={() => chooseMarker(m.id)}
                onChange={event => { chooseMarker(m.id); editMarker({ ...m, regionId: event.target.value }); }}>
                {regions.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </div>
            <div className="lens-marker-times" onClick={event => event.stopPropagation()}>
              <label>起<input type="number" step="0.1" min={0} max={17.8} value={m.start}
                onChange={event => editMarker(reviseLensMarker(m, 'start', event.currentTarget.valueAsNumber))} /></label>
              <label>止<input type="number" step="0.1" min={0.2} max={18} value={m.end}
                onChange={event => editMarker(reviseLensMarker(m, 'end', event.currentTarget.valueAsNumber))} /></label>
              <button className="icon lens-remove" aria-label="移除标记" onClick={() => removeMarker(m.id)}><X size={13} /></button>
            </div>
            <div className="lens-cue-link" title={cueTitle || '该区域暂无时间轴提示'}>
              {linked.length ? <>关联时间轴提示 <strong>{linked.length}</strong> 条 · 移动区域后随几何重新核验</> : '该区域暂无提示'}
            </div>
          </div>;
        })}
        {markers.length === 0 && <p className="lens-empty">还没有标记区，点击「标记」指定需要完整保留的纹样。</p>}
      </div>
    </div>

    <div className="lens-chart-wrap">
      <div className="lens-chart-legend">
        <span><i className="lg-solid" />可执行轨迹</span>
        <span><i className="lg-dash" />逐时最优(跳变)</span>
        <span><i className="lg-fail" />失败区间</span>
      </div>
      <LensChart plan={plan} time={time} onSeek={seek} />
    </div>

    <div className={'lens-verdict ' + (failCount ? 'bad' : 'ok')}>
      {failCount === 0
        ? <p className="lens-verdict-line"><CheckCircle2 size={15} />当前约束下所有标记在时间窗内可完整保全。</p>
        : <>
          <p className="lens-verdict-line"><AlertTriangle size={15} />最小失败区间 {failCount} 段 · 合计 {plan.stats.failedSeconds.toFixed(1)}s</p>
          <ul className="lens-fail-list">
            {plan.failures.map((f, i) => <li key={i}>
              <button onClick={() => locateFailure(f.start, f.end)} title="定位到失败区间并进入镜头预演">
                <Crosshair size={12} />
                <strong>{f.start.toFixed(1)}–{f.end.toFixed(1)}s</strong>
                <span>{f.regionNames.join('、')}</span>
              </button>
              <p>{f.reason}</p>
            </li>)}
          </ul>
        </>}
      <button className="subtle lens-reverify" onClick={reverify}><RotateCcw size={13} />移动区域后重新核验</button>
    </div>

    <div className="lens-strategy">
      <div className="lens-subhead"><span>三种取镜策略对照</span></div>
      <dl>
        <div><dt>逐时刻最小误差</dt><dd className="bad-text">{plan.stats.idealJumps} 次跳变 · 镜头无法执行</dd></div>
        <div><dt>全时段交集</dt><dd>{plan.intersection.f.toFixed(0)}mm 固定 · 无转场</dd></div>
        <div><dt>约束轨迹（采用）</dt><dd className="ok-text">{plan.stats.keyframeMoves} 段运动 · 失败 {plan.stats.failedSeconds.toFixed(1)}s</dd></div>
      </dl>
    </div>

    <details className="lens-keyframes">
      <summary>可执行关键帧（{plan.keyframes.length}）</summary>
      <div className="lens-kf-table">
        {plan.keyframes.map((k, i) => <button key={i} className="lens-kf-row" onClick={() => seek(k.t)} title={'跳转到 ' + k.t.toFixed(1) + 's'}>
          <span className="kf-t">{k.t.toFixed(1)}s</span>
          <span className="kf-kind">{kindLabel[k.kind] ?? k.kind}</span>
          <span>{k.s.f.toFixed(0)}mm</span>
          <span>x{k.s.cx.toFixed(1)}</span>
          <span>y{k.s.cy.toFixed(1)}</span>
        </button>)}
      </div>
    </details>

    <div className="lens-versions">
      <div className="lens-subhead">
        <span><History size={13} />方案回放</span>
        <button className="subtle lens-add" onClick={saveVersion}><Save size={13} />保存当前</button>
      </div>
      <ul className="lens-version-list">
        {versions.map(v => {
          const active = replayVersionId === v.id;
          return <li key={v.id} className={active ? 'active' : ''}>
            <button className="lens-version-item" onClick={() => replayVersion(active ? null : v.id)} aria-pressed={active}>
              <span className="lv-name">{v.name}</span>
              <span className="lv-meta">{new Date(v.savedAt).toLocaleTimeString('zh-CN', { hour12: false })} · 失败 {v.plan.stats.failedSeconds.toFixed(1)}s</span>
              <span className="lv-action">{active ? '回放中 · 点按返回' : '回放位置'}</span>
            </button>
          </li>;
        })}
      </ul>
    </div>
  </section>;
}
