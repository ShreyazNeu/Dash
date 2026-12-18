import {useTileDepth} from './useTileDepth'
import {useTileReorder} from './useTileReorder'
import type {ReactNode} from 'react'
import {GripVertical} from 'lucide-react'
import {ResizeHandle} from './ResizeHandle'
import {StyledTile} from './StyledTile'
import type {Layout,Tile,Id} from './layout'
import type {Design} from '../settings/studioModel'
import {usePreferences} from '../settings/preferences'
import {useSceneMotion} from './webgl'
import './tileReorder.css'

type Props={
  current:Layout
  change:(next:Layout)=>void|Promise<unknown>
  resizing:boolean
  cards?:Design['cards']
  pick?:(id:Id)=>void
  selected?:Id
  children:(tile:Tile)=>ReactNode
}

export function DashboardGrid({current,change,resizing,cards,pick,selected,children}:Props){
  const depth=useTileDepth(!resizing&&!pick)
  const {motionIntensity}=usePreferences()
  const {intensity}=useSceneMotion(motionIntensity)
  const reorder=useTileReorder(depth,current,!!pick,intensity>0,change)
  return <div ref={depth} className={'board home-board'+(resizing?' resizing':'')+(current.compact?' dense':'')+(reorder.moving?' dragging':'')}
    onPointerMove={reorder.move} onPointerUp={reorder.release} onPointerCancel={reorder.cancel} onLostPointerCapture={reorder.cancel}>
    {reorder.error&&<p className="tile-order-feedback" role="alert">Could not save card order. Try again.</p>}
    {reorder.layout.tiles.map(t=>t.hidden?null:<StyledTile finish={cards?.[t.id]} key={t.id} className="tile" data-id={t.id}
      style={{'--cols':t.width,gridColumn:'span '+t.width,height:t.height,alignSelf:t.height?'start':'stretch'} as React.CSSProperties}
      data-fixed={!!t.height} data-moving={reorder.moving===t.id||undefined} aria-label={t.title}>
      {pick&&<button type="button" className="pick-tile" aria-pressed={selected===t.id} aria-label={'Style '+t.title} onClick={()=>pick(t.id)}/>}
      <span className="grip" title="Drag to reorder or use Edit layout" aria-hidden="true"
        onPointerDown={e=>reorder.begin(e,t.id)}><GripVertical size={16}/></span>
      <div className="tile-body" inert={!!pick}>{children(t)}</div>
      {resizing&&<ResizeHandle tile={t} resize={(width,height)=>change({...current,tiles:current.tiles.map(tile=>tile===t?{...t,width,height}:tile)})}/>}
    </StyledTile>)}
  </div>
}
