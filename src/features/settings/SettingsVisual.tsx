import {useId,useLayoutEffect,useRef,useState,type FormEvent,type RefObject} from 'react'
import {Activity,ArrowDownWideNarrow,CalendarClock,CalendarDays,Check,CircleDot,Clock3,Eye,EyeOff,Flag,LayoutGrid,Pin,PinOff,Plus,Timer,X} from 'lucide-react'
import {FieldFeedback} from '../../components/ui/FieldFeedback'
import {db,writeCore} from '../../lib/db'
import {LayoutEditor} from '../home/LayoutEditor'
import {storeLayouts,useLayouts} from '../home/layout'
import {durations,put,usePreferences,type Key} from './preferences'
import {weekdays} from './week'
import type {VisualTab} from './settingsSections'

const colors=['#6ce6bc','#77baff','#be9afa','#f9b25d','#fd838f','#a5b1c6']
const colorLabels=['Mint','Blue','Violet','Amber','Rose','Slate']
const alertText='Could not save. Try again.'
type Notify=(message:string)=>void

type ChoiceProps={
  setting:Key; label:string; choices:readonly string[]; notify:Notify
  help?:string; display?:readonly string[]; kind?:'planet'|'weekday'|'color'|'priority'|'simple'
}
function OptionGlyph({setting,value,kind,index}:{setting:Key;value:string;kind:ChoiceProps['kind'];index:number}){
  if(kind==='color')return <i className="setting-swatch" style={{backgroundColor:value}} aria-hidden="true"/>
  if(kind==='weekday')return <span className="setting-day-mark" aria-hidden="true">{value.slice(0,2)}</span>
  if(kind==='planet')return <span className="setting-progress-icon" data-planet={index===0} aria-hidden="true"><i/><b/></span>
  if(kind==='priority')return <Flag aria-hidden="true" size={16} className={'setting-priority-'+value.toLowerCase()}/>
  if(value==='Show')return <Eye aria-hidden="true" size={15}/>
  if(value==='Hide')return <EyeOff aria-hidden="true" size={15}/>
  if(value==='On'||value==='Off')return <CircleDot aria-hidden="true" size={15}/>
  if(setting==='autoPin')return value==='Yes'?<Pin aria-hidden="true" size={15}/>:<PinOff aria-hidden="true" size={15}/>
  if(setting==='deadlineRange'||setting==='taskView'||setting==='scope')return <CalendarDays aria-hidden="true" size={15}/>
  if(setting==='heatRange')return <Activity aria-hidden="true" size={15}/>
  if(setting==='workloadUnits')return value==='Minutes'?<Clock3 aria-hidden="true" size={15}/>:<LayoutGrid aria-hidden="true" size={15}/>
  if(setting==='sort')return <ArrowDownWideNarrow aria-hidden="true" size={15}/>
  return null
}

function Choices({setting,label,choices,notify,help,display,kind='simple'}:ChoiceProps){
  const id=useId()
  const prefs=usePreferences()
  return <fieldset aria-label={label} aria-describedby={help?id:undefined} className="setting-choice-group" data-kind={kind}>
    <legend>{label}</legend>
    {help&&<p className="setting-hint" id={id}>{help}</p>}
    <div className="setting-option-grid">
      {choices.map((value,index)=><label key={value} className="setting-option">
        <input className="sr-only" type="radio" name={id} value={value} checked={prefs[setting]===value}
          onChange={async()=>{
            try{await put(setting,value);notify(label+' saved.')}catch{notify(alertText)}
          }}/>
        <OptionGlyph setting={setting} value={value} kind={kind} index={index}/>
        <span>{display?.[index]??value}</span>
      </label>)}
    </div>
  </fieldset>
}

function ValueField({setting,label,notify,help}:{setting:'category'|'estimate'|'weeklyGoal';label:string;notify:Notify;help:string}){
  const id=useId()
  const prefs=usePreferences()
  async function save(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    const value=String(new FormData(event.currentTarget).get(setting)).trim()
    try{await put(setting,value);notify(label+' saved.')}catch{notify(alertText)}
  }
  return <form key={prefs[setting]} className="setting-value-form" onSubmit={save}>
    <label htmlFor={id}>{label}</label>
    <p className="setting-hint" id={id+'-help'}>{help}</p>
    <div className="setting-inline-field">
      <input id={id} aria-describedby={id+'-help'} name={setting} defaultValue={prefs[setting]} maxLength={80} placeholder="Optional"
        type={setting==='category'?'text':'number'} min={1} max={setting==='weeklyGoal'?999:undefined}/>
      <button type="submit" className="control">Save</button>
    </div>
  </form>
}

