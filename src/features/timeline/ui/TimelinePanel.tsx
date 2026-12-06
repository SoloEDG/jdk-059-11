import { Pause, Play, Plus, SkipBack, X } from 'lucide-react';
import { SHOW_LENGTH } from '../../../shared/document';
import type { Artwork,Cue,Region } from '../../../shared/document';
import { arrangeLanes } from '../lib/evaluate';
import { reviseCue } from '../model/cues';
import { LensTrackRow } from '../../lens/ui/LensTrackRow';
import type { LensTrajectory } from '../../lens/model/lens';

export type LensTrackProps = {
  plan: LensTrajectory;
  regions: Region[];
  selectedMarkerId?: string | null;
  chooseMarker?: (id: string) => void;
};

export function TimelinePanel({time,playing,seek,toggle,cues,regions,artworks,selected,choose,add,edit,remove,canAdd,lensTrack}:{
  time:number;playing:boolean;seek:(value:number)=>void;toggle:()=>void;cues:Cue[];regions:Region[];artworks:Artwork[];
  selected:string;choose:(cue:Cue)=>void;add:()=>void;edit:(cue:Cue)=>void;remove:(cue:Cue)=>void;canAdd:boolean;
  lensTrack?: LensTrackProps;
}) {
  const current=cues.find(cue=>cue.id===selected);
  const rows=[
    {name:'主面', test:(region:Region)=>['wall','frieze'].includes(region.surfaceId)},
    {name:'高窗', test:(region:Region)=>region.surfaceId.startsWith('window')},
    {name:'柱与门', test:(region:Region)=>region.surfaceId.startsWith('column')||region.surfaceId==='door'},
  ];
  return <section className="panel timeline" aria-labelledby="timeline-heading">
    <div className="section-heading"><h2 id="timeline-heading">演出时间轴</h2>
      <div className="timeline-actions">
        <button className="icon" aria-label="回到开场" onClick={()=>seek(0)}><SkipBack size={16}/></button>
        <button className="filled transport" aria-label={playing?'暂停演出':'播放演出'} onClick={toggle}>
          {playing?<Pause size={16}/>:<Play size={16}/>}
        </button>
        <output aria-label="演出时间" className="timecode">{time.toFixed(1)}s <span>/ {SHOW_LENGTH}s</span></output>
        <button className="subtle" onClick={add} disabled={!canAdd}><Plus size={15}/>插入提示</button>
      </div>
    </div>
    <div className="track-grid">
      <label className="track-label" htmlFor="playhead">播放头</label>
      <div className="time-ruler"><span>0s</span><span>6s</span><span>12s</span><span>18s</span>
        <input id="playhead" type="range" min="0" max={SHOW_LENGTH} step=".05" value={time} onChange={event=>seek(Number(event.target.value))}/>
      </div>
      {rows.map(row=>{
        const laneLayout = arrangeLanes(cues.filter(cue=>regions.some(region=>region.id===cue.regionId&&row.test(region))));
        return <div className="track-line" key={row.name}>
        <span className="track-label">{row.name}</span>
        <div className="track" style={{'--lanes':laneLayout.count} as React.CSSProperties}>
          {laneLayout.intervals.map(({cue,lane})=>{
            const material=artworks.find(item=>item.id===cue.artworkId);
            const region=regions.find(item=>item.id===cue.regionId);
            return <button key={cue.id} className="cue" style={{
              left:(cue.start/SHOW_LENGTH*100)+'%',width:((cue.end-cue.start)/SHOW_LENGTH*100)+'%',
              '--cue-ink':material?.ink,'--lane':lane,
            } as React.CSSProperties} aria-label={region?.name+' · '+material?.name+' · '+cue.start.toFixed(1)+'s'}
              aria-pressed={selected===cue.id} onClick={()=>choose(cue)}>{material?.name}</button>;
          })}
          <i className="playhead" style={{left:(time/SHOW_LENGTH*100)+'%'}} />
        </div>
      </div>})}
      {lensTrack && <LensTrackRow plan={lensTrack.plan} regions={lensTrack.regions} time={time}
        selectedMarkerId={lensTrack.selectedMarkerId ?? undefined} onSeek={seek} onChooseMarker={lensTrack.chooseMarker} />}
    </div>
    {current&&<div className="cue-fields">
      <strong>{artworks.find(item=>item.id===current.artworkId)?.name}</strong>
      {([['start','起点'],['end','终点'],['fade','渐变']] as const).map(([key,label])=><label key={key}>
        {label}<input aria-label={'提示'+label} type="number" step=".1" min="0" max={SHOW_LENGTH} value={current[key]}
          onChange={event=>edit(reviseCue(current,key,event.currentTarget.valueAsNumber))}/>
      </label>)}
      <button className="icon" aria-label="移除提示" onClick={()=>remove(current)}><X size={16}/></button>
    </div>}
  </section>;
}
