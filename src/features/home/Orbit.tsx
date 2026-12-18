import {lazy,Suspense,useCallback,useRef,useState} from 'react'
import {LogoStill} from './LogoStill'
import {Maximize2,Minimize2,Pause,Play} from 'lucide-react'
import {visualDefaults,type Visual} from './visual'
import {usePreferences} from '../settings/preferences'
import {activePreset} from '../settings/themePresets'
import {useChoice} from '../settings/queries'
import {Fallback,useSceneMotion} from './webgl'
import {useStartupScene} from './useStartupScene'
import './orbit.css'
const Planet=lazy(()=>import('./Planet'))
const radiansPerDegree=Math.PI/180
const rotationSteps:Record<string,number>={ArrowRight:15,ArrowUp:15,ArrowLeft:-15,ArrowDown:-15}
const degreeValue=(value:number)=>Math.min(359,Math.round(value))
export function Orbit({fraction,paper,expanded,expand,hidden,accent,config,preview}:{config?:Visual;preview?:boolean;accent?:string;fraction:number;paper:boolean;expanded:boolean;expand:()=>void;hidden:boolean}){
  const prefs=usePreferences()
  const {look,motionIntensity}=prefs
  const preset=preview?undefined:activePreset(prefs)
  const {reduce,intensity}=useSceneMotion(motionIntensity)
  const pointer=useRef({x:0,y:0,hover:false})
  const [motion,setMotion]=useChoice('motion',['On','Off'])
  const [angle,rotate]=useState(0)
  const degree=degreeValue(angle)
  const {support,failure}=useStartupScene(!!preview||expanded)
  const supported=support===true
  const [frameObject,setFrameObject]=useState<Visual['object']>()
  const showFrame=useCallback((object:Visual['object'])=>setFrameObject(object),[])
  const visual=config??visualDefaults(accent,look,paper,preset?.id)
  const moving=(preview||motion==='On')&&intensity>0&&!hidden
  const ready=supported&&frameObject===visual.object
  const still=<div className="still orbit-still"><LogoStill object={visual.object} body={visual.body} trim={visual.trim}/>{support===false&&<small>3D unavailable</small>}</div>
  return <>
  <div className="space" data-object={visual.object}>
    <div className="planet" data-ready={ready} role={supported?'slider':undefined} aria-label={supported?'Rotate '+visual.object.toLowerCase():undefined}
      tabIndex={supported?0:undefined} aria-valuemin={supported?0:undefined} aria-valuemax={supported?359:undefined}
      aria-valuenow={supported?degree:undefined} aria-valuetext={supported?degree+' degrees':undefined}
      title={supported?'Drag or use arrow keys to rotate. Home resets the angle.':undefined}
      onPointerDown={e=>{if(supported&&e.button===0)e.currentTarget.setPointerCapture(e.pointerId)}}
      onPointerLeave={()=>{pointer.current.hover=false}}
      onPointerCancel={()=>{pointer.current.hover=false}}
      onPointerMove={e=>{
        if(!supported)return
        if(e.currentTarget.hasPointerCapture(e.pointerId))rotate(x=>((x+e.movementX*.015/radiansPerDegree)%360+360)%360)
        if(e.pointerType==='touch')return
        const rect=e.currentTarget.getBoundingClientRect()
        if(!rect.width||!rect.height)return
        const axis=(position:number,length:number)=>Math.max(-1,Math.min(1,2*position/length-1))
        pointer.current={x:axis(e.clientX-rect.left,rect.width),y:axis(e.clientY-rect.top,rect.height),hover:true}
      }}
      onKeyDown={e=>{
        if(!supported)return
        const step=rotationSteps[e.key]
        if(e.key==='Home')rotate(0)
        else if(e.key==='End')rotate(359)
        else if(step)rotate(value=>Math.max(0,Math.min(359,degreeValue(value)+step)))
        else return
        e.preventDefault()
      }}>
      {!ready&&still}
      {supported&&<div className="orbit-canvas" aria-hidden="true"><Fallback still={null} onFailure={failure}><Suspense fallback={null}>
        <Planet onFailure={failure} onReady={showFrame} visual={visual} fraction={fraction} angle={angle*radiansPerDegree} moving={moving} pointer={pointer} intensity={intensity}/>
      </Suspense></Fallback></div>}
    </div>
    {!preview&&<div className="tools">
      {supported&&intensity>0&&visual.animation!=='Still'&&visual.speed>0&&<button aria-label={moving?'Pause rotation':'Play rotation'} onClick={()=>setMotion(moving?'Off':'On')}>{moving?<Pause/>:<Play/>}</button>}
      <button aria-label={expanded?'Close expanded progress':'Expand progress'} onClick={expand}>{expanded?<Minimize2/>:<Maximize2/>}</button>
    </div>}
  </div>
  {preview&&reduce&&supported&&<small className="motion-note">Reduced motion · drag to rotate</small>}
  </>
}
