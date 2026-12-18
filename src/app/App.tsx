import {Calendar} from '../features/calendar/Calendar'
import {day} from '../lib/date'
import {DayStrip} from '../features/home/DayStrip'
import {useId,useLayoutEffect,useRef,useState} from 'react'
import {Moon,Sun,Plus,SlidersHorizontal,ChevronDown} from 'lucide-react'
import {useToday} from '../lib/useToday'
import {Sidebar} from './Sidebar'
import {Living,SceneToggle} from '../features/settings/Living'
import {Home} from '../features/home/Home'
import {History} from '../features/history/History'

import {TaskEditor} from '../features/tasks/TaskEditor'
import {useAllTasks,categoriesOf} from '../features/tasks/queries'
import {Folder} from '../features/backup/Folder'
import {SettingsPanel} from '../features/settings/Settings'
import {useTheme,setTheme} from '../features/settings/queries'
import {PanelLeftClose,PanelLeftOpen} from 'lucide-react'
import {useAreaData,AreasContext} from '../features/tasks/areas'
import {usePreferenceData,PreferencesContext} from '../features/settings/preferences'
import {LayoutEditor} from '../features/home/LayoutEditor'
import {useLayouts,storeLayouts,type Layouts} from '../features/home/layout'
import {AreaSelect} from '../features/tasks/AreaControls'
import {TaskSpace} from '../features/tasks/TaskSpace'
import {Search} from './Search'
import '../forms.css'
import './workspace.css'
import '../features/home/home.css'
import {AppearanceMenu,Wallpaper} from '../features/settings/Appearance'
import './themes.css'
import './themeCharacter.css'
import {activePreset} from '../features/settings/themePresets'
import {GalleryPreview} from '../features/home/Gallery'
import {Studio} from '../features/settings/Studio'
import {capture,useDesign,defaultSidebar,type Design} from '../features/settings/studioModel'
import type {Id} from '../features/home/layout'
import {Paintbrush} from 'lucide-react'
import './studio.css'
import './depth.css'
import './toolbar.css'
import {revealTheme,themeIsLight} from './themeReveal'
import {useSidebarMotion} from './useSidebarMotion'
import {FieldFeedback} from '../components/ui/FieldFeedback'

type Route={page:string;taskId?:string;focusAgenda?:boolean}

