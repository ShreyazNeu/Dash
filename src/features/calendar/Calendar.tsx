import {useId,useLayoutEffect,useRef,useState,type KeyboardEvent} from 'react'
import {useLiveQuery} from 'dexie-react-hooks'
import {CalendarDays,ChevronLeft,ChevronRight,Clock3,CalendarPlus,CalendarClock,Inbox} from 'lucide-react'
import {Card} from '../../components/ui/card'
import {SegmentedControl} from '../../components/ui/SegmentedControl'
import {db,writeCore} from '../../lib/db'
import {day,dateOf} from '../../lib/date'
import {useWeek} from '../settings/week'
import {usePreferences} from '../settings/preferences'
import {useChoice} from '../settings/queries'
import {TaskEditor} from '../tasks/TaskEditor'
import {byDueDate,categoriesOf,toggleTask,useTasks} from '../tasks/queries'
import type {Task} from '../tasks/model'
import {summarize,validCapacity} from '../home/workload'
import {ScheduleDialog} from './ScheduleDialog'
import {calendarMax,calendarMin,calendarYear,localClock} from './schedule'
import './calendar.css'

// Parse numeric fields so leading/trailing calendar cells can cross a four-digit year boundary.
const local=(s:string)=>{
  const [year,month,date]=s.split('-').map(Number)
  return new Date(year,month-1,date,12)
}
const views=[['Month','Month'],['Week','Week']] as const
const shift=(date:Date,n:number)=>new Date(date.getFullYear(),date.getMonth(),date.getDate()+n,12)
const format=(date:Date,options:Intl.DateTimeFormatOptions)=>date.toLocaleDateString('en',options)
function nextMonth(d:Date,n:number){
  const last=new Date(d.getFullYear(),d.getMonth()+n+1,0).getDate()
  return new Date(d.getFullYear(),d.getMonth()+n,Math.min(last,d.getDate()),12)
}
function weekHeading(first:Date,last:Date){
  const start=format(first,{month:'short',day:'numeric',year:first.getFullYear()===last.getFullYear()?undefined:'numeric'})
  const end=format(last,{month:first.getMonth()===last.getMonth()&&first.getFullYear()===last.getFullYear()?undefined:'short',day:'numeric'})
  return start+' – '+end+', '+last.getFullYear()
}

