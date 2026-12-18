import {CalendarDays} from 'lucide-react'
import {dateOf} from '../../lib/date'
import './taskDateLink.css'

export function TaskDateLink({title,dueAt,openCalendar}:{title:string;dueAt:string;openCalendar:(day:string)=>void}){
  const formatted=new Date(dueAt).toLocaleString([],{dateStyle:'medium',timeStyle:'short'})
  return <button type="button" className="task-date-link" aria-label={'Open Calendar for '+title}
    title={'Open '+formatted+' in Calendar'} onClick={()=>openCalendar(dateOf(dueAt))}>
    <CalendarDays size={13} aria-hidden="true"/><time dateTime={dueAt}>{formatted}</time>
  </button>
}
