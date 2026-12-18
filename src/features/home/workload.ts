import {dateOf} from '../../lib/date.ts'
import type {Task} from '../tasks/model'

type Row={name:string;value:number;missing:number;color:string}
const priorities=['High','Normal','Low']
const priorityColors={High:'var(--danger)',Normal:'var(--accent)',Low:'var(--dim)'}

// The caller supplies tasks for the active area. Both states use the scheduled day.
export function summarize(tasks:Task[],dates:string[]|null,group:'Category'|'Priority'|'Day',units:'Minutes'|'Tasks'){
  const selected=dates && new Set(dates)
  const items:Task[]=[]
  const groups=new Map<string,Row>()
  let open=0,done=0,remaining=0,completed=0,missing=0,doneMissing=0
  for(const task of tasks){
    const due=task.dueAt
    const day=due ? (due.length===10 ? due : dateOf(due)) : 'Unscheduled'
    if(selected && !selected.has(day))continue
    items.push(task)
    if(task.completedAt){
      done++
      if(task.minutes==null)doneMissing++
      else completed+=task.minutes
      continue
    }

    open++
    const priority=task.priority??'Normal'
    const name=group==='Priority'?priority:group==='Day'?day:task.category||'Uncategorized'
    const color=group==='Priority'?priorityColors[priority]:group==='Category'&&task.color||'var(--accent)'
    const row=groups.get(name)??{name,value:0,missing:0,color}
    if(task.minutes==null){
      missing++
      row.missing++
    }else{
      remaining+=task.minutes
      if(units==='Minutes')row.value+=task.minutes
    }
    if(units==='Tasks')row.value++
    groups.set(name,row)
  }
  const rows=[...groups.values()]
  if(group==='Day')rows.sort((a,b)=>a.name.localeCompare(b.name,'en'))
  if(group==='Priority')rows.sort((a,b)=>priorities.indexOf(a.name)-priorities.indexOf(b.name))
  return {open,done,remaining,completed,missing,doneMissing,rows,items}
}

export function capacityFor(dates:string[],week:(number|null)[]):number|null{
  let total=0
  for(const date of dates){
    const minutes=week[new Date(date+'T12:00').getDay()]
    if(minutes==null)return null
    total+=minutes
  }
  return total
}

export function validCapacity(value:unknown):value is (number|null)[]{
  return Array.isArray(value)&&value.length===7&&value.every(n=>n===null||(Number.isInteger(n)&&n>=0&&n<=1440))
}
