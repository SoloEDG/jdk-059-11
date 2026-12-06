import { useRef } from 'react';
import { ImagePlus } from 'lucide-react';
import type { Artwork } from '../../../shared/document';

export function MediaPanel({items,selected,select,importFile}: {
  items:Artwork[];selected:string;select:(id:string)=>void;importFile:(file:File)=>void;
}) {
  const input=useRef<HTMLInputElement>(null);
  return <section className="panel media-panel" aria-labelledby="media-heading">
    <div className="section-heading"><h2 id="media-heading">视觉素材</h2>
      <button className="subtle" onClick={()=>input.current?.click()}><ImagePlus size={15}/>导入图片</button>
      <input ref={input} aria-label="导入图片" hidden type="file" accept="image/*" onChange={event=>{
        const file=event.currentTarget.files?.[0];
        if(file) importFile(file);
        event.currentTarget.value='';
      }} />
    </div>
    <div className="media-list">{items.map(item=><button key={item.id} title={item.name}
      className="asset" aria-pressed={item.id===selected} onClick={()=>select(item.id)}>
      <span aria-hidden="true" className={'asset-art '+item.mode}
        style={{'--ink':item.ink,'--ground':item.ground} as React.CSSProperties}/>
      <span title={item.name}>{item.name}</span></button>)}</div>
  </section>;
}
