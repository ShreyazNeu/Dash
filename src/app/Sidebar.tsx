import {ArrowDown,ArrowUp,CalendarDays,CheckSquare,Folder,History,House,Plus,Settings,X,Badge,PanelLeft,Rows3,Clock,Timer,Gauge} from 'lucide-react'
import {useAllTasks} from '../features/tasks/queries'
import {belongs} from '../features/tasks/areas'
import {usePreferences} from '../features/settings/preferences'
import {chooseArea,useAreas} from '../features/tasks/areas'
import {defaultSidebar} from '../features/settings/studioModel'
import {desktop} from '../lib/db'
import './sidebar.css'
import {Brand,BrandControls} from './Brand'
import type {BrandOptions} from '../features/settings/logo'

const pages=[['Home',House],['Tasks',CheckSquare],['Calendar',CalendarDays],['History',History]] as const
const styles=['Classic','Frost','Slate','Dock','Split','Ice'] as const
const spacingOptions=[
  ['compact','Compact spacing','Tighten gaps between shortcuts',Rows3],
  ['wide','Wider panel','Give names more room',PanelLeft],
] as const
const overviewOptions=[
  ['summary','Task overview','Show the live task counts',Gauge],
  ['agenda','Weekly deadlines','Show due dates at a glance',CalendarDays],
  ['clock','Date and clock','Show the current workday',Clock],
  ['analog','Analog clock','Draw a clock face next to the time',Timer],
] as const
function PreviewToggle({label,detail,Icon,checked,disabled,change}:{
  label:string;detail:string;Icon:typeof Clock;checked:boolean;disabled?:boolean;change:()=>void
}){
  return <label className="side-visual-toggle">
    <span className="side-visual-icon" aria-hidden="true"><Icon size={17}/></span>
    <span className="side-visual-copy"><strong>{label}</strong><small>{detail}</small></span>
    <input type="checkbox" aria-label={label} disabled={disabled} checked={checked} onChange={change}/>
  </label>
}
export type SidebarConfig={
  style:typeof styles[number]
  pins:string[]
  brand:boolean
  logo?:BrandOptions
  clock:boolean
  compact:boolean
  summary?:boolean
  analog?:boolean
  wide?:boolean
  agenda?:boolean
}


type Props={page:string;select:(name:string)=>void;inert:boolean;preview:boolean;config:SidebarConfig}

export function Sidebar({page,select,inert,preview,config}:Props){
  const prefs=usePreferences()
  const {areas,active}=useAreas()
  const shortcuts=config.pins.flatMap(id=>areas.filter(area=>area.id===id))
  const tasks=useAllTasks()
  const open=tasks?.filter(t=>!t.completedAt)??[]
  const split=config.style==='Split'||config.style==='Ice'
  const divided=split&&shortcuts.length>0
  const links=shortcuts.length>0&&<div className="sidebar-links" role="group" aria-label="Pinned work areas">
    <span>Work areas</span>
    {shortcuts.map(area=><button key={area.id} title={area.name} aria-label={'Open area '+area.name}
      aria-pressed={area.id===active.id} onClick={async()=>{await chooseArea(area.id);select('Tasks')}}>
      <Folder size={16}/><span>{area.name}</span><b aria-hidden="true">{Array.from(area.name)[0]}</b>
      <span className="area-count" title="Open tasks">{open.filter(t=>belongs(t,area.id)).length}</span>
    </button>)}
  </div>
  const brand=config.brand&&<Brand options={config.logo} workspace={prefs.workspace}/>
  return <aside id="workspace-sidebar" className="side-panel" inert={inert||preview} data-preview={preview} data-desktop={desktop} data-style={config.style} data-compact={config.compact} data-split={split} data-divided={divided} data-wide={config.wide}>
    {!divided&&brand}
    <nav aria-label="Main">
      {pages.map(([name,Icon])=><button key={name} aria-label={name} title={name} aria-current={page===name?'page':undefined}
        onClick={()=>select(name)}><Icon size={18}/><span>{name}</span></button>)}
      {!split&&links}
      <button aria-label="Settings" title="Settings" aria-current={page==='Settings'?'page':undefined}
        onClick={()=>select('Settings')}><Settings size={18}/><span>Settings</span></button>
    </nav>
    {divided?<div className="side-workspace">
      {brand}
      {links}
    </div>:null}
  </aside>
}

export function SidebarControls({config,onChange}:{config:SidebarConfig;onChange:(config:SidebarConfig)=>void}){
  const {areas}=useAreas()
  const pinned=config.pins.flatMap(id=>areas.filter(a=>a.id===id))
  const available=areas.filter(a=>!config.pins.includes(a.id))
  function move(i:number,step:number){
    const pins=pinned.map(a=>a.id)
    pins.splice(i+step,0,...pins.splice(i,1))
    onChange({...config,pins})
  }
  return <div className="side-controls">
    <div className="side-presets" role="group" aria-label="Sidebar style">
      {styles.map(style=><button key={style} aria-pressed={config.style===style} data-style={style}
        onClick={()=>onChange({...config,style})}>
        <span aria-hidden="true"><i/><i/><i/></span>{style}
      </button>)}
    </div>
    <PreviewToggle label="Workspace logo" detail="Display your mark in the sidebar" Icon={Badge}
      checked={config.brand} change={()=>onChange({...config,brand:!config.brand})}/>
    {config.brand&&<BrandControls options={config.logo} change={logo=>onChange({...config,logo})}/>}
    <div className="side-option-group" role="group" aria-label="Sidebar layout">
      {spacingOptions.map(([key,label,detail,Icon])=><PreviewToggle key={key} label={label} detail={detail} Icon={Icon}
        checked={config[key]??false} change={()=>onChange({...config,[key]:!config[key]})}/>)}
    </div>
    <div className="studio-rule">Work area shortcuts</div>
    {pinned.map(({id,name},i)=><div key={id} className="pinned-area">
      <span title={name}>{name}</span>
      <button aria-label={'Move '+name+' up'} disabled={!i} onClick={()=>move(i,-1)}><ArrowUp size={15}/></button>
      <button aria-label={'Move '+name+' down'} disabled={i===pinned.length-1} onClick={()=>move(i,1)}><ArrowDown size={15}/></button>
      <button aria-label={'Unpin '+name} onClick={()=>onChange({...config,pins:config.pins.filter(p=>p!==id)})}><X size={15}/></button>
    </div>)}
    {available.map(({id,name})=><button className="pin-area" key={id} aria-label={'Pin area '+name}
      onClick={()=>onChange({...config,pins:[...config.pins,id]})}><Plus size={15}/><span>{name}</span></button>)}
    <div className="studio-rule">Home overview</div>
    <div className="side-option-group" role="group" aria-label="Home overview">
      {overviewOptions.map(([key,label,detail,Icon])=><PreviewToggle key={key} label={label} detail={detail} Icon={Icon}
        disabled={key==='analog'&&!config.clock} checked={config[key]??true}
        change={()=>onChange({...config,[key]:!(config[key]??true)})}/>)}
    </div>
    <button className="link" onClick={()=>onChange(defaultSidebar)}>Reset sidebar</button>
  </div>
}
