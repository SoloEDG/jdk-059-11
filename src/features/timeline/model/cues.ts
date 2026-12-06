import type { Cue, LightCue, Region } from '../../../shared/document';
import { SHOW_LENGTH } from '../../../shared/document';
import { clamp } from '../../../shared/numeric';

export const lightTrack: LightCue[] = [
  {second:0,level:.3},{second:3,level:.02},{second:11,level:.13},{second:17,level:.75},
];

export const initialCues: Cue[] = [
  {id:'source-wall',regionId:'wall-pattern',artworkId:'tide',start:0,end:12,fade:1},
  {id:'source-roof',regionId:'frieze-pattern',artworkId:'rings',start:0,end:13,fade:1},
  {id:'source-door',regionId:'door-pattern',artworkId:'rings',start:3,end:15,fade:1.6},
  ...[1,2,3,4,5].map(n=>({id:'source-window-'+n,regionId:'light-'+n,artworkId:n%2===0?'rings':'grid',start:n*.38,end:14+n*.44,fade:1})),
  ...[1,2].map(n=>({id:'source-pillar-'+n,regionId:'pillar-'+n,artworkId:'tide',start:0,end:16,fade:1.1})),
  {id:'finale',regionId:'wall-pattern',artworkId:'rings',start:10,end:18,fade:2},
];

export function addCue(region: Region, artworkId: string, time: number): Cue {
  const start = Math.round(clamp(time,0,SHOW_LENGTH-1)*10)/10;
  return { id:crypto.randomUUID(), regionId:region.id, artworkId,start,end:Math.min(start+4,SHOW_LENGTH),fade:.35 };
}

export function reviseCue(cue:Cue,key:'start'|'end'|'fade',value:number):Cue {
  if (!Number.isFinite(value)) return cue;
  if (key==='start') return {...cue,start:clamp(value,0,cue.end-.1)};
  if (key==='end') return {...cue,end:clamp(value,cue.start+.1,SHOW_LENGTH)};
  return {...cue,fade:clamp(value,0,(cue.end-cue.start)/2)};
}
