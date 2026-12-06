import { Aperture, Clapperboard } from 'lucide-react';
import { FacadePanel } from '../features/facade';
import { MappingPanel } from '../features/mapping';
import { MediaPanel } from '../features/media';
import { TimelinePanel } from '../features/timeline';
import { Stage,VenuePanel } from '../features/venue';
import { LensPanel } from '../features/lens';
import { useShow } from './useShow';

export function Workspace() {
  const show=useShow();
  const {clock}=show;
  return <main className="workspace">
    <header className="masthead">
      <div className="masthead-mark"><Aperture aria-hidden="true" size={23}/></div>
      <div className="title-block"><p>F A Ç A D E &nbsp; S T U D I O</p><h1>幕面 <span>建筑投影映射演出台</span></h1></div>
      <div className="masthead-meta"><Clapperboard size={18} aria-hidden="true"/>南立面 · 夜间演出</div>
    </header>
    <div className="console">
      <div className="left-stack">
        <FacadePanel selected={show.surface.id} select={show.selectSurface}/>
        <MediaPanel items={show.artworks} selected={show.artworkId} select={show.setArtwork} importFile={show.importArtwork}/>
      </div>
      <div className="center-stack">
        <Stage surfaces={show.surfaces} view={show.view} layers={show.layers} ambient={show.ambient}
          selected={show.surface.id} mapped={show.region} onSelect={show.selectSurface} playing={clock.playing}
          time={clock.time} lensMode={show.lensMode} onLensModeChange={show.setLensMode}
          plan={show.activeLensPlan} lensMarkers={show.lensMarkers} regions={show.regions} onSize={show.reportStageSize}/>
        <TimelinePanel time={clock.time} playing={clock.playing} seek={clock.seek} toggle={clock.toggle}
          selected={show.cueId} cues={show.cues} regions={show.regions} artworks={show.artworks}
          choose={show.selectCue} add={show.createCue} edit={show.editCue} remove={show.removeCue} canAdd={!!show.region}
          lensTrack={{plan:show.activeLensPlan,regions:show.regions,selectedMarkerId:show.selectedLensMarkerId,chooseMarker:show.setSelectedLensMarkerId}}/>
      </div>
      <div className="right-stack">
        <MappingPanel surface={show.surface} regions={show.related} current={show.region}
          choose={show.setRegion} add={show.createRegion} edit={show.editRegion}/>
        <LensPanel limits={show.lensLimits} changeLimits={show.changeLensLimits}
          markers={show.lensMarkers} regions={show.regions} cues={show.cues} artworks={show.artworks}
          selectedMarkerId={show.selectedLensMarkerId}
          chooseMarker={show.setSelectedLensMarkerId} addMarker={show.addLensMarker} editMarker={show.editLensMarker}
          removeMarker={show.removeLensMarker} mode={show.lensMode} setMode={show.setLensMode}
          plan={show.activeLensPlan} time={clock.time} seek={clock.seek} locateFailure={show.locateFailure}
          reverify={show.reverifyLens} versions={show.lensVersions} replayVersionId={show.replayVersionId}
          saveVersion={show.saveLensVersion} replayVersion={show.replayLensVersion}/>
        <VenuePanel view={show.view} shownLight={show.ambient} setView={show.setView}/>
      </div>
    </div>
    <p className="status" role="status">{show.message}</p>
  </main>;
}
