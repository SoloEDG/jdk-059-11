import type { Quad, Surface, Vector } from '../../../shared/document';

export function face(x: number, y: number, w: number, h: number, z: number): Quad<Vector> {
  return [{ x, y, z }, { x: x+w, y, z }, { x: x+w, y: y+h, z }, { x, y: y+h, z }];
}

export function flank(x: number, y: number, h: number, from: number, to: number): Quad<Vector> {
  return [{ x, y, z: from }, { x, y, z: to }, { x, y: y+h, z: to }, { x, y: y+h, z: from }];
}

export function boxTrim(id: string, x: number, y: number, width: number, height: number, back: number, front: number, movableBlock=false): Surface[] {
  return [
    { id: id+'-left', name: '左侧面', kind: 'trim', corners: flank(x,y,height,back,front), receives: false, movableBlock },
    { id: id+'-right', name: '右侧面', kind: 'trim', corners: flank(x+width,y,height,front,back), receives: false, movableBlock },
    { id: id+'-top', name: '上侧面', kind: 'trim', corners: [
      { x,y,z:back }, { x:x+width,y,z:back }, { x:x+width,y,z:front }, { x,y,z:front },
    ], receives: false, movableBlock },
  ];
}
