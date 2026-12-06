import { useCallback, useMemo, useRef, useState } from 'react';
import type { Cue,Region } from '../shared/document';
import { SHOW_LENGTH } from '../shared/document';
import { facade, visibleStructure } from '../features/facade';
import { initialRegions, newRegion } from '../features/mapping';
import { library, loadArtwork } from '../features/media';
import { addCue, initialCues, layersAt, lightAt, lightTrack, useClock } from '../features/timeline';
import { initialView } from '../features/venue';
import { clamp } from '../shared/numeric';
import {
  DEFAULT_LENS_LIMITS, initialLensMarkers, LENS_FALLBACK_SIZE, clampLensLimits,
  createVersion, planLens,
} from '../features/lens';
import type { LensLimits, LensMarker, LensVersion, LensViewMode } from '../features/lens';

export function useShow() {
  const clock=useClock();
  const [surfaceId, setSurface]=useState('wall');
  const [regionId,setRegion]=useState('wall-pattern');
  const [artworkId,setArtwork]=useState('tide');
  const [cueId,setCue]=useState('');
  const [regions,setRegions]=useState(initialRegions);
  const [cues,setCues]=useState(initialCues);
  const [artworks,setArtworks]=useState(library);
  const [view,setView]=useState(initialView);
  const [message,setMessage]=useState('');

  const [lensLimits,setLensLimits]=useState<LensLimits>(DEFAULT_LENS_LIMITS);
  const [lensMarkers,setLensMarkers]=useState<LensMarker[]>(initialLensMarkers);
  const [selectedLensMarkerId,setSelectedLensMarkerId]=useState<string|null>('lm-wall');
  const [lensMode,setLensMode]=useState<LensViewMode>('overview');
  const [stageSize,setStageSize]=useState({w:0,h:0});
  const [replayVersionId,setReplayVersionId]=useState<string|null>(null);
  const [lensVersions,setLensVersions]=useState<LensVersion[]>(()=>[
    createVersion('初始方案 · 主墙→右柱', planLens({
      regions: initialRegions, markers: initialLensMarkers, limits: DEFAULT_LENS_LIMITS,
      width: LENS_FALLBACK_SIZE.width, height: LENS_FALLBACK_SIZE.height,
    })),
  ]);
  const archiveAtRef=useRef(0);

  const surface=facade.find(item=>item.id===surfaceId)!;
  const related=regions.filter(item=>item.surfaceId===surfaceId);
  const region=related.find(item=>item.id===regionId);
  const surfaces=visibleStructure(view.blocker);
  const ambient=clamp(view.ambient+lightAt(lightTrack,clock.time),0,1);

  const lensWidth=stageSize.w||LENS_FALLBACK_SIZE.width;
  const lensHeight=stageSize.h||LENS_FALLBACK_SIZE.height;
  const reportStageSize=useCallback((w:number,h:number)=>{
    setStageSize(prev=>prev.w===w&&prev.h===h?prev:{w,h});
  },[]);
  const liveLensPlan=useMemo(()=>planLens({
    regions, markers:lensMarkers, limits:lensLimits,
    width:lensWidth, height:lensHeight, length:SHOW_LENGTH,
  }),[regions,lensMarkers,lensLimits,lensWidth,lensHeight]);
  const activeLensPlan=replayVersionId
    ? (lensVersions.find(version=>version.id===replayVersionId)?.plan ?? liveLensPlan)
    : liveLensPlan;

  function selectSurface(id:string) {
    setSurface(id);
    setRegion(regions.find(item=>item.surfaceId===id)?.id??'');
  }
  function createRegion() {
    const item=newRegion(surface);
    setRegions(list=>[...list,item]);
    setRegion(item.id);
    setView(current=>({...current,outlines:true}));
    setMessage('已添加 '+item.name);
  }
  function editRegion(item:Region) {
    const previous=regions.find(record=>record.id===item.id);
    const geometryMoved=!!previous&&(['u','v','width','height'] as const).some(key=>previous[key]!==item[key]);
    if(geometryMoved) {
      const now=performance.now();
      const firstArchive=archiveAtRef.current===0;
      if((firstArchive||now-archiveAtRef.current>1200) && lensVersions[0]?.plan.signature!==liveLensPlan.signature) {
        archiveAtRef.current=now;
        const version=createVersion('移动前 · '+item.name, liveLensPlan);
        setLensVersions(list=>[version,...list].slice(0,8));
      }
      setMessage('区域「'+item.name+'」已移动，镜头方案按新几何重新核验；移动前位置已存档可回放。');
    }
    setRegions(list=>list.map(region=>region.id===item.id?item:region));
  }
  function selectCue(cue:Cue) {
    const target=regions.find(item=>item.id===cue.regionId);
    if (!target) return;
    setCue(cue.id);
    setSurface(target.surfaceId);
    setRegion(target.id);
    setArtwork(cue.artworkId);
    setSelectedLensMarkerId(lensMarkers.find(marker=>marker.regionId===cue.regionId)?.id ?? null);
    clock.pause();
    clock.seek(Math.min(cue.end-.01,cue.start+Math.max(.05,cue.fade/2)));
  }
  function createCue() {
    if(!region) return;
    const item=addCue(region,artworkId,clock.time);
    setCues(list=>[...list,item]);
    selectCue(item);
    setMessage('已插入提示');
  }
  function editCue(item:Cue) {
    setCues(list=>list.map(cue=>cue.id===item.id?item:cue));
  }
  function removeCue(item:Cue) {
    setCues(list=>list.filter(cue=>cue.id!==item.id));
    setCue('');
    setMessage('已移除提示');
  }
  async function importArtwork(file:File) {
    try {
      const item=await loadArtwork(file);
      setArtworks(list=>[...list,item]);
      setArtwork(item.id);
      setMessage('已导入 '+item.name);
    } catch(error) {
      setMessage(error instanceof Error?error.message:'图片无法导入。');
    }
  }

  function changeLensLimits(patch:Partial<LensLimits>) {
    setLensLimits(current=>clampLensLimits({...current,...patch}));
    setReplayVersionId(null);
  }
  function addLensMarker() {
    const used=new Set(lensMarkers.map(marker=>marker.regionId));
    const target=regions.find(item=>!used.has(item.id)) ?? region ?? regions[0];
    if(!target) return;
    const start=clamp(Math.round(clock.time*10)/10,0,SHOW_LENGTH-1);
    const item:LensMarker={id:crypto.randomUUID(),regionId:target.id,start,end:Math.min(start+5,SHOW_LENGTH)};
    setLensMarkers(list=>[...list,item]);
    setSelectedLensMarkerId(item.id);
    setReplayVersionId(null);
    setMessage('已添加镜头标记：'+target.name);
  }
  function editLensMarker(marker:LensMarker) {
    setLensMarkers(list=>list.map(item=>item.id===marker.id?marker:item));
    setReplayVersionId(null);
  }
  function removeLensMarker(id:string) {
    setLensMarkers(list=>list.filter(item=>item.id!==id));
    setSelectedLensMarkerId(current=>current===id?null:current);
    setReplayVersionId(null);
  }
  function saveLensVersion() {
    const version=createVersion('手动方案 · '+new Date().toLocaleTimeString('zh-CN',{hour12:false}), liveLensPlan);
    setLensVersions(list=>[version,...list].slice(0,8));
    setMessage('已保存当前镜头方案，可在「方案回放」中回放其位置。');
  }
  function replayLensVersion(id:string|null) {
    setReplayVersionId(id);
    if(id) {
      const version=lensVersions.find(item=>item.id===id);
      setMessage('正在回放旧方案「'+(version?.name??'')+'」的镜头位置；点「返回当前规划」恢复。');
    }
  }
  function locateFailure(start:number,end:number) {
    clock.pause();
    clock.seek(clamp((start+end)/2,0,SHOW_LENGTH));
    setLensMode('lens');
  }
  function reverifyLens() {
    setReplayVersionId(null);
    const failures=liveLensPlan.failures;
    setMessage(failures.length
      ? '已按最新区域几何重新核验：最小失败区间 '+failures.map(f=>f.start.toFixed(1)+'–'+f.end.toFixed(1)+'s').join('、')+'。'
      : '已按最新区域几何重新核验：所有标记在各自时间窗内均可完整保全。');
  }

  return {
    clock,surface,related,region,cueId,artworkId,cues,regions,artworks,view,setView,
    surfaces,ambient,layers:layersAt(cues,regions,artworks,clock.time),message,
    selectSurface,setRegion,setArtwork,createRegion,editRegion,selectCue,createCue,editCue,removeCue,importArtwork,
    lensLimits,changeLensLimits,lensMarkers,addLensMarker,editLensMarker,removeLensMarker,
    selectedLensMarkerId,setSelectedLensMarkerId:setSelectedLensMarkerId,
    lensMode,setLensMode,stageSize,reportStageSize,
    liveLensPlan,activeLensPlan,lensVersions,replayVersionId,saveLensVersion,replayLensVersion,
    locateFailure,reverifyLens,
  };
}
