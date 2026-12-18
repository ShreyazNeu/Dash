import {Component,lazy,Suspense,useEffect,useId,useRef,useState,useSyncExternalStore,type CSSProperties,type ReactNode} from 'react'
import {defaultMotion,palettes,scenes,type MotionConfig} from './motionModel'
import {Pause,Play,Eye,CodeXml} from 'lucide-react'
import './living.css'

import {usePreferences} from './preferences'

const Scene=lazy(()=>import('./Scene'))
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
function subscribe(change:()=>void){
  reduced.addEventListener('change',change)
  document.addEventListener('visibilitychange',change)
  return ()=>{reduced.removeEventListener('change',change);document.removeEventListener('visibilitychange',change)}
}
const reason=()=>document.hidden?'Hidden tab':reduced.matches?'Reduced motion':''
function useMotionStop(){
  const reasonToPause=useSyncExternalStore(subscribe,reason)
  return usePreferences().motionIntensity==='Off'?'Motion off':reasonToPause
}
class SafeScene extends Component<{children:ReactNode}>{
  state={failed:false}
  static getDerivedStateFromError(){return {failed:true}}
  render(){return this.state.failed?<div className="still-scene"/>:this.props.children}
}

// Adapted from Aceternity UI Spotlight. Local IDs allow independent SVG instances.
function Spotlight(){
  const id=useId()
  return <svg viewBox="0 0 3787 2842" preserveAspectRatio="xMidYMid slice">
    <defs><filter id={id} x="-60%" y="-100%" width="220%" height="300%">
      <feGaussianBlur stdDeviation="151"/>
    </filter></defs>
    <g filter={'url(#'+id+')'}>
      {['var(--a)','var(--b)','var(--c)'].map((fill,i)=>
        <ellipse key={fill} cx="1924.71" cy="273.501" rx="1924.71" ry="273.501"
          transform={'translate('+((i-1)*1300)+' 0) matrix(-0.822377 -0.568943 -0.568943 0.822377 3631.88 2291.09)'} fill={fill} fillOpacity=".68"/>)}
    </g>
  </svg>
}

// Magic UI Dot Pattern adapted to a tiled SVG to avoid animating thousands of DOM nodes.
function DotPattern(){
  const id=useId()
  return <svg>
    <defs>
      <radialGradient id={id+'-glow'}><stop stopColor="var(--a)"/><stop offset="1" stopColor="var(--b)" stopOpacity="0"/></radialGradient>
      <pattern id={id} patternUnits="userSpaceOnUse" width="48" height="48">
        <circle cx="12" cy="12" r="7" fill={'url(#'+id+'-glow)'}/>
        <circle cx="12" cy="12" r="1.7" fill="var(--a)"/>
        <circle cx="36" cy="36" r="1.4" fill="var(--b)"/>
        <circle cx="12" cy="36" r="1" fill="var(--c)"/>
        <circle cx="36" cy="12" r="1" fill="var(--c)"/>
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill={'url(#'+id+')'}/>
  </svg>
}
export function SceneToggle({paused,toggle}:{paused:boolean;toggle:()=>void}){
  const stop=useMotionStop()
  const label=stop|| (paused?'Resume background':'Pause background')
  return <button className="control" aria-label={label} title={label} disabled={!!stop} onClick={toggle}>
    {paused||stop?<Play size={16}/>:<Pause size={16}/>}
  </button>
}

export function Living({config}:{config:MotionConfig}){
  const stop=useMotionStop()
  const playing=!config.paused&&!stop&&!!config.speed&&!!config.intensity
  const [a,b,c]=config.colors
  const svg=config.scene==='Dots'||config.scene==='Spotlight'
  return <div className="living" aria-hidden="true" data-effect={config.scene} data-playing={playing}
    style={{opacity:config.intensity/100,'--a':a,'--b':b,'--c':c,'--speed':1600/Math.max(1,config.speed)+'s',
      '--offset':-config.phase*.01*1600/Math.max(1,config.speed)+'s',
      '--position':'translate('+(config.x-50)+'vw,'+(config.y-50)+'vh) scale('+config.scale/100+')'} as CSSProperties}>
    {svg?<div className="optics">{config.scene==='Dots'?<DotPattern/>:<Spotlight/>}</div>:
      <SafeScene><Suspense fallback={<div className="still-scene"/>}><Scene config={config} playing={playing}/></Suspense></SafeScene>}
  </div>
}

