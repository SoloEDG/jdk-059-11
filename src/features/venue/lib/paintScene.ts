import type { RenderLayer, Surface, Venue } from '../../../shared/document';
import { clamp, surfacePoint } from '../../../shared/numeric';
import { regionFootprint } from '../../mapping';
import { paintArtwork } from '../../media';
import { buildCamera } from './camera';
import { trace, warpArtwork } from './textureMesh';

function exterior(ctx:CanvasRenderingContext2D,width:number,height:number,ambient:number) {
  const sky=ctx.createLinearGradient(0,0,0,height);
  sky.addColorStop(0,'#131420');
  sky.addColorStop(.75,'#292032');
  sky.addColorStop(1,'#16151d');
  ctx.fillStyle=sky;ctx.fillRect(0,0,width,height);
  for(let i=0;i<78;i++) {
    const x=(i*187.87+35)%width,y=(i*12.71+3)%(height*.63);
    ctx.fillStyle='rgba(255,226,198,'+(.07+i%6*.025)+')';
    ctx.fillRect(x,y,i%9<2?1.5:1,1);
  }
  ctx.fillStyle='#29232d';
  ctx.beginPath();
  ctx.moveTo(0,height*.75);ctx.lineTo(width,height*.72);ctx.lineTo(width,height);ctx.lineTo(0,height);ctx.fill();
  ctx.strokeStyle='rgba(189,159,145,'+(.16+ambient*.16)+')';
  ctx.lineWidth=1;
  for(let i=-7;i<=7;i++){
    ctx.beginPath();ctx.moveTo(width/2+i*width*.047,height*.72);ctx.lineTo(width/2+i*width*.16,height);ctx.stroke();
  }
  for(let i=0;i<5;i++){
    const y=height*(.76+i*i*.013);
    ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(width,y);ctx.stroke();
  }
}

export function paintScene(ctx:CanvasRenderingContext2D,width:number,height:number,surfaces:Surface[],view:Venue,
  layers:RenderLayer[],ambient:number,selected:string,texture:HTMLCanvasElement,
  projection:HTMLCanvasElement,mapped:RenderLayer['region']|undefined) {
  if (projection.width!==ctx.canvas.width||projection.height!==ctx.canvas.height) {
    projection.width=ctx.canvas.width;
    projection.height=ctx.canvas.height;
  }
  const projector=projection.getContext('2d');
  if (projector) projector.setTransform(ctx.getTransform());
  exterior(ctx,width,height,ambient);
  const camera=buildCamera(view,width,height);
  const faces=camera.order(surfaces);
  for (const { surface,points } of faces) {
    trace(ctx,points);
    const brightness=(surface.kind==='glass'?20:surface.kind==='trim'?30:surface.kind==='column'?40:45)+ambient*95;
    ctx.fillStyle='rgb('+Math.round(brightness*1.18)+','+Math.round(brightness*.94)+','+Math.round(brightness*.88+10)+')';
    ctx.fill();
    ctx.save();
    ctx.clip();
    const rowCount=surface.id==='wall'?14:surface.kind==='glass'?8:3;
    ctx.strokeStyle=surface.kind==='glass'?'#b9bdde29':'#b4968540';ctx.lineWidth=1;
    for (let i=1;i<rowCount;i++) {
      const a=camera.project(surfacePoint(surface.corners,0,i/rowCount));
      const b=camera.project(surfacePoint(surface.corners,1,i/rowCount));
      ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
    }
    for (const layer of layers) {
      if(layer.region.surfaceId!==surface.id||layer.gain<=.001||!projector) continue;
      const footprint=regionFootprint(surface,layer.region);
      const painted=footprint.map(camera.project);
      ctx.save();
      trace(ctx,painted);ctx.clip();
      paintArtwork(layer.artwork,layer.time,texture);
      ctx.globalAlpha=clamp(layer.gain*(1-.58*ambient),0,1);
      ctx.globalCompositeOperation='screen';
      projector.clearRect(0,0,width,height);
      warpArtwork(projector,texture,footprint,camera.project);
      ctx.drawImage(projection,0,0,width,height);
      ctx.restore();
    }
    ctx.restore();
    trace(ctx,points);
    ctx.strokeStyle='#a3827765';ctx.lineWidth=1;ctx.stroke();
    if (view.outlines && surface.receives) {
      ctx.setLineDash([4,3]);ctx.strokeStyle=surface.id===selected?'#fcb584':'#bcaebba8';
      ctx.lineWidth=surface.id===selected?1.6:1;
      ctx.stroke();ctx.setLineDash([]);
      if (mapped?.surfaceId===surface.id) {
        trace(ctx,regionFootprint(surface,mapped).map(camera.project));
        ctx.strokeStyle='#ffd29a';ctx.lineWidth=2;ctx.stroke();
      }
    }
  }
  return faces;
}
