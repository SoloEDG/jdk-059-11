import { Plus } from 'lucide-react';
import type { Region, Surface } from '../../../shared/document';
import { resizeRegion } from '../model/regions';

const fields = [['u','水平位置'],['v','垂直位置'],['width','区域宽度'],['height','区域高度'],['intensity','投影强度']] as const;

export function MappingPanel({ surface, regions, current, choose, add, edit }: {
  surface:Surface; regions:Region[]; current?:Region; choose:(id:string)=>void; add:()=>void; edit:(region:Region)=>void;
}) {
  return <section className="panel mapping-panel" aria-labelledby="mapping-heading">
    <div className="section-heading"><h2 id="mapping-heading">投影区域</h2><button className="subtle" onClick={add}><Plus size={15}/>添加区域</button></div>
    <label className="select-field">当前结构 <strong>{surface.name}</strong></label>
    <label className="select-field">编辑区域
      <select aria-label="编辑区域" value={current?.id??''} onChange={event=>choose(event.target.value)}>
        <option value="" disabled>暂无区域</option>
        {regions.map(region=><option key={region.id} value={region.id}>{region.name}</option>)}
      </select>
    </label>
    {current&&<div className="range-stack">{fields.map(([key,label])=><label className="range-field" key={key}>
      <span>{label}</span><output>{Math.round(current[key]*100)}%</output>
      <input type="range" min={key==='width'||key==='height'?5:0} max={key==='u'||key==='v'?95:100}
        aria-label={label} value={Math.round(current[key]*100)} onChange={event=>edit(resizeRegion(current,key,Number(event.target.value)/100))}/>
    </label>)}</div>}
  </section>;
}
