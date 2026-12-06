import type { Point, Quad, Vector } from '../../../shared/document';
import { surfacePoint } from '../../../shared/numeric';

export function trace(ctx:CanvasRenderingContext2D, polygon:readonly Point[]) {
  ctx.beginPath();
  polygon.forEach((p,i)=>i===0?ctx.moveTo(p.x,p.y):ctx.lineTo(p.x,p.y));
  ctx.closePath();
}

function triangle(ctx:CanvasRenderingContext2D, image:HTMLCanvasElement, source:readonly Point[], target:readonly Point[]) {
  const [s0,s1,s2]=source, [p0,p1,p2]=target;
  const a=s1.x-s0.x, b=s2.x-s0.x, c=s1.y-s0.y, d=s2.y-s0.y;
  const ux=p1.x-p0.x, vx=p2.x-p0.x, uy=p1.y-p0.y, vy=p2.y-p0.y;
  const q=a*d-b*c;
  const m11=(ux*d-vx*c)/q, m12=(vx*a-ux*b)/q;
  const m21=(uy*d-vy*c)/q, m22=(vy*a-uy*b)/q;
  const center={x:(p0.x+p1.x+p2.x)/3,y:(p0.y+p1.y+p2.y)/3};
  ctx.save();
  trace(ctx,target.map(p=>{
    const distance=Math.hypot(p.x-center.x,p.y-center.y);
    const scale=distance>0?(distance+.6)/distance:1;
    return {x:center.x+(p.x-center.x)*scale,y:center.y+(p.y-center.y)*scale};
  }));
  ctx.clip();
  ctx.transform(m11,m21,m12,m22,p0.x-m11*s0.x-m12*s0.y,p0.y-m21*s0.x-m22*s0.y);
  ctx.drawImage(image,0,0);
  ctx.restore();
}

export function warpArtwork(ctx:CanvasRenderingContext2D,image:HTMLCanvasElement,footprint:Quad<Vector>,project:(p:Vector)=>Point) {
  const vertex = (u:number,v:number)=>({source:{x:u*image.width,y:v*image.height},target:project(surfacePoint(footprint,u,v))});
  const columns=4,rows=3;
  for(let y=0;y<rows;y++) for(let x=0;x<columns;x++) {
    const a=vertex(x/columns,y/rows),b=vertex((x+1)/columns,y/rows),c=vertex((x+1)/columns,(y+1)/rows),d=vertex(x/columns,(y+1)/rows);
    for (const vertices of [[a,b,c],[a,c,d]]) {
      triangle(ctx,image,vertices.map(item=>item.source),vertices.map(item=>item.target));
    }
  }
}
