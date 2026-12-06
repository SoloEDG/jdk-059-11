import { useLayoutEffect, useRef, useState } from 'react';
import type { Region,RenderLayer,Surface,Venue } from '../../../shared/document';
import { hitFace } from '../lib/camera';
import type { PaintedFace } from '../lib/camera';
import { paintScene } from '../lib/paintScene';

export function Stage({surfaces,view,layers,ambient,selected,mapped,onSelect,playing}:{
  surfaces:Surface[];view:Venue;layers:RenderLayer[];ambient:number;selected:string;mapped?:Region;
  onSelect:(id:string)=>void;playing:boolean;
}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const texture=useRef<HTMLCanvasElement|null>(null);
  const projection=useRef<HTMLCanvasElement|null>(null);
  const faces=useRef<PaintedFace[]>([]);
  const [size,setSize]=useState({w:0,h:0});
  useLayoutEffect(()=>{
    if(!canvas.current) return;
    const el=canvas.current;
    const resize=new ResizeObserver(()=>{
      const rect=el.getBoundingClientRect();
      setSize({w:Math.round(rect.width),h:Math.round(rect.height)});
    });
    resize.observe(el);
    return ()=>resize.disconnect();
  },[]);
  useLayoutEffect(()=>{
    const el=canvas.current,ctx=el?.getContext('2d');
    if(!el||!ctx||size.w===0||size.h===0) return;
    const scale=Math.min(2,devicePixelRatio||1);
    const width=Math.round(size.w*scale),height=Math.round(size.h*scale);
    if(el.width!==width||el.height!==height){ el.width=width;el.height=height; }
    ctx.setTransform(scale,0,0,scale,0,0);
    texture.current??=document.createElement('canvas');
    projection.current??=document.createElement('canvas');
    faces.current=paintScene(ctx,size.w,size.h,surfaces,view,layers,ambient,selected,texture.current,projection.current,mapped);
  },[surfaces,view,layers,ambient,selected,mapped,size]);
  return <section className="stage" aria-label="立面预演">
    <div className="stage-label"><span><i />{playing?'演出中':'预演 · 暂停'}</span><span>观众 {view.angle}°</span></div>
    <canvas ref={canvas} aria-label="建筑投影画布" onPointerDown={event=>{
      const bounds=event.currentTarget.getBoundingClientRect();
      const hit=hitFace(faces.current,{x:event.clientX-bounds.left,y:event.clientY-bounds.top});
      if(hit?.receives) onSelect(hit.id);
    }}/>
    <div className="stage-note"><span>南侧广场</span><span>点选画面中的建筑结构</span></div>
  </section>;
}