function HomeLayouts({notify}:{notify:Notify}){
  const layouts=useLayouts()
  if(!layouts)return null
  return <section className="setting-preview-panel" aria-label="Dashboard layouts">
    <div className="setting-preview-head"><div><h3>Dashboard layouts</h3><p>Switch layouts or open the visual editor.</p></div><LayoutEditor layouts={layouts}/></div>
    <div className="setting-layout-grid" role="group" aria-label="Current layout">
      {layouts.items.map(layout=><button type="button" className="setting-layout-pick" key={layout.name} aria-pressed={layout.name===layouts.active}
        onClick={async()=>{
          try{await storeLayouts({...layouts,active:layout.name});notify('Layout selected.')}catch{notify(alertText)}
        }}>
        <span className="setting-layout-sketch" aria-hidden="true" data-compact={layout.compact}>
          {layout.tiles.filter(tile=>!tile.hidden).map(tile=><i key={tile.id} style={{gridColumn:'span '+tile.width}}/>)}
        </span>
        <span>{layout.name}{layout.name===layouts.active&&<Check size={15} aria-hidden="true"/>}</span>
      </button>)}
    </div>
  </section>
}

function HomePrefs({notify}:{notify:Notify}){
  const common={notify}
  return <>
    <HomeLayouts notify={notify}/>
    <div className="setting-choice-columns">
      <Choices {...common} setting="focusStats" label="Pinned task summary" choices={['Show','Hide']} help="Show the count, estimated time and high-priority pins."/>
      <Choices {...common} setting="progressView" label="Progress visual" choices={['Planet + gauge','Gauge only']} kind="planet"/>
      <Choices {...common} setting="motion" label="Planet rotation" choices={['On','Off']}/>
      <Choices {...common} setting="scope" label="Progress range" choices={['All tasks','Due today','Today + backlog']}/>
      <Choices {...common} setting="heatRange" label="Activity weeks" choices={['8','12','16']} display={['8 weeks','12 weeks','16 weeks']}/>
      <Choices {...common} setting="deadlineRange" label="Deadline filter" choices={['Upcoming','Today','Overdue']}/>
      <Choices {...common} setting="workloadUnits" label="Workload by category" choices={['Minutes','Tasks']}/>
    </div>
  </>
}

function TaskPrefs({notify}:{notify:Notify}){
  const prefs=usePreferences()
  const common={notify}
  return <>
    <section className="setting-preview-panel" aria-label="New task preview">
      <div className="setting-preview-head"><div><h3>New task preview</h3><p>Shows the defaults applied to a new task, not a saved task.</p></div><div className="setting-preview-icon"><Flag aria-hidden="true" size={20}/></div></div>
      <div className="setting-task-example" style={{borderInlineStartColor:prefs.color}}>
        <CircleDot size={17} aria-hidden="true"/><div><strong>Example task</strong><p>{prefs.category||'No category'} · {prefs.estimate?prefs.estimate+' min':'No estimate'}</p></div>
        <span className={'setting-priority-'+prefs.priority.toLowerCase()}>{prefs.priority}</span>
        {prefs.autoPin==='Yes'&&<span className="setting-preview-pin"><Pin size={14} aria-hidden="true"/> Pinned</span>}
      </div>
    </section>
    <div className="setting-choice-columns">
      <Choices {...common} setting="priority" label="Priority" choices={['High','Normal','Low']} kind="priority"/>
      <Choices {...common} setting="color" label="Task color" choices={colors} display={colorLabels} kind="color"/>
      <ValueField {...common} setting="category" label="Category" help="Leave blank if new tasks should have no default category."/>
      <ValueField {...common} setting="estimate" label="Estimated minutes" help="Leave blank to keep the default estimate unset."/>
      <Choices {...common} setting="autoPin" label="Pin new tasks" choices={['Yes','No']}/>
      <Choices {...common} setting="taskView" label="Home task view" choices={['All','Today','Week','Someday']}/>
      <Choices {...common} setting="sort" label="Initial order" choices={['Newest','Priority','Due date','Estimate']}/>
      <Choices {...common} setting="tagDisplay" label="Tags on rows" choices={['Show','Hide']}/>
      <Choices {...common} setting="fieldDisplay" label="Custom values on rows" choices={['Show','Hide']}/>
    </div>
  </>
}