export default function App(){
  const [draft,setDraft]=useState<Layouts>()
  const [savingLayout,markSavingLayout]=useState(false)
  const [layoutIssue,reportLayoutIssue]=useState('')
  const layoutMessageId=useId()
  const customizationTrigger=useRef<HTMLButtonElement>(null)
  const cancelArrange=useRef<HTMLButtonElement>(null)
  const saveArrange=useRef<HTMLButtonElement>(null)
  const wasArranging=useRef(false)
  const arranging=!!draft
  useLayoutEffect(()=>{
    if(arranging){wasArranging.current=true;cancelArrange.current?.focus()}
    else if(wasArranging.current){wasArranging.current=false;customizationTrigger.current?.focus()}
  },[arranging])
  useLayoutEffect(()=>{
    if(layoutIssue&&!savingLayout)saveArrange.current?.focus({preventScroll:true})
  },[layoutIssue,savingLayout])
  function adjust(layout?:Layouts){
    setDraft(layout)
    reportLayoutIssue('')
  }
  async function saveAdjustment(){
    if(!draft||savingLayout)return
    markSavingLayout(true)
    reportLayoutIssue('')
    try{await storeLayouts(draft);adjust()}
    catch{reportLayoutIssue('Could not save layout. Your changes are still here. Try again.')}
    finally{markSavingLayout(false)}
  }
  const [selectedDate,setDate]=useState(()=>day())
  const [route,setRoute]=useState<Route>({page:'Home'})
  const select=(page:string)=>setRoute({page})
  function openCalendar(value:string){
    setDate(value)
    setRoute({page:'Calendar',focusAgenda:true})
  }
  const openTask=(taskId:string)=>setRoute({page:'Tasks',taskId})
  const [tab,setTab]=useState('Appearance')
  const savedLight=useTheme()
  const savedPrefs=usePreferenceData()
  const active=useDesign(savedPrefs.studioId)
  const [preview,edit]=useState<Design>()
  // The studio uses Home as a preview canvas, not as a navigation action.
  const {page,taskId,focusAgenda}:Route=preview?{page:'Home'}:route
  const customizationMenu=useRef<HTMLDivElement>(null)
  const studioScroll=useRef<number|null>(null)
  useLayoutEffect(()=>{
    if(preview||studioScroll.current===null)return
    window.scrollTo(0,studioScroll.current)
    studioScroll.current=null
    customizationTrigger.current?.focus({preventScroll:true})
  },[preview])
  const openSidebarMode=useRef<'Expanded'|'Icons'>('Expanded')
  useLayoutEffect(()=>{
    if(savedPrefs.sidebar==='Icons'||savedPrefs.sidebar==='Expanded')openSidebarMode.current=savedPrefs.sidebar
  },[savedPrefs.sidebar])
  const [panel,setPanel]=useState('Cards')
  const [solo,setSolo]=useState(false)
  const design=preview??active
  const [paused,setPaused]=useState<boolean>()
  const motion=design?.motion
  const frozen=preview?motion?.paused:paused??motion?.paused
  const [target,pick]=useState<Id>('focus')
  const prefs=preview?{...savedPrefs,...preview.base}:savedPrefs
  const light=preview?preview.base.theme==='light':savedLight
  const preset=preview?undefined:activePreset(prefs)
  const toggleSidebar=useSidebarMotion(prefs.sidebar,prefs.motionIntensity,!preview)
  const areas=useAreaData()
  const layouts=useLayouts()
  const tasks=useAllTasks()
  const ThemeIcon=light?Moon:Sun
  const today=useToday()
  const greeting=today.getHours()<12?'Good morning':today.getHours()<18?'Good afternoon':'Good evening'
  const subtitle=prefs.subtitle.trim()
  const customSubtitle=subtitle.toLowerCase()==='work dashboard'?'':subtitle
  if(!areas)return <p role="status">Loading workspace…</p>
  return <AreasContext.Provider value={areas}><PreferencesContext.Provider value={prefs}><div className={light?'shell light':'shell'} data-intensity={prefs.motionIntensity} data-accent={prefs.accent} data-corners={prefs.corners}
    data-look={prefs.look} data-background={prefs.background} data-surface={prefs.surface}
    data-preset={preset?.id} data-texture={preset?.values.cardTexture===prefs.cardTexture?prefs.cardTexture:undefined}
    data-solo={!!preview&&panel==='Motion'&&solo&&motion?.scene!=='Off'} data-panel={preview?panel:undefined}
    data-sidebar={prefs.sidebar} data-density={prefs.density} data-size={prefs.size}>
    <Wallpaper background={prefs.background} override={(preview??active)?.wallpaper}/>
    {motion&&motion.scene!=='Off'&&<Living config={{...motion,paused:!!frozen}}/>}
    <a className="skip-link" href="#main">Skip to main content</a>
    <Sidebar config={design?.rail??defaultSidebar} page={page} select={select} inert={!!draft||!!preview||prefs.sidebar==='Closed'} preview={!!preview&&panel==='Sidebar'}/>
    <main id="main" tabIndex={-1} data-studio={!!preview}>
      {preview?null:draft?<div className="toolbar adjusting" role="group" aria-label="Adjust Home">
        <strong>Adjust Home</strong><small>Drag corners to resize or use arrow keys. Double-click for auto height.</small>
        <button ref={cancelArrange} className="control ml-auto" disabled={savingLayout} onClick={()=>adjust()}>Cancel</button>
        <button ref={saveArrange} className="add" disabled={savingLayout} aria-describedby={layoutIssue?layoutMessageId:undefined}
          onClick={()=>void saveAdjustment()}>{savingLayout?'Saving…':'Save layout'}</button>
        {layoutIssue&&<FieldFeedback id={layoutMessageId} className="basis-full">{layoutIssue}</FieldFeedback>}
      </div>:<div className="toolbar workspace-actions" role="group" aria-label="Workspace actions">
        <div className="workspace-context" role="group" aria-label="Workspace context">
          <button className="control" aria-controls="workspace-sidebar" aria-expanded={prefs.sidebar!=='Closed'} aria-label={prefs.sidebar==='Closed'?'Show sidebar':'Close sidebar'} title={prefs.sidebar==='Closed'?'Show sidebar':'Close sidebar'} onClick={event=>toggleSidebar(event.currentTarget,prefs.sidebar==='Closed'?openSidebarMode.current:'Closed')}>{prefs.sidebar==='Closed'?<PanelLeftOpen size={18}/>:<PanelLeftClose size={18}/>}</button>
          <Search/>
          {(page==='Home'||page==='History'||page==='Calendar')&&<AreaSelect/>}
        </div>
        <div className="workspace-quick-add"><TaskEditor defaultDate={page==='Calendar'?selectedDate:undefined} categories={categoriesOf(tasks??[])} trigger={<><Plus size={17}/>Quick add</>}/></div>
        {motion&&motion.scene!=='Off'&&<SceneToggle paused={!!frozen} toggle={()=>setPaused(!frozen)}/>}
        <button ref={customizationTrigger} className="control customization-trigger" type="button" popoverTarget="workspace-customization">
          <SlidersHorizontal size={16}/>Customization<ChevronDown size={14} className="customization-chevron"/>
        </button>
        <div id="workspace-customization" className="customization-menu" ref={customizationMenu} role="group" aria-label="Customization options" popover="auto" onKeyDown={event=>{
          if(event.key==='Escape'&&!event.defaultPrevented&&!(event.target as HTMLElement).closest('dialog[open]')){
            event.preventDefault()
            event.currentTarget.hidePopover()
            customizationTrigger.current?.focus({preventScroll:true})
          }
        }}>
          {layouts&&page==='Home'&&<>
            {layouts.items.length>1&&<select aria-label="Active layout" value={layouts.active} onChange={e=>storeLayouts({...layouts,active:e.target.value})}>
              {layouts.items.map(l=><option key={l.name}>{l.name}</option>)}</select>}
            <LayoutEditor layouts={layouts} adjust={adjust} triggerClassName="customization-item"/>
          </>}
          {layouts&&<button className="control customization-item" type="button" onClick={()=>{
            customizationMenu.current?.hidePopover()
            const layout=layouts.items.find(l=>l.name===layouts.active)!
            pick(layout.tiles.find(t=>!t.hidden)!.id)
            setPanel('Cards');setSolo(false)
            edit({visual:active?.visual,motion:active?.motion,rail:active?.rail,wallpaper:active?.wallpaper,id:active?.id??'',name:active?.name??'',cards:active?.cards??{},base:capture(savedPrefs,!!savedLight)})
            studioScroll.current=window.scrollY
            // A calendar handoff already focused its agenda before the studio opened.
            if(route.focusAgenda)setRoute({...route,focusAgenda:false})
            window.scrollTo(0,0)
          }}><Paintbrush size={16}/>Theme Studio</button>}
          <AppearanceMenu/>
          <button className="control customization-item" type="button" onClick={event=>{
            void revealTheme(event.currentTarget,!!light,()=>setTheme(!light),()=>themeIsLight()===!light,event).catch(()=>{})
            customizationMenu.current?.hidePopover()
            customizationTrigger.current?.focus({preventScroll:true})
          }}><ThemeIcon size={17}/>{light?'Use dark theme':'Use light theme'}</button>
        </div>
      </div>}
      {preview&&panel==='3D'?<GalleryPreview design={preview} paper={!!light} today={today}/>:
        page!=='Home'?<header><h1>{page}</h1></header>:
        prefs.greeting==='Show'?<header><h1>{greeting}.</h1>{customSubtitle&&<div className="eyebrow"><i aria-hidden="true"/>{customSubtitle}</div>}</header>:
        <h1 className="sr-only">Home</h1>}
      {page==='Home'&&!(preview&&panel==='3D')&&<DayStrip openCalendar={openCalendar} config={design?.rail??defaultSidebar} today={today} openTasks={()=>select('Tasks')} inert={!!draft||!!preview}/>}
      {page==='Home'&&!(preview&&panel==='3D')&&<Home openTask={!preview&&!draft?openTask:undefined} openCalendar={!preview&&!draft?openCalendar:undefined} saved={layouts} design={preview??active} pick={preview?id=>{pick(id);setPanel('Cards');setSolo(false)}:undefined} selected={target} today={today} paper={!!light} draft={draft} adjust={adjust}/>}
      {page==='Calendar'&&<Calendar selected={selectedDate} select={setDate} today={today} openTask={openTask} focusAgenda={focusAgenda}/>}
      {page==='Tasks'&&<TaskSpace key={taskId??'tasks'} openedTask={taskId} openCalendar={openCalendar}/>}
      {page==='History'&&<History/>}
      {page==='Settings'&&<SettingsPanel tab={tab} select={setTab}/>}
      <Folder visible={page==='Settings'&&tab==='Backup'}/>
    </main>
    {preview&&layouts&&<Studio panel={panel} setPanel={p=>{setPanel(p);setSolo(false)}} solo={solo} toggle={()=>setSolo(!solo)} value={preview} edit={edit} selected={target} pick={pick}
      tiles={layouts.items.find(l=>l.name===layouts.active)!.tiles} close={()=>{setPaused(undefined);edit(undefined)}}/>}
  </div></PreferencesContext.Provider></AreasContext.Provider>
}
