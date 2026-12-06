import { Eye, Scan } from 'lucide-react';
import type { Venue } from '../../../shared/document';
import { changeView, initialView } from '../model/view';

export function VenuePanel({view,shownLight,setView}:{view:Venue;shownLight:number;setView:(view:Venue)=>void}) {
  return <section className="panel venue-panel" aria-labelledby="venue-heading">
    <div className="section-heading"><h2 id="venue-heading">现场模拟</h2><Eye size={17}/></div>
    <div className="range-stack">
      {([['angle','观众方位',-49,49,'°'],['elevation','观看俯仰',-12,25,'°'],['ambient','环境灯',0,100,'%']] as const).map(([key,label,min,max,suffix])=>{
        const value=key==='ambient'?Math.round(view.ambient*100):view[key];
        return <label key={key} className="range-field"><span>{label}</span>
          <output>{value}{suffix}</output>
          <input aria-label={label} type="range" min={min} max={max} value={value}
            onChange={event=>setView(changeView(view,key,Number(event.target.value)/(key==='ambient'?100:1)))}/>
        </label>;
      })}
    </div>
    <div className="toggle-list">
      <label><input type="checkbox" checked={view.blocker} onChange={event=>setView({...view,blocker:event.target.checked})}/>临时挡板</label>
      <label><input type="checkbox" checked={view.outlines} onChange={event=>setView({...view,outlines:event.target.checked})}/>显示结构轮廓</label>
    </div>
    <div className="venue-foot"><span>现场总光 <strong>{Math.round(shownLight*100)}%</strong></span>
      <button className="subtle" onClick={()=>setView(initialView)}><Scan size={15}/>重置机位</button></div>
  </section>;
}