function Sessions({initial,notify,restoreEntryFocusRef}:{initial:string;notify:Notify;restoreEntryFocusRef:RefObject<boolean>}){
  const id=useId()
  const entryRef=useRef<HTMLInputElement>(null)
  const [list,setList]=useState(()=>durations(initial))
  const [entry,setEntry]=useState('')
  const [error,setError]=useState('')
  const [saveError,setSaveError]=useState('')
  const [saving,setSaving]=useState(false)
  // Saving replaces this editor with its persisted list. Resume at its input, not the page root.
  useLayoutEffect(()=>{
    if(restoreEntryFocusRef.current&&document.activeElement===document.body)entryRef.current?.focus()
    restoreEntryFocusRef.current=false
  },[restoreEntryFocusRef])
  const changed=list.join(', ')!==durations(initial).join(', ')
  const durationHint='Enter a whole number from 1 to 999 minutes.'
  function rejectDuration(message:string){
    setError(message)
    entryRef.current?.focus()
  }
  function add(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    if(!/^[1-9]\d{0,2}$/.test(entry))return rejectDuration(durationHint)
    if(list.includes(entry))return rejectDuration(entry+' minutes is already in your list. Choose a different duration.')
    if([...list,entry].join(', ').length>80)return rejectDuration('Remove a duration before adding another.')
    setList([...list,entry]);setEntry('');setError('');setSaveError('')
  }
  async function save(trigger:HTMLButtonElement){
    restoreEntryFocusRef.current=document.activeElement===trigger
    setSaving(true)
    setSaveError('')
    try{
      await writeCore(()=>db.transaction('rw',db.settings,async()=>{
        await put('sessions',list.join(', '))
        await put('minutes',list[0])
      }))
      notify('Session lengths saved.')
    }catch{
      if(restoreEntryFocusRef.current&&document.activeElement===document.body)entryRef.current?.focus()
      restoreEntryFocusRef.current=false
      setSaveError('Could not save timer lengths. Check available browser storage and try again.')
    }finally{setSaving(false)}
  }
  return <section className="setting-session-panel" aria-label="Session lengths in minutes">
    <div className="setting-preview-head">
      <div><h3>Session lengths in minutes</h3><p>Choose a duration as the default, or add your own.</p></div>
      <div className="setting-preview-icon"><Timer aria-hidden="true" size={19}/></div>
    </div>
    <ul className="setting-session-list">
      {list.map((duration,index)=><li key={duration} data-default={index===0}>
        {index===0?<span>{duration} min <b>Default</b></span>:
          <button type="button" aria-label={'Make '+duration+' minutes the default'} onClick={()=>{setList([duration,...list.filter(v=>v!==duration)]);setError('');setSaveError('')}}>{duration} min</button>}
        {list.length>1&&<button type="button" className="setting-duration-remove" aria-label={'Remove '+duration+' minutes'}
          onClick={()=>{setList(list.filter(v=>v!==duration));setError('');setSaveError('')}}><X size={14} aria-hidden="true"/></button>}
      </li>)}
    </ul>
    <div className="setting-session-actions">
      <form onSubmit={add}><label className="sr-only" htmlFor={id}>New session length</label>
        <input id={id} ref={entryRef} type="number" min={1} max={999} required value={entry} placeholder="Minutes"
          aria-invalid={error?true:undefined} aria-describedby={error?id+'-feedback':undefined}
          onInvalid={e=>{e.preventDefault();rejectDuration(durationHint)}}
          onChange={e=>{setEntry(e.target.value);setError('')}}/>
        <button type="submit" className="control"><Plus size={15} aria-hidden="true"/>Add duration</button>
        <FieldFeedback id={id+'-feedback'}>{error}</FieldFeedback>
      </form>
      <button type="button" className="add" disabled={!changed||saving} onClick={event=>void save(event.currentTarget)}>Save timer lengths</button>
      <FieldFeedback className="setting-session-save-feedback">{saveError}</FieldFeedback>
    </div>
  </section>
}
function FocusPrefs({notify}:{notify:Notify}){
  const prefs=usePreferences()
  const restoreEntryFocusRef=useRef(false)
  const start=Math.max(0,weekdays.indexOf(prefs.weekStart))
  const week=[...weekdays.slice(start),...weekdays.slice(0,start)]
  return <>
    <section className="setting-preview-panel" aria-label="Weekly focus preview">
      <div className="setting-preview-head"><div><h3>Your week</h3><p>{prefs.weeklyGoal?'Goal: '+prefs.weeklyGoal+' completed tasks per week.':'No weekly task goal set.'}</p></div><div className="setting-preview-icon"><CalendarClock size={20} aria-hidden="true"/></div></div>
      <ol className="setting-week">{week.map((d,i)=><li key={d} aria-current={i===0?'true':undefined} title={d}>{d.slice(0,3)}</li>)}</ol>
      <p className="setting-hint">Starts on {week[0]}. Only completed tasks count toward your goal.</p>
    </section>
    <div className="setting-choice-columns">
      <Choices setting="weekStart" label="First day of week" choices={weekdays} kind="weekday" notify={notify}/>
      <Choices setting="timer" label="Focus timer" choices={['Show','Hide']} notify={notify}/>
      <ValueField setting="weeklyGoal" label="Tasks per week" help="Leave blank to remove the weekly goal." notify={notify}/>
    </div>
    <Sessions initial={prefs.sessions} key={prefs.sessions} notify={notify} restoreEntryFocusRef={restoreEntryFocusRef}/>
  </>
}

export function VisualPreferences({tab,notify}:{tab:VisualTab;notify:Notify}){
  switch(tab){
    case 'Home cards':return <HomePrefs notify={notify}/>
    case 'Task defaults':return <TaskPrefs notify={notify}/>
    case 'Focus & goals':return <FocusPrefs notify={notify}/>
  }
}
