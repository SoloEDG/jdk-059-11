import type { Venue } from '../../../shared/document';
import { clamp } from '../../../shared/numeric';

export const initialView: Venue = {angle:-13,elevation:7,ambient:.14,outlines:false,blocker:true};

export function changeView(view:Venue,key:'angle'|'elevation'|'ambient',value:number):Venue {
  const ranges={angle:[-49,49],elevation:[-12,25],ambient:[0,1]} as const;
  return {...view,[key]:clamp(value,ranges[key][0],ranges[key][1])};
}
