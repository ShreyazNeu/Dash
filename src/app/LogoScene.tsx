import {lazy,memo,Suspense,useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react'
import {visualDefaults,type Visual} from '../features/home/visual'
import {Fallback,useSceneMotion} from '../features/home/webgl'
import type {BrandOptions} from '../features/settings/logo'
import {usePreferences} from '../features/settings/preferences'
import {LogoStill} from '../features/home/LogoStill'
import {useStartupScene} from '../features/home/useStartupScene'
import './logoScene.css'

const Miniature=lazy(()=>import('../features/home/Planet'))

export const LogoScene=memo(function LogoScene({options,preview}:{options:BrandOptions;preview:boolean}){
  const {motionIntensity,look,accent}=usePreferences()
  const {intensity}=useSceneMotion(motionIntensity)
  const {support,failure}=useStartupScene(preview)
  const supported=support===true
  const [frameObject,setFrameObject]=useState<Visual['object']>()
  const reveal=useCallback((object:Visual['object'])=>setFrameObject(object),[])
  const [degree,rotate]=useState(0)
  const [hover,setHover]=useState(false)
  const pointer=useRef({x:0,y:0,hover:false})
  const host=useRef<HTMLDivElement>(null)
  const [palette,setPalette]=useState({body:options.body,trim:options.trim})
  useLayoutEffect(()=>{
    const shell=host.current?.closest('.shell')
    if(!shell||options.custom)return
    // Use workspace colors in both previews, even for sidebars with their own palette.
    const refresh=()=>{
      const css=getComputedStyle(shell)
      const body=css.getPropertyValue('--accent').trim()
      const trim=css.getPropertyValue('--ink').trim()
      setPalette(previous=>previous.body===body&&previous.trim===trim?previous:{body,trim})
    }
    refresh()
    const observer=new MutationObserver(refresh)
    observer.observe(shell,{attributes:true,attributeFilter:['class']})
    return ()=>observer.disconnect()
  },[look,accent,options.custom])
  const {body,trim}=options.custom?options:palette
  const responds=options.behavior==='Interactive'||options.behavior==='Hover only'
  const moving=intensity>0&&options.speed>0&&options.behavior!=='Still'&&(options.behavior!=='Hover only'||hover)
  const visual:Visual={
    ...visualDefaults(),object:options.object==='Classic SVG'?'Planet':options.object,
    body,trim,animation:options.animation,speed:options.speed
  }
  useEffect(()=>{
    const el=host.current
    const region=el?.closest<HTMLElement>('.brand-scene-wrap')
    if(!el||!region||!responds||!intensity||!supported){
      pointer.current={x:0,y:0,hover:false}
      return
    }
    function point(event:PointerEvent){
      if(event.pointerType==='touch')return
      const bounds=el?.getBoundingClientRect()
      if(!bounds?.width||!bounds.height)return
      const axis=(position:number,length:number)=>Math.min(1,Math.max(-1,2*position/length-1))
      pointer.current={x:axis(event.clientX-bounds.left,bounds.width),y:axis(event.clientY-bounds.top,bounds.height),hover:true}
      setHover(true)
    }
    function leave(){
      pointer.current={x:0,y:0,hover:false}
      setHover(false)
    }
    region.addEventListener('pointerenter',point)
    region.addEventListener('pointermove',point)
    region.addEventListener('pointerleave',leave)
    region.addEventListener('pointercancel',leave)
    return ()=>{
      region.removeEventListener('pointerenter',point)
      region.removeEventListener('pointermove',point)
      region.removeEventListener('pointerleave',leave)
      region.removeEventListener('pointercancel',leave)
      leave()
    }
  },[responds,intensity,supported])

  function drag(event:React.PointerEvent<HTMLDivElement>){
    const el=event.currentTarget
    if(el.hasPointerCapture(event.pointerId)){
      rotate(d=>(d+event.movementX*2+3600)%360)
    }
  }
  const ready=frameObject===visual.object
  const still=<LogoStill object={visual.object} body={body} trim={trim}/>
  const interactive=preview&&supported
  return <div ref={host} className="logo-scene" data-object={visual.object} data-moving={moving&&supported&&ready} data-hover={responds&&hover&&supported} data-ready={ready&&supported}
    role={interactive?'slider':undefined} tabIndex={interactive?0:undefined}
    aria-label={interactive?'Rotate logo':undefined} aria-valuemin={interactive?0:undefined}
    aria-valuemax={interactive?359:undefined} aria-valuenow={interactive?degree:undefined}
    aria-valuetext={interactive?degree+' degrees':undefined}
    title={interactive?'Drag or use arrow keys to rotate. Home resets the angle.':undefined}
    onPointerDown={e=>{if(interactive&&e.button===0)e.currentTarget.setPointerCapture(e.pointerId)}}
    onPointerMove={drag}
    onKeyDown={e=>{
      if(!interactive)return
      const steps:Record<string,number>={ArrowRight:15,ArrowUp:15,ArrowLeft:-15,ArrowDown:-15}
      if(e.key==='Home')rotate(0)
      else if(e.key==='End')rotate(359)
      else if(steps[e.key])rotate(d=>(d+steps[e.key]+360)%360)
      else return
      e.preventDefault()
    }}>
    {(!supported||!ready)&&<div className="logo-still-layer">{still}</div>}
    {supported&&<div className="logo-canvas-layer"><Fallback still={null} onFailure={failure}><Suspense fallback={null}>
      <Miniature visual={visual} angle={degree*Math.PI/180} moving={moving} intensity={intensity}
        pointer={responds?pointer:idle} onFailure={failure} onReady={reveal}/>
    </Suspense></Fallback></div>}
  </div>
})

const idle={current:{x:0,y:0,hover:false}}
