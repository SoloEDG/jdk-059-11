import type { Rect, Region, Surface } from '../../../shared/document';
import { clamp } from '../../../shared/numeric';

export const initialRegions: Region[] = [
  { id:'frieze-pattern', surfaceId:'frieze', name:'门楣 · 流纹', u:0.02,v:0.08,width:.96,height:.84,intensity:.84 },
  { id:'wall-pattern', surfaceId:'wall', name:'主墙 · 星潮', u:.06,v:.22,width:.88,height:.69,intensity:.81 },
  { id:'door-pattern', surfaceId:'door', name:'门洞 · 余光', u:.12,v:.06,width:.76,height:.85,intensity:.95 },
  ...[1,2,3,4,5].map(n=>({ id:'light-'+n, surfaceId:'window-'+n, name:'高窗 '+n+' · 光栅',u:.07,v:.04,width:.86,height:.91,intensity:.94 })),
  ...[1,2].map(n=>({ id:'pillar-'+n, surfaceId:'column-'+n, name:'立柱 '+n+' · 金线',u:.26,v:.02,width:.48,height:.96,intensity:.69 })),
];

export function newRegion(surface: Surface): Region {
  return { id: crypto.randomUUID(), surfaceId:surface.id, name:surface.name+' · 新区域',
    u:.1,v:.1,width:.8,height:.8,intensity:.9 };
}

export function resizeRegion(region: Region, key: keyof Rect | 'intensity', value: number): Region {
  const next = { ...region, [key]:value };
  next.u = clamp(next.u,0,.95);
  next.v = clamp(next.v,0,.95);
  next.width = clamp(next.width,.05,1-next.u);
  next.height = clamp(next.height,.05,1-next.v);
  next.intensity = clamp(next.intensity,0,1);
  return next;
}
