import type { Point, Quad, Surface, Vector, Venue } from '../../../shared/document';

export type PaintedFace = { surface: Surface; points: Quad<Point>; depth: number };
export type CameraRig = {
  project: (p: Vector) => Point;
  order: (surfaces: Surface[]) => PaintedFace[];
};

export function orderFaces(project: (p: Vector) => Point, surfaces: Surface[]): PaintedFace[] {
  return surfaces.map(surface=>{
      const points=surface.corners.map(project) as unknown as Quad<Point>;
      const depth=surface.corners.reduce((sum,p)=>sum+p.z,0)/4;
      return {surface,points,depth};
    }).filter(({points})=>{
      const [a,b,c]=points;
      return (b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x)>0;
    }).sort((a,b)=>a.depth-b.depth);
}

export function buildCamera(view:Venue,width:number,height:number):CameraRig {
  const yaw=view.angle*Math.PI/180, pitch=view.elevation*Math.PI/180;
  const cy=Math.cos(yaw), sy=Math.sin(yaw), cp=Math.cos(pitch), sp=Math.sin(pitch);
  const focal=Math.min(width*.93,height*1.48);
  function rotate(p:Vector) {
    const z=p.z*cy-p.x*sy;
    return {x:p.x*cy+p.z*sy,y:p.y*cp+z*sp,z:z*cp-p.y*sp};
  }
  function project(p:Vector):Point {
    const q=rotate(p);
    const scale=focal/(17.8-q.z);
    return { x:width*.5+q.x*scale, y:height*.47+q.y*scale };
  }
  return { project, order:(surfaces)=>orderFaces(project,surfaces) };
}

export function hitFace(faces:PaintedFace[],point:Point):Surface|undefined {
  for (const {surface,points} of faces.slice().reverse()) {
    const inside=points.every((a,i)=>{
      const b=points[(i+1)%4];
      return (b.x-a.x)*(point.y-a.y)-(b.y-a.y)*(point.x-a.x)>=0;
    });
    if(inside) return surface;
  }
}
