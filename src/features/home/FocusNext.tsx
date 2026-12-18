import {ArrowUpRight} from 'lucide-react'
import {useId} from 'react'
import {day} from '../../lib/date'
import {usePreferences} from '../settings/preferences'
import {nextFocusTask} from './selectNextFocus'
import type {Task} from '../tasks/model'
import './focusNext.css'

export function FocusNext({tasks,today,openTask}:{tasks:readonly Task[];today:Date;openTask?:(id:string)=>void}){
  const prefs=usePreferences()
  const hint=useId()
  const next=nextFocusTask(tasks)
  if(!next)return null
  const {task,due}=next
  const date=due===undefined?undefined:new Date(due)
  const dueDay=date?day(date):''
  const todayKey=day(today)
  const tomorrow=day(new Date(today.getFullYear(),today.getMonth(),today.getDate()+1,12))
  const time=date?.toLocaleTimeString([],{hour:'numeric',minute:'2-digit',hourCycle:prefs.clock==='12 hour'?'h12':'h23'})
  const formattedDay=date&&prefs.dateFormat==='ISO'?dueDay:date?.toLocaleDateString([],{month:'short',day:'numeric',year:date.getFullYear()===today.getFullYear()?undefined:'numeric'})
  const description=!date?'No due date':dueDay<todayKey?'Overdue · '+formattedDay:
    dueDay===todayKey?'Today · '+time:dueDay===tomorrow?'Tomorrow · '+time:formattedDay+' · '+time
  const content=<>
    <span className="focus-next-copy">
      <span className="focus-next-meta"><span>Next up</span>
        {date?<time id={hint} dateTime={task.dueAt}>{description}</time>:<span id={hint}>{description}</span>}
      </span>
      <strong>{task.title}</strong>
    </span>
    <ArrowUpRight size={16} aria-hidden="true"/>
  </>
  return openTask?<button type="button" className="focus-next" aria-label={'Next up: open '+task.title}
    aria-describedby={hint} onClick={()=>openTask(task.id)}>{content}</button>:
    <div className="focus-next">{content}</div>
}
