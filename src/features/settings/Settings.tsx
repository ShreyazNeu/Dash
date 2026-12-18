import {useLayoutEffect,useRef,useState} from 'react'
import {RotateCcw} from 'lucide-react'
import {writeCore} from '../../lib/db'
import {Card} from '../../components/ui/card'
import {BackupPanel} from '../backup/BackupPanel'
import {FieldSettings} from '../tasks/FieldControls'
import {Appearance} from './Appearance'
import {PresetThemes} from './PresetThemes'
import {AppearancePreferences} from './AppearancePreferences'
import {setTheme} from './queries'
import {reset,type Key} from './preferences'
import {AreaControls} from '../tasks/AreaControls'
import {Management} from './Management'
import {Startup} from './Startup'
import {VisualPreferences} from './SettingsVisual'
import {SettingsSearch} from './SettingsSearch'
import type {SettingResult} from './settingsSearchIndex'
import {isVisualTab,settingsDescription,settingsTabs} from './settingsSections'
import './settingsVisual.css'

const resetKeys:Record<string,Key[]>={
  Appearance:[
    'workspace','subtitle','size','density','corners','sidebar','greeting','clock','seconds','dateFormat',
    'studioId','presetId','cardTexture','motionIntensity','look','background','surface','accent','weeklyChart','gauge','breakdown',
  ],
  'Home cards':['focusStats','progressView','motion','scope','heatRange','deadlineRange','workloadUnits'],
  'Task defaults':['priority','color','category','estimate','autoPin','taskView','sort','tagDisplay','fieldDisplay'],
  'Focus & goals':['weekStart','weeklyGoal','timer','sessions','minutes'],
}
export function SettingsPanel({tab,select}:{tab:string;select:(tab:string)=>void}){
  const [notice,notify]=useState('')
  const [confirmReset,askReset]=useState(false)
  const [resetting,setResetting]=useState(false)
  const resetTrigger=useRef<HTMLButtonElement>(null)
  const panelRef=useRef<HTMLDivElement>(null)
  const pendingJumpRef=useRef<SettingResult|undefined>(undefined)
  const [search,setSearch]=useState('')
  const [jump,setJump]=useState(0)
  const keys=resetKeys[tab]

  useLayoutEffect(()=>{
    const next=pendingJumpRef.current
    const panel=panelRef.current
    if(!next||next.section!==tab||!panel)return
    pendingJumpRef.current=undefined
    const scope=next.outsidePanel?panel.closest('main'):panel
    const match=next.selector?scope?.querySelector<HTMLElement>(next.selector):undefined
    const target=match&&match.getClientRects().length&&!match.matches(':disabled')?match:
      panel.querySelector<HTMLElement>('[data-slot="card"] h2')??panel.querySelector<HTMLElement>('.settings-tabs [aria-pressed=true]')
    if(!target)return
    if(!target.matches('button,input,select,textarea,summary,a[href],[tabindex]'))target.tabIndex=-1
    target.focus({preventScroll:true})
    target.scrollIntoView({block:'nearest',inline:'nearest'})
  },[jump,tab])

  function openTab(name:string){
    notify('');askReset(false);select(name)
  }
  function jumpTo(result:SettingResult){
    if(resetting)return
    pendingJumpRef.current=result
    setSearch('')
    setJump(previous=>previous+1)
    openTab(result.section)
  }
  async function applyReset(trigger:HTMLButtonElement){
    const restoreFocus=document.activeElement===trigger
    setResetting(true)
    try{
      await writeCore(async()=>{
        await reset(keys)
        if(tab==='Appearance')await setTheme(false)
      })
      notify('Defaults restored.')
    }catch{notify('Could not restore defaults. Try again.')}
    finally{
      setResetting(false);askReset(false)
      if(restoreFocus&&(document.activeElement===trigger||document.activeElement===document.body))resetTrigger.current?.focus()
    }
  }
  return <div className="settings visual-settings" ref={panelRef}>
    <SettingsSearch query={search} setQuery={setSearch} choose={jumpTo} disabled={resetting}/>
    <nav className="settings-tabs" aria-label="Settings sections">{settingsTabs.map(({name,icon:Icon,detail})=>
      <button type="button" key={name} aria-label={name} aria-pressed={tab===name} disabled={resetting}
        onClick={()=>openTab(name)}>
        <span className="setting-tab-icon" aria-hidden="true"><Icon size={17}/></span>
        <span className="setting-tab-copy"><strong>{name}</strong><small>{detail}</small></span>
      </button>)}</nav>
    {tab==='Work areas'&&<Card><h2>Work areas</h2><AreaControls/><small>Choose an area to change its stages and charts. The selection also filters Home, Tasks and History.</small></Card>}
    {tab==='Fields & labels'&&<><Card><FieldSettings/></Card><Management/></>}
    {tab==='Preset Themes'&&<PresetThemes/>}
    {tab==='Backup'&&<BackupPanel/>}
    {tab==='Startup'&&<Startup/>}
    {keys&&<Card key={tab} className={isVisualTab(tab)?'settings-visual-card':'settings-appearance-card'}>
      <div className="settings-visual-heading"><div><h2>{tab}</h2>{isVisualTab(tab)&&<p>{settingsDescription(tab)}</p>}</div>
        <button ref={resetTrigger} className="mini-action" type="button" onClick={()=>{notify('');askReset(!confirmReset)}} aria-expanded={confirmReset}><RotateCcw size={14} aria-hidden="true"/>Reset section</button>
      </div>
      {confirmReset&&<div className="settings-reset" aria-label="Confirm defaults">
        <p>Restore defaults for {tab}? Tasks and saved layouts stay unchanged.</p>
        <button type="button" disabled={resetting} onClick={()=>{askReset(false);resetTrigger.current?.focus()}}>Cancel reset</button>
        <button type="button" disabled={resetting} className="danger" onClick={event=>void applyReset(event.currentTarget)}>Restore defaults</button>
      </div>}
      {tab==='Appearance'&&<><Appearance/><AppearancePreferences notice={notify}/></>}
      {isVisualTab(tab)&&<VisualPreferences tab={tab} notify={notify}/>}
      <p role="status">{notice}</p>
    </Card>}
  </div>
}
