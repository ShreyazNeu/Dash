import {useLayoutEffect,useRef,useState} from 'react'
import {CalendarClock,X} from 'lucide-react'
import {dateOf} from '../../lib/date'
import type {Task} from '../tasks/model'
import {calendarMax,calendarMin,localClock} from './schedule'

type Props={
  task:Task;selected:string;today:string;tomorrow:string
  save:(date:string,time:string)=>Promise<string|undefined>
  close:(saved:boolean)=>void
}
export function ScheduleDialog({task,selected,today,tomorrow,save,close}:Props){
  const dialog=useRef<HTMLDialogElement>(null)
  const dateInput=useRef<HTMLInputElement>(null)
  const saved=useRef(false)
  const [date,setDate]=useState(task.dueAt?dateOf(task.dueAt):selected)
  const [clock,setClock]=useState(localClock(task.dueAt))
  const [busy,setBusy]=useState(false)
  const [error,fail]=useState('')
  const title=task.dueAt?'Move task':'Schedule task'
  const shortcuts=[['Today',today],['Tomorrow',tomorrow],['Selected day',selected]]
    .filter((entry,index,list)=>list.findIndex(x=>x[1]===entry[1])===index)
  useLayoutEffect(()=>{
    const el=dialog.current
    if(el&&!el.open)el.showModal()
    dateInput.current?.focus()
  },[])
  function dismiss(){if(!busy)dialog.current?.close()}
  async function submit(){
    setBusy(true)
    fail('')
    try{
      const issue=await save(date,clock)
      if(issue){fail(issue);return}
      saved.current=true
      dialog.current?.close()
    }catch{fail('Could not save the schedule. Try again.')}
    finally{setBusy(false)}
  }
  return <dialog className="editor cal-schedule" ref={dialog} aria-label={title}
    onClose={e=>{if(e.target===e.currentTarget)close(saved.current)}} onCancel={e=>{if(busy)e.preventDefault()}}>
    <form onSubmit={e=>{e.preventDefault();void submit()}}>
      <div className="bar"><h2><CalendarClock size={17}/>{title}</h2>
        <button type="button" aria-label="Close" disabled={busy} onClick={dismiss}><X size={19}/></button></div>
      <div className="editor-body">
        <p className="cal-schedule-title">{task.title}</p>
        <div className="cal-shortcuts" role="group" aria-label="Quick dates">
          {shortcuts.map(([label,value])=><button key={label} type="button" disabled={busy} aria-pressed={date===value}
            onClick={()=>{setDate(value);fail('')}}>{label}</button>)}
        </div>
        <div className="pair">
          <label>Date<input type="date" ref={dateInput} disabled={busy} required min={calendarMin} max={calendarMax} value={date}
            onChange={e=>{setDate(e.currentTarget.value);fail('')}}/></label>
          <label>Time<input type="time" disabled={busy} required value={clock} onChange={e=>{setClock(e.currentTarget.value);fail('')}}/></label>
        </div>
        <p className="cal-hint">Uses your computer’s local time. No other task details will change.</p>
        {error&&<p className="cal-error" role="alert">{error}</p>}
      </div>
      <footer><button type="button" className="ml-auto" disabled={busy} onClick={dismiss}>Cancel</button>
        <button className="add" disabled={busy}>{busy?'Saving…':'Save schedule'}</button></footer>
    </form>
  </dialog>
}
