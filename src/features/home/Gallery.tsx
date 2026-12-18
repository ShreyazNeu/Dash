import {useState} from 'react'
import {Orbit as Rings,Gem,Atom,Torus,Dna,Flower2} from 'lucide-react'
import {objects,palettes,visualDefaults,type Visual} from './visual'
import {usePreferences} from '../settings/preferences'
import {StyledTile} from './StyledTile'
import type {Design} from '../settings/studioModel'
import {useRecords} from '../history/records'
import {day} from '../../lib/date'
import {Progress} from './Progress'
import './gallery.css'

const icons=[Rings,Gem,Atom,Torus,Dna,Flower2]
const sliders=[
  ['scale','Size',45,125],['tilt','Tilt',-90,90],['yaw','Turn',0,360],
  ['direction','Light angle',0,360],['brightness','Key light',0,200],['ambient','Fill light',0,100],
  ['gloss','Gloss',0,100],['speed','Speed',0,200]
] as const
function current(d:Design){
  return d.visual??visualDefaults(d.cards.progress?.accent,d.base.look,d.base.theme==='light')
}

export function GalleryControls({design,onChange,hidden}:{design:Design;onChange:(patch:Partial<Design>)=>void;hidden:boolean}){
  const v=current(design)
  const prefs=usePreferences()
  function patch(fields:Partial<Visual>){onChange({visual:{...v,...fields}})}
  return <div className="gallery-controls">
    <div className="studio-rule">Progress object</div>
    {hidden&&<small>Progress is hidden. Show it in Edit layout to see it on Home.</small>}
    {prefs.progressView==='Gauge only'&&<small>Home is set to Gauge only. Turn on 3D in Settings → Home cards.</small>}
    <div className="object-grid">{objects.map((name,i)=>{
      const Icon=icons[i]
      return <button key={name} aria-pressed={v.object===name} onClick={()=>patch({object:name})}>
        <Icon size={25} strokeWidth={1.5}/>{name}</button>
    })}</div>
    <div className="palette-row">{Object.entries(palettes).map(([name,colors])=>
      <button key={name} title={name} aria-label={name+' palette'} onClick={()=>patch({body:colors[0],trim:colors[1],light:colors[2]})}>
        {colors.map(c=><i key={c} style={{background:c}}/>)}
      </button>)}</div>
    <div className="colors">{(['body','trim','light'] as const).map(key=>
      <label key={key}><input type="color" aria-label={'Object '+key} value={v[key]} onChange={e=>patch({[key]:e.target.value})}/>
        {key} · {v[key]}</label>)}</div>
    {sliders.map(([key,label,min,max])=><label key={key} className="slider">{label}
      <input aria-label={label} type="range" min={min} max={max} value={v[key]} onChange={e=>patch({[key]:Number(e.target.value)})}/>
      <span>{v[key]}{['direction','yaw','tilt'].includes(key)?'°':'%'}</span></label>)}
    <div className="object-grid" role="group" aria-label="Animation">{(['Spin','Float','Pulse','Orbit','Object-specific','Still'] as const).map(animation=>
      <button key={animation} aria-pressed={v.animation===animation} onClick={()=>patch({animation})}>{animation}</button>)}</div>
    {prefs.motionIntensity==='Off'?<small>Motion intensity is Off.</small>:prefs.motion==='Off'&&<small>Home animation is paused. Use Play on the Progress card to resume.</small>}
    <label>Reverse animation<input type="checkbox" checked={v.reverse} onChange={()=>patch({reverse:!v.reverse})}/></label>
    <label>Progress orbit<input type="checkbox" checked={v.orbit} onChange={()=>patch({orbit:!v.orbit})}/></label>
    <button className="link" onClick={()=>onChange({visual:undefined})}>Reset to theme planet</button>
  </div>
}

export function GalleryPreview({design,paper,today}:{design:Design;paper:boolean;today:Date}){
  const [sample,set]=useState<number>()
  const data=useRecords()
  const v=current(design)
  const finish=design.cards.progress
  return <div className="gallery-stage">
    <header><h1>3D gallery</h1><div className="eyebrow"><i/>{v.object}</div></header>
    <div className="board">
      <StyledTile className="tile" data-id="progress" finish={finish}>
        <div className="tile-body">{data&&<Progress title="Progress" data={data} today={day(today)} paper={paper} preview visual={v} sample={sample}/>}</div>
      </StyledTile>
    </div>
    <div className="trial">
      <button aria-pressed={sample===undefined} onClick={()=>set(undefined)}>My tasks</button>
      <button aria-pressed={sample!==undefined} onClick={()=>set(65)}>Sample</button>
      <input type="range" min="0" max="100" aria-label="Preview percentage" value={sample??65} onChange={e=>set(Number(e.target.value))}/>
      <small>{sample===undefined?'Live':sample+'%'}</small>
    </div>
    <small>Sample progress only affects this preview. {v.orbit?'The orbit fills as tasks are completed.':'The gauge tracks task completion.'}</small>
  </div>
}
