import { Columns3, Frame, Landmark, PanelTop } from 'lucide-react';
import { facade } from '../model/building';

const glyphs = { stone: Landmark, glass: Frame, column: Columns3, trim: PanelTop };

export function FacadePanel({ selected, select }: {selected: string; select: (id: string) => void}) {
  return <section className="panel facade-panel" aria-labelledby="facade-heading">
    <div className="section-heading"><h2 id="facade-heading">建筑立面</h2><span>剧场 · 南立面</span></div>
    <ul className="facade-list">{facade.filter(face=>face.receives).map(face=>{
      const Icon = glyphs[face.kind];
      return <li key={face.id}><button className="face-row" aria-pressed={selected===face.id}
        onClick={()=>select(face.id)}><Icon size={15} /><span>{face.name}</span><i /></button></li>;
    })}</ul>
  </section>;
}
