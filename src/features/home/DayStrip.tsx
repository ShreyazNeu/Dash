import {useEffect,useState} from 'react'
import {CalendarDays,ChevronLeft,ChevronRight} from 'lucide-react'
import type {SidebarConfig} from '../../app/Sidebar'
import {Card} from '../../components/ui/card'
import {dateOf,day} from '../../lib/date'
import {usePreferences} from '../settings/preferences'
import {useWeek} from '../settings/week'
import {useAreas} from '../tasks/areas'
import type {Task} from '../tasks/model'
import {byDueDate,categoriesOf,useTasks} from '../tasks/queries'
import {TaskEditor} from '../tasks/TaskEditor'
import './daystrip.css'

function Clock({analog,today}:{analog:boolean;today:Date}){
  const {clock,dateFormat,seconds}=usePreferences()
  const [time,setTime]=useState(()=>new Date())
  useEffect(()=>{
    if(clock==='Hide')return
    const id=setInterval(()=>setTime(new Date()),1000)
    return ()=>clearInterval(id)
  },[clock])
  const showSeconds=seconds==='Show'
  const showAnalog=analog&&clock!=='Hide'
  return <div className="day-clock">
    {showAnalog&&<svg viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="31" fill="var(--panel)" stroke="var(--line)"/>
      {Array.from({length:12},(_,i)=><path key={i} transform={'rotate('+30*i+' 32 32)'} d="M32 5v3" stroke="var(--dim)" strokeWidth="1.4"/>)}
      <g stroke="currentColor" strokeLinecap="round" strokeWidth="2">
        <path stroke="var(--preset-hour,currentColor)" d="M32 32V16" transform={'rotate('+(time.getHours()*30+time.getMinutes()/2)+' 32 32)'}/>
        <path stroke="var(--preset-minute,currentColor)" d="M32 32V10" transform={'rotate('+time.getMinutes()*6+' 32 32)'}/>
        {showSeconds&&<path d="M32 36V7" stroke="var(--preset-second,var(--accent))" strokeWidth="1" transform={'rotate('+time.getSeconds()*6+' 32 32)'}/>}
      </g>
      <circle cx="32" cy="32" r="2" fill="currentColor"/>
    </svg>}
    <div>
      {clock!=='Hide'&&<time className="day-time" dateTime={time.toTimeString().slice(0,8)}>
        {time.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',second:showSeconds?'2-digit':undefined,hour12:clock==='12 hour'})}
      </time>}
      <small>{dateFormat==='ISO'?day(today):today.toLocaleDateString('en-US',{dateStyle:dateFormat==='Long'?'long':'short'})}</small>
    </div>
  </div>
}

function WeekPlanner({today,tasks,openCalendar}:{today:Date;tasks:Task[];openCalendar:(value:string)=>void}){
  const [offset,move]=useState(0)
  const date=new Date(today.getFullYear(),today.getMonth(),today.getDate()+offset,12)
  const week=useWeek(date)
  const selected=day(date)
  const todayKey=day(today)
  const dueByDay=new Map<string,Task[]>()
  for(const task of tasks){
    if(!task.dueAt)continue
    const key=dateOf(task.dueAt)
    const matches=dueByDay.get(key)
    if(matches)matches.push(task)
    else dueByDay.set(key,[task])
  }
  const due=dueByDay.get(selected)?.sort(byDueDate)??[]
  const categories=categoriesOf(tasks)
  return <section className="day-planner" aria-label="Weekly deadlines">
    <div className="day-week">
      <div className="day-week-heading">
        <button aria-label="Previous week" onClick={()=>move(value=>value-7)}><ChevronLeft size={16}/></button>
        <button aria-label="Current day" title="Return to today" onClick={()=>move(0)}>{date.toLocaleDateString('en',{month:'short',day:'numeric',year:'numeric'})}</button>
        <button aria-label="Next week" onClick={()=>move(value=>value+7)}><ChevronRight size={16}/></button>
      </div>
      <div className="day-buttons">{week.map((iso,i)=>{
        const date=new Date(iso+'T12:00')
        const count=dueByDay.get(iso)?.length??0
        return <button key={iso} aria-label={iso+' · '+count+' due'} aria-current={iso===todayKey?'date':undefined}
          aria-pressed={iso===selected} onClick={()=>move(offset+i-week.indexOf(selected))}>
          {date.toLocaleDateString('en',{weekday:'short'})}<b>{date.getDate()}</b>{count>0&&<i/>}
        </button>
      })}</div>
    </div>
    <div className="day-deadlines">
      <h2>Deadlines<button className="ml-auto" aria-label="Open selected day in Calendar" title="Open selected day in Calendar" onClick={()=>openCalendar(selected)}><CalendarDays size={16}/></button></h2>
      {due.length?<ul>{due.map(task=><li key={task.id}>
        <TaskEditor task={task} categories={categories} trigger={task.title}/>
      </li>)}</ul>:<small>No open deadlines</small>}
    </div>
  </section>
}

export function DayStrip({config,today,openTasks,inert,openCalendar}:{openCalendar:(value:string)=>void;config:SidebarConfig;today:Date;openTasks:()=>void;inert?:boolean}){
  const {active}=useAreas()
  const tasks=useTasks()
  const showSummary=config.summary??true
  const showAgenda=config.agenda??true
  if(!tasks||!(showSummary||showAgenda||config.clock))return null
  const open=tasks.filter(task=>!task.completedAt)
  const todayKey=day(today)
  const due=open.filter(task=>task.dueAt&&dateOf(task.dueAt)===todayKey).length
  return <div className="day-strip" role="region" aria-label="Home overview" inert={inert}>
    <Card className="day-strip-card">
      {showSummary&&<button className="day-summary" onClick={openTasks} aria-label={'View tasks in '+active.name}>
        <span className="day-area" title={active.name}>{active.name}</span>
        <span><strong>{open.length}</strong> open</span>
        <span><strong>{due}</strong> due today</span>
      </button>}
      {showAgenda&&<WeekPlanner today={today} tasks={open} openCalendar={openCalendar}/>}
      {config.clock&&<Clock analog={config.analog??true} today={today}/>}
    </Card>
  </div>
}
