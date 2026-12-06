import { useEffect, useRef, useState } from 'react';
import { SHOW_LENGTH } from '../../../shared/document';
import { clamp } from '../../../shared/numeric';

export function useClock() {
  const [time, setTime] = useState(4.6);
  const [playing, setPlaying] = useState(false);
  const timeRef = useRef(time);
  function seek(value:number) {
    const next = clamp(value,0,SHOW_LENGTH);
    timeRef.current=next;
    setTime(next);
  }
  function toggle() {
    if(!playing && timeRef.current>=SHOW_LENGTH) seek(0);
    setPlaying(!playing);
  }
  useEffect(()=>{
    if (!playing) return;
    let request=0, previous=performance.now();
    function tick(now:number) {
      const next=Math.min(SHOW_LENGTH,timeRef.current+Math.min((now-previous)/1000,.05));
      previous=now;
      seek(next);
      if(next===SHOW_LENGTH) setPlaying(false);
      else request=requestAnimationFrame(tick);
    }
    request=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(request);
  },[playing]);
  return {time,playing,seek,toggle,pause:()=>setPlaying(false)};
}
