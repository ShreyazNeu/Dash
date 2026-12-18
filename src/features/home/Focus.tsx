import {summarize} from './workload'
import {Crosshair,Pin,PinOff} from 'lucide-react'
import {useRef} from 'react'
import {Card} from '../../components/ui/card'
import {TaskEditor} from '../tasks/TaskEditor'
import {categoriesOf,patchTask,setTaskCompleted} from '../tasks/queries'
import type {Task} from '../tasks/model'
import {usePreferences} from '../settings/preferences'
import {Timer} from './Timer'
import {FocusNext} from './FocusNext'
export function Focus({tasks,title,today,openTask}:{tasks:Task[];title:string;today:Date;openTask?:(id:string)=>void}){
  const prefs=usePreferences()
  const picker=useRef<HTMLDialogElement>(null)
  const open=tasks.filter(t=>!t.completedAt)
  const list=open.filter(t=>t.pinned)
  const {remaining:planned,missing}=summarize(list,null,'Category','Minutes')
  return <Card className="focus-panel">
    <div className="bar"><h2><Crosshair size={17}/>{title}</h2>
      <button className="mini-action" onClick={()=>picker.current?.showModal()}><Pin size={13}/>Pin tasks</button>
    </div>
    <dialog ref={picker} className="picker" aria-label="Pin tasks">
      <div className="picker-content">
        <div className="bar"><h2>Pin open tasks</h2><button className="add" onClick={()=>picker.current?.close()}>Done</button></div>
        {open.length?<div className="picker-list">
          {open.map(t=><div key={t.id} className="item"><label><input type="checkbox" checked={!!t.pinned} onChange={()=>patchTask(t.id,{pinned:!t.pinned})}/>{t.title}</label></div>)}
        </div>:<p className="empty">Add a task to get started.</p>}
        <div className="picker-actions"><TaskEditor pinned categories={categoriesOf(tasks)}/></div>
      </div>
    </dialog>
    <FocusNext tasks={open} today={today} openTask={openTask}/>
    {prefs.focusStats==='Show'&&<dl className="focus-stats" aria-label="Pinned task summary">
      <div><dt>Pinned</dt><dd>{list.length}</dd></div>
      <div><dt>Estimated{missing>0&&' · '+missing+' missing'}</dt><dd>{planned?planned+'m':'—'}</dd></div>
      <div><dt>High priority</dt><dd>{list.filter(t=>t.priority==='High').length}</dd></div>
    </dl>}
    <div className="focus-list">
      {!list.length?<div className="blank"><span>Pin the tasks you want to work on.</span>
        <TaskEditor pinned categories={categoriesOf(tasks)} trigger="+ Add focus task"/></div>:
      list.map(t=><div className="item" key={t.id} style={{borderInlineStartColor:t.color}}>
        <label><input type="checkbox" checked={false} onChange={()=>setTaskCompleted(t.id,true)}/><span>{t.title}</span></label>
        {t.minutes&&<small>{t.minutes}m</small>}
        {t.category&&<span className="chip" style={{'--tint':t.color} as React.CSSProperties}>{t.category}</span>}
        <button aria-label={'Unpin '+t.title} onClick={()=>patchTask(t.id,{pinned:false})}><PinOff size={14}/></button>
      </div>)}
    </div>
    {prefs.timer==='Show'&&<Timer/>}
  </Card>
}