function Inspector({config}:{config:MotionConfig}){
  const readout=useRef<HTMLOutputElement>(null)
  const [status,set]=useState('')
  useEffect(()=>{
    function inspect(){
      const canvas=document.querySelector<HTMLCanvasElement>('.living canvas')
      const node=document.querySelector('.living')
      if(readout.current)readout.current.textContent=(canvas?'WebGL · '+canvas.width+' × '+canvas.height:
        node?.querySelector('svg')?'SVG':'Static fallback')+' · '+(node?.getAttribute('data-playing')==='true'?'Running':'Still')
    }
    inspect()
    const id=setInterval(inspect,1000)
    return ()=>clearInterval(id)
  },[])
  return <div className="scene-inspector"><output ref={readout}/>
    <button onClick={async()=>{
      try{await navigator.clipboard.writeText(JSON.stringify(config,null,2));set('Copied')}
      catch{set('Clipboard unavailable')}
    }}>Copy scene JSON</button><small role="status">{status}</small></div>
}

export function MotionControls({config,onChange,solo,toggle}:{config:MotionConfig;onChange:(c:MotionConfig)=>void;solo:boolean;toggle:()=>void}){
  const stop=useMotionStop()
  const [inspect,show]=useState(false)
  const patch=(p:Partial<MotionConfig>)=>onChange({...config,...p})
  const svg=['Spotlight','Dots'].includes(config.scene)
  return <div className="motion-panel">
    <div className="studio-rule">Living background</div>
    <div className="effect-gallery">{scenes.map(scene=>
      <button key={scene} aria-pressed={config.scene===scene} onClick={()=>patch({scene})}>
        <i data-thumb={scene}/>{scene}
      </button>)}</div>
    {config.scene!=='Off'&&<>
      <div className="studio-row">
        <button aria-pressed={solo} onClick={toggle}><Eye size={14}/>{solo?'Dashboard':'Scene only'}</button>
        <button onClick={()=>patch({paused:!config.paused})}>{config.paused?<Play size={14}/>:<Pause size={14}/>}{config.paused?'Play scene':'Freeze scene'}</button>
      </div>
      {stop&&<small>{stop} · showing a still frame</small>}
      <div className="palette-row">{Object.entries(palettes).map(([name,colors])=>
        <button key={name} title={name} aria-label={name+' palette'} onClick={()=>patch({colors})}>
          {colors.map(color=><i key={color} style={{background:color}}/>)}
        </button>)}</div>
      <div className="colors">{config.colors.map((color,i)=><label key={i}>
        <input type="color" value={color} aria-label={'Scene color '+(i+1)} onChange={e=>patch({colors:config.colors.map((item,j)=>i===j?e.target.value:item)})}/>
        {color}
      </label>)}</div>
      {([['speed','Speed',0,200],['intensity','Intensity',0,100],['scale','Scale',50,200],['x','Horizontal',0,100],['y','Vertical',0,100],['phase','Phase',0,100]] as const)
        .map(([key,label,min,max])=><label key={key} className="slider">{label}
          <input type="range" aria-label={label} min={min} max={max} value={config[key]} onChange={e=>patch({[key]:Number(e.target.value)})}/><span>{config[key]}%</span>
        </label>)}
      {!svg&&<label>Frame limit<select aria-label="Frame limit" value={config.fps} onChange={e=>patch({fps:Number(e.target.value)})}>
        <option value="12">Eco · 12 fps</option><option value="24">24 fps</option><option value="30">30 fps</option>
      </select></label>}
      <div className="studio-row"><button onClick={()=>show(!inspect)} aria-expanded={inspect}><CodeXml size={15}/>Developer tools</button>
        <button onClick={()=>onChange({...defaultMotion,scene:config.scene})}>Reset</button></div>
      {inspect&&<Inspector config={config}/>}
    </>}
  </div>
}
