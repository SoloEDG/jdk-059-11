import type { Artwork,Cue,LightCue,Region,RenderLayer } from '../../../shared/document';
import { clamp, lerp } from '../../../shared/numeric';

export function lightAt(cues:LightCue[], second:number) {
  for (let i=1;i<cues.length;i++) {
    const a=cues[i-1], b=cues[i];
    if(second<=b.second) return lerp(a.level,b.level,clamp((second-a.second)/(b.second-a.second),0,1));
  }
  return cues.at(-1)?.level??0;
}

export function layersAt(cues:Cue[], regions:Region[], artworks:Artwork[], second:number):RenderLayer[] {
  return cues.flatMap(cue=>{
    if (second<cue.start || second>=cue.end) return [];
    const region=regions.find(record=>record.id===cue.regionId);
    const artwork=artworks.find(record=>record.id===cue.artworkId);
    if (!region||!artwork) return [];
    const fade=Math.min(cue.fade,(cue.end-cue.start)/2);
    const gain=fade===0?1:Math.min(1,(second-cue.start)/fade,(cue.end-second)/fade);
    return [{region,artwork,gain:gain*region.intensity,time:second-cue.start}];
  });
}


export function arrangeLanes(cues: Cue[]) {
  const freeAt: number[] = [];
  const intervals = cues.slice().sort((a, b) => a.start - b.start || a.end - b.end).map(cue => {
    let lane = freeAt.findIndex(end => end <= cue.start);
    if (lane === -1) lane = freeAt.length;
    freeAt[lane] = cue.end;
    return { cue, lane };
  });
  return { intervals, count: Math.max(1, freeAt.length) };
}
