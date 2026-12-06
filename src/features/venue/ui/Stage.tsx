import { useLayoutEffect, useRef, useState } from 'react';
import type { Region,RenderLayer,Surface,Venue } from '../../../shared/document';
import { buildCamera, hitFace } from '../lib/camera';
import type { PaintedFace } from '../lib/camera';
import { paintScene } from '../lib/paintScene';
import { buildLensCamera } from '../../lens/lib/lensCamera';
import { evaluateAt, resolveMarkerGeometry, sampleTrajectory } from '../../lens/lib/planner';
import { paintLensOverlay } from '../../lens/ui/lensOverlay';
import type { LensMarker, LensTrajectory, LensViewMode } from '../../lens/model/lens';

export function Stage({surfaces,view,layers,ambient,selected,mapped,onSelect,playing,
  time,lensMode,onLensModeChange,plan,lensMarkers,regions,onSize}:{
  surfaces:Surface[];view:Venue;layers:RenderLayer[];ambient:number;selected:string;mapped?:Region;
  onSelect:(id:string)=>void;playing:boolean;
  time:number;lensMode:LensViewMode;onLensModeChange:(mode:LensViewMode)=>void;
  plan:LensTrajectory;lensMarkers:LensMarker[];regions:Region[];onSize?:(w:number,h:number)=>void;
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
      const w=Math.round(rect.width),h=Math.round(rect.height);
      setSize(prev=>prev.w===w&&prev.h===h?prev:{w,h});
      onSize?.(w,h);
    });
    resize.observe(el);
    return ()=>resize.disconnect();
  },[onSize]);
  const lensState=sampleTrajectory(plan.keyframes,time);
  useLayoutEffect(()=>{
    const el=canvas.current,ctx=el?.getContext('2d');
    if(!el||!ctx||size.w===0||size.h===0) return;
    const scale=Math.min(2,devicePixelRatio||1);
    const width=Math.round(size.w*scale),height=Math.round(size.h*scale);
    if(el.width!==width||el.height!==height){ el.width=width;el.height=height; }
    ctx.setTransform(scale,0,0,scale,0,0);
    texture.current??=document.createElement('canvas');
    projection.current??=document.createElement('canvas');
    const audience=buildCamera(view,size.w,size.h);
    const lens=buildLensCamera(lensState,size.w,size.h);
    const camera=lensMode==='lens'?lens:audience;
    faces.current=paintScene(ctx,size.w,size.h,surfaces,view,layers,ambient,selected,texture.current,projection.current,mapped,camera);
    const geoms=resolveMarkerGeometry(lensMarkers,regions);
    const evaluated=evaluateAt(plan,geoms,time,size.w,size.h);
    const failureNames=[...new Set(geoms.filter(g=>{
      const m=g.marker;return time>=m.start-1e-9&&time<=m.end+1e-9&&!evaluated.status[m.id];
    }).map(g=>g.name))];
    paintLensOverlay(ctx,size.w,size.h,{
      mode:lensMode,audience,lens,state:evaluated.state,aspect:size.w/size.h,
      markers:geoms.map(g=>({id:g.marker.id,name:g.name,points:g.points,ok:evaluated.status[g.marker.id]??true,
        active:time>=g.marker.start-1e-9&&time<=g.marker.end+1e-9})),
      failureActive:failureNames.length>0, failureNames,
    });
  },[surfaces,view,layers,ambient,selected,mapped,size,time,lensMode,plan,lensMarkers,regions,lensState]);
  return <section className="stage" aria-label="立面预演">
    <div className="stage-label"><span><i />{playing?'演出中':'预演 · 暂停'}</span>
      <span className="stage-label-right">
        <span className="stage-view-readout">{lensMode==='lens'?`镜头 ${lensState.f.toFixed(0)}mm`:`观众 ${view.angle}°`}</span>
        <span className="stage-mode-switch" role="group" aria-label="预演视角">
          <button type="button" className={lensMode==='overview'?'on':''} aria-pressed={lensMode==='overview'} onClick={()=>onLensModeChange('overview')}>总览</button>
          <button type="button" className={lensMode==='lens'?'on':''} aria-pressed={lensMode==='lens'} onClick={()=>onLensModeChange('lens')}>镜头</button>
        </span>
      </span>
    </div>
    <canvas ref={canvas} aria-label="建筑投影画布" onPointerDown={event=>{
      const bounds=event.currentTarget.getBoundingClientRect();
      const hit=hitFace(faces.current,{x:event.clientX-bounds.left,y:event.clientY-bounds.top});
      if(hit?.receives) onSelect(hit.id);
    }}/>
    <div className="stage-note"><span>南侧广场</span><span>{lensMode==='lens'?'镜头预演 · 边界外为真实裁缺':'点选画面中的建筑结构'}</span></div>
  </section>;
}