export function Calendar({selected,select,today,openTask,focusAgenda}:{selected:string;select:(value:string)=>void;today:Date;openTask:(id:string)=>void;focusAgenda?:boolean}){
  const tasks=useTasks()
  const prefs=usePreferences()
  const [view,setView]=useChoice('calendarView',['Month','Week'])
  const [filter,setFilter]=useState('All')
  const [error,fail]=useState('')
  const [message,announce]=useState('')
  const [drag,setDrag]=useState<Task>()
  const [editing,setEditing]=useState<Task>()
  const heading=useRef<HTMLHeadingElement>(null)
  const grid=useRef<HTMLDivElement>(null)
  const hintId=useId()
  const pendingFocus=useRef<string>(undefined)
  const focused=useRef(false)
  const loaded=!!tasks
  useLayoutEffect(()=>{
    if(focusAgenda&&loaded&&!focused.current){
      focused.current=true
      heading.current?.focus()
    }
  },[focusAgenda,loaded])
  useLayoutEffect(()=>{
    if(pendingFocus.current!==selected)return
    pendingFocus.current=undefined
    grid.current?.querySelector<HTMLButtonElement>('[data-calendar-date="'+selected+'"]')?.focus()
  },[selected])
  const capacity=useLiveQuery(async()=> (await db.settings.get('capacityWeek'))?.value)
  const date=local(selected)
  const todayKey=day(today)
  const weekly=view==='Week'
  const start=useWeek(weekly?date:new Date(date.getFullYear(),date.getMonth(),1,12))
  const first=local(start[0])
  const size=weekly?7:Math.ceil((new Date(date.getFullYear(),date.getMonth()+1,0).getDate()+start.findIndex(s=>local(s).getDate()===1))/7)*7
  const days=Array.from({length:size},(_,i)=>day(shift(first,i)))
  if(!tasks)return <p role="status">Loading calendar.</p>
  const categories=categoriesOf(tasks)
  const grouped=new Map<string,Task[]>()
  for(const t of tasks){
    const key=t.dueAt?dateOf(t.dueAt):''
    const list=grouped.get(key)??[]
    list.push(t)
    grouped.set(key,list)
  }
  const scheduled=(s:string)=>(grouped.get(s)??[]).filter(t=>filter==='All'||(filter==='Done')===!!t.completedAt)
    .sort(byDueDate)
  const agenda=scheduled(selected)
  const inbox=(grouped.get('')??[]).filter(t=>!t.completedAt)
  const info=summarize(tasks,[selected],'Category','Minutes')
  const minutes=info.remaining+info.completed
  const limit=validCapacity(capacity)?capacity[date.getDay()]:null
  const over=limit!==null&&minutes>limit
  const meterFill=limit===null?0:Math.min(1,minutes/Math.max(1,limit))
  const missing=info.missing+info.doneMissing
  const time=(t:Task)=>new Date(t.dueAt!).toLocaleTimeString('en',{hour:'2-digit',minute:'2-digit',hour12:prefs.clock==='12 hour'})
  const period=weekly?weekHeading(first,shift(first,6)):format(date,{month:'long',year:'numeric'})
  function periodTarget(n:number){
    if(!weekly)return nextMonth(date,n)
    const target=shift(date,n*7)
    if(calendarYear(target))return target
    // A week can overlap the first or last supported day without the same weekday being in range.
    return shift(first,n*7+(n<0?6:0))
  }
  const jump=(n:number)=>{
    const target=periodTarget(n)
    if(calendarYear(target))select(day(target))
  }
  function moveDateFocus(event:KeyboardEvent<HTMLButtonElement>,from:Date){
    if(event.altKey||event.ctrlKey||event.metaKey)return
    const dayOffset=(from.getDay()-first.getDay()+7)%7
    const rtl=getComputedStyle(event.currentTarget).direction==='rtl'
    const offsets:Record<string,number>={ArrowLeft:rtl?1:-1,ArrowRight:rtl?-1:1,ArrowUp:-7,ArrowDown:7,Home:-dayOffset,End:6-dayOffset}
    let target:Date
    if(Object.hasOwn(offsets,event.key))target=shift(from,offsets[event.key])
    else if(event.key==='PageUp'||event.key==='PageDown')target=nextMonth(from,(event.key==='PageUp'?-1:1)*(event.shiftKey?12:1))
    else return
    event.preventDefault()
    if(!calendarYear(target)){
      if(event.key==='Home')target=local(calendarMin)
      else if(event.key==='End')target=local(calendarMax)
      else return
    }
    const key=day(target)
    if(key===selected)return
    pendingFocus.current=key
    select(key)
  }
  async function move(t:Task,target:string,clock=localClock(t.dueAt)){
    fail('')
    announce('')
    const d=new Date(target+'T'+clock)
    if(!calendarYear(d)||day(d)!==target||localClock(d.toISOString())!==clock){
      return 'That local date or time is unavailable. Choose another date or time.'
    }
    // Minute-only fields cannot represent imported seconds or the later DST occurrence.
    const unchanged=!!t.dueAt&&dateOf(t.dueAt)===target&&localClock(t.dueAt)===clock
    try{
      const updated=await writeCore(()=>db.transaction('rw',db.tasks,async()=>{
        const latest=await db.tasks.get(t.id)
        if(!latest||latest.dueAt!==t.dueAt)return false
        if(unchanged)return true
        return !!await db.tasks.update(t.id,{dueAt:d.toISOString(),updatedAt:new Date().toISOString()})
      }))
      if(!updated)return 'The task date changed elsewhere. Close this dialog and check the latest date.'
      select(target)
      if(!t.completedAt&&filter==='Done')setFilter('All')
      announce(unchanged?'Schedule unchanged for '+t.title+'.':
        t.title+' scheduled for '+format(d,{weekday:'long',month:'long',day:'numeric'})+' at '+time({...t,dueAt:d.toISOString()})+'.')
    }catch{return 'Could not save the schedule. Check available storage and try again.'}
  }
  async function quickMove(t:Task,target:string,focus=false){
    const result=await move(t,target)
    if(result)fail(result.replace('Close this dialog and check','Check'))
    else if(focus)requestAnimationFrame(()=>heading.current?.focus())
  }
  async function changeCompletion(t:Task){
    fail('')
    try{
      await toggleTask(t)
      if(filter!=='All')requestAnimationFrame(()=>heading.current?.focus())
    }catch{fail('Could not update task.')}
  }
  return <div className="calendar-page">
    <Card className="cal-main">
      <div className="cal-controls">
        <div className="cal-period">
          <span className="cal-eyebrow"><CalendarDays size={14}/> Planning view</span>
          <h2>{period}</h2>
        </div>
        <div className="cal-navigation" role="group" aria-label="Calendar navigation">
          <button aria-label="Previous period" title="Previous period" disabled={!calendarYear(periodTarget(-1))} onClick={()=>jump(-1)}><ChevronLeft/></button>
          <button onClick={()=>select(todayKey)}>Today</button>
          <button aria-label="Next period" title="Next period" disabled={!calendarYear(periodTarget(1))} onClick={()=>jump(1)}><ChevronRight/></button>
        </div>
        <label className="cal-jump"><span>Go to</span><input aria-label="Go to date" type="date" min={calendarMin} max={calendarMax} value={selected} onChange={e=>{
          if(e.target.value&&e.target.validity.valid)select(e.target.value)
        }}/></label>
        <SegmentedControl label="Calendar view" className="cal-views" options={views} value={view} onChange={setView}/>
      </div>
      <p className="sr-only" id={hintId}>Use arrow keys to move across days, Home and End for the start and end of the week, and Page Up or Page Down to change month.</p>
      <div className="cal-grid" ref={grid} data-week={weekly} data-dragging={!!drag} role="group" aria-label={view+' calendar'} aria-describedby={hintId}>
        {start.map(s=><small key={s} title={format(local(s),{weekday:'long'})}>{format(local(s),{weekday:'short'})}</small>)}
        {days.map(s=>{
          const d=local(s)
          const available=calendarYear(d)
          const list=available?scheduled(s):[]
          const max=weekly?8:2
          return <div className="cal-day" key={s} data-selected={s===selected} data-has-tasks={list.length>0}
            data-outside={!weekly&&d.getMonth()!==date.getMonth()}
            onDragOver={e=>{if(drag&&available){e.preventDefault();e.dataTransfer.dropEffect='move'}}}
            onDrop={e=>{e.preventDefault();if(drag&&available)void quickMove(drag,s);setDrag(undefined)}}>
            <button type="button" className="cal-day-select" aria-label={s} data-calendar-date={s} disabled={!available}
              tabIndex={s===selected?0:-1} onKeyDown={e=>moveDateFocus(e,d)}
              aria-description={format(d,{weekday:'long',month:'long',day:'numeric'})+', '+list.length+' visible '+(list.length===1?'task':'tasks')}
              aria-pressed={s===selected} aria-current={s===todayKey?'date':undefined} onClick={()=>select(s)}>
              <span className="cal-day-top"><strong>{d.getDate()}</strong>{list.length>0&&<small aria-hidden="true">{list.length}</small>}</span>
            </button>
            {list.slice(0,max).map(t=><button type="button" className="cal-task-chip" key={t.id}
              aria-label={'View task '+t.title} onClick={()=>openTask(t.id)} title={time(t)+' · '+t.title} draggable
              onDragStart={e=>{setDrag(t);e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',t.id)}} onDragEnd={()=>setDrag(undefined)}
              style={{borderColor:t.color??'var(--accent)'}} data-done={!!t.completedAt}>
              {weekly&&<small>{time(t)}</small>}{t.title}</button>)}
            {list.length>max&&<small className="cal-more">+{list.length-max} more</small>}
          </div>
        })}
      </div>
      <p role="status" className={message?'cal-notice':'sr-only'}>{message}</p>
      {error&&<p role="alert" className="cal-notice cal-error">{error}</p>}
    </Card>
    <div className="cal-side">
      <Card className="cal-agenda">
        <div className="cal-agenda-head">
          <div><span className="cal-eyebrow">Selected day{selected===todayKey?' · Today':''}</span>
            <h2 tabIndex={-1} ref={heading}>{format(date,{weekday:'long',day:'numeric',month:'short'})}</h2></div>
          <select aria-label="Calendar status" value={filter} onChange={e=>setFilter(e.target.value)}>
            {['All','Open','Done'].map(v=><option key={v}>{v}</option>)}</select>
        </div>
        <div className="cal-load">
          <b><Clock3 size={14}/> {missing&&!minutes?'–':minutes+'m'} planned</b>
          <span>{limit===null?'Capacity unset':limit+'m capacity'}</span>
          {limit!==null&&<div className="track cal-meter" data-over={over} role="meter" aria-label="Daily capacity used" aria-valuemin={0} aria-valuemax={Math.max(1,limit)}
            aria-valuenow={Math.min(Math.max(1,limit),minutes)} aria-valuetext={minutes+' minutes planned of '+limit+' minutes capacity'}>
            <i aria-hidden="true" style={{transform:'scaleX('+meterFill+')'}}/></div>}
          <small>{info.open} open · {info.done} done · {missing} unestimated</small>
          {limit!==null&&over&&<span className="danger">{minutes-limit}m over capacity</span>}
        </div>
        <TaskEditor categories={categories} defaultDate={selected}/>
        {!agenda.length&&<p className="cal-empty"><CalendarDays size={17}/>No {filter==='All'?'':filter.toLowerCase()+' '}tasks due on this day.</p>}
        {agenda.map(t=><div className="cal-entry" key={t.id}>
          <input type="checkbox" aria-label={(t.completedAt?'Reopen ':'Complete ')+t.title} checked={!!t.completedAt} onChange={()=>void changeCompletion(t)}/>
          <TaskEditor task={t} categories={categories} trigger={<><small>{time(t)} · {t.minutes?t.minutes+'m':'No estimate'}</small><span>{t.title}</span></>}/>
          <button className="cal-action" aria-label={'Move '+t.title} onClick={()=>setEditing(t)}><CalendarClock size={15}/>Move</button>
        </div>)}
      </Card>
      <Card className="cal-inbox">
        <div className="cal-agenda-head"><h2><Inbox size={16}/> Unscheduled</h2><span className="cal-count">{inbox.length}</span></div>
        {!inbox.length&&<p className="cal-empty">No open tasks without a date.</p>}
        {inbox.map(t=><div className="cal-entry" key={t.id}>
          <TaskEditor task={t} categories={categories} trigger={t.title}/>
          <div className="cal-task-actions">
            <button className="cal-action" aria-label={'Choose date and time for '+t.title} onClick={()=>setEditing(t)}><CalendarClock size={15}/>Pick date</button>
            <button className="cal-action" aria-label={'Schedule '+t.title} title="Schedule on selected day at 09:00" onClick={()=>void quickMove(t,selected,true)}><CalendarPlus size={15}/>09:00</button>
          </div>
        </div>)}
      </Card>
    </div>
    {editing&&<ScheduleDialog task={editing} selected={selected} today={todayKey} tomorrow={day(shift(today,1))}
      save={(target,clock)=>move(editing,target,clock)} close={saved=>{
        setEditing(undefined)
        if(saved)requestAnimationFrame(()=>heading.current?.focus())
      }}/>}
  </div>
}
