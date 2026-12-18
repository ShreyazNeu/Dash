import {useLayoutEffect,useRef,useState,type RefObject} from 'react'
import {useLiveQuery} from 'dexie-react-hooks'
import {ChartPie,Trash2,Columns3,ListChecks} from 'lucide-react'
import {Card} from '../../components/ui/card'
import {FieldFeedback} from '../../components/ui/FieldFeedback'
import {useToday} from '../../lib/useToday'
import {Tasks} from './Tasks'
import {TaskEditor} from './TaskEditor'
import {AreaControls} from './AreaControls'
import {all,useAreas,stageName,unassigned,moveTask} from './areas'
import {categoriesOf,deleteTask,patchTask,setTaskCompleted,useTasks} from './queries'
import {useFields} from './fields'
import {Breakdown,Heat} from '../home/Metrics'
import type {Task} from './model'
import {db} from '../../lib/db'
import {TaskDateLink} from './TaskDateLink'

function Charts({tasks}:{tasks:Task[]}){
  const {active,areas}=useAreas()
  const today=useToday()
  const complete=tasks.filter(t=>t.completedAt).length
  const percent=tasks.length?Math.round(100*complete/tasks.length):0
  const counts=new Map<string,number>()
  for(const t of tasks){
    const stage=stageName(t,areas)
    counts.set(stage,(counts.get(stage)??0)+1)
  }
  return active.charts.length>0&&<div className="charts">
    {active.charts.map(c=>{
      if(c==='Activity')return <Heat key={c} title={c} tasks={tasks} today={today}/>
      if(c==='Priority'||c==='Workload')return <Breakdown key={c} title={c} tasks={tasks} priority={c==='Priority'}/>
      return <Card key={c}><h2><ChartPie size={16}/>{c}</h2>
        {c==='Completion'?<div className="completion">
          <div style={{background:'conic-gradient(var(--accent) '+percent+'%,var(--dot) 0)'}}><b>{tasks.length?percent+'%':'—'}</b></div>
          <span>{complete} of {tasks.length} done<br/><small>{tasks.length-complete} open</small></span>
        </div>:<div className="scroll">
          {!tasks.length&&<div className="blank">No tasks yet.</div>}
          {[...counts].map(([name,n])=><div key={name} className="stat"><span title={name}>{name}</span>
            <div className="track"><i style={{width:n/tasks.length*100+'%'}}/></div><b>{n}</b></div>)}
        </div>}
      </Card>
    })}
  </div>
}

function Detail({task:t,tasks,openCalendar,focusRequest,heading,remove}:{task:Task;tasks:Task[];openCalendar:(day:string)=>void;focusRequest:number;heading:RefObject<HTMLHeadingElement|null>;remove:()=>Promise<void>}){
  const [removing,setRemoving]=useState(false)
  const [failedTask,setFailedTask]=useState('')
  useLayoutEffect(()=>{if(focusRequest)heading.current?.focus()},[focusRequest,heading,t.id])
  async function confirmDelete(){
    if(removing||!confirm('Delete this task and its subtasks?'))return
    setRemoving(true)
    setFailedTask('')
    try{await remove()}
    catch{setFailedTask(t.id)}
    finally{setRemoving(false)}
  }
  const fields=useFields()
  const {areas}=useAreas()
  const area=areas.find(a=>a.id===(t.areaId??unassigned))??areas[1]
  return <Card className="detail" role="region" aria-label="Task details">
    <div className="bar"><h2>Task details</h2><TaskEditor task={t} categories={categoriesOf(tasks)} removeTask={remove}/></div>
    <h3 tabIndex={-1} ref={heading}>{t.title}</h3>
    <label>Stage <select aria-label="Task stage" value={t.completedAt?'done':t.stageId??'open'} onChange={e=>moveTask(t,e.target.value)}>
      <option value="open">Open</option>{area.stages.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}<option value="done">Done</option>
    </select></label>
    <dl>{[
      ['Area',area.name],['Category',t.category],['Priority',t.priority??'Normal'],['Estimate',t.minutes&&t.minutes+' min'],
      ['Due',t.dueAt&&<TaskDateLink title={t.title} dueAt={t.dueAt} openCalendar={openCalendar}/>],['Focus',t.pinned?'Pinned':'Not pinned'],['Tags',t.tags?.join(', ')],
      ...fields.filter(f=>f.visible).map(f=>[f.name,t.custom?.[f.id]?.join(', ')]),
      ['Created',new Date(t.createdAt).toLocaleString()],['Updated',new Date(t.updatedAt).toLocaleString()],
      ['Completed',t.completedAt&&new Date(t.completedAt).toLocaleString()]
    ].map(([name,value],i)=><div key={i}><dt>{name}</dt><dd>{value||'—'}</dd></div>)}</dl>
    {t.steps?.map(s=><label key={s.id} className="inline-check"><input type="checkbox" checked={s.done}
      onChange={()=>patchTask(t.id,{steps:t.steps?.map(v=>v===s?{...v,done:!v.done}:v)})}/>{s.title}</label>)}
    <p className="whitespace-pre-wrap">{t.notes}</p>
    <div className="bar"><button className="add" onClick={()=>setTaskCompleted(t.id,!t.completedAt)}>{t.completedAt?'Reopen':'Complete'}</button>
      <button className="danger flex gap-2" disabled={removing} onClick={()=>void confirmDelete()}><Trash2 size={16}/>Delete</button></div>
    <FieldFeedback>{failedTask===t.id?'Could not delete this task. Try again.':undefined}</FieldFeedback>
  </Card>
}
export function TaskSpace({openedTask,openCalendar}:{openedTask?:string;openCalendar:(day:string)=>void}){
  const {active}=useAreas()
  const tasks=useTasks()??[]
  const [{id:selected,request,afterDelete},setSelection]=useState({id:'',request:0,afterDelete:false})
  const heading=useRef<HTMLHeadingElement>(null)
  const inspect=(id:string)=>setSelection(current=>({id,request:current.request+1,afterDelete:false}))
  const linkedId=selected?'':openedTask
  const linked=useLiveQuery(async()=>linkedId?(await db.tasks.get(linkedId)??null):null,[linkedId])
  const task=linkedId?linked:tasks.find(t=>t.id===selected)??tasks[0]
  const showingId=task?.id
  useLayoutEffect(()=>{
    if(!afterDelete||showingId===selected)return
    // A delete in the editor also closes a native modal; wait for its focus restoration.
    const frame=requestAnimationFrame(()=>{
      heading.current?.focus()
      setSelection(current=>current.request===request?{...current,afterDelete:false}:current)
    })
    return ()=>cancelAnimationFrame(frame)
  },[afterDelete,request,selected,showingId])
  async function removeFromDetails(id:string){
    await deleteTask(id)
    setSelection(current=>current.request===request?{id,request:current.request+1,afterDelete:true}:current)
  }
  const [board,setBoard]=useState(false)
  const kanban=board&&active.id!==all
  const [drag,start]=useState('')
  return <>
    <AreaControls/>
    <Charts tasks={tasks}/>
    {active.id!==all&&<div className="tabs">
      <button aria-pressed={!kanban} onClick={()=>setBoard(false)}><ListChecks size={15}/>List</button>
      <button aria-pressed={kanban} onClick={()=>setBoard(true)}><Columns3 size={15}/>Board</button>
    </div>}
    {kanban&&<div className="kanban">
      {[{id:'open',name:'Open'},...active.stages,{id:'done',name:'Done'}].map(s=>
        <Card key={s.id} onDragOver={e=>e.preventDefault()} onDrop={e=>{
          e.preventDefault()
          const t=tasks.find(v=>v.id===drag)
          if(t)void moveTask(t,s.id)
          start('')
        }}>
          <h2>{s.name}</h2>
          {tasks.filter(t=>(t.completedAt?'done':t.stageId??'open')===s.id).map(t=>
            <button draggable onDragStart={e=>{e.dataTransfer.setData('text/plain',t.id);start(t.id)}} onDragEnd={()=>start('')}
              key={t.id} aria-pressed={task?.id===t.id} onClick={()=>inspect(t.id)}>{t.title}<small>{t.category}</small></button>)}
        </Card>)}
    </div>}
    <div className="task-space">
      {kanban?<Card><TaskEditor categories={categoriesOf(tasks)}/><p className="muted">Drag tasks between stages or change the stage in Task details.</p></Card>:
        <Tasks key={active.id} title={active.name} inspect={inspect} openCalendar={openCalendar}/>}
      {task?<Detail task={task} tasks={tasks} openCalendar={openCalendar} heading={heading}
        remove={()=>removeFromDetails(task.id)} focusRequest={afterDelete?0:linkedId?-1:task.id===selected?request:0}/>:
        <Card><h2 tabIndex={-1} ref={heading}>Task details</h2><div className="blank" role="status">{linkedId?
          linked===undefined?'Loading task details.':'This task is no longer available. Select another task.':
          'Add a task to see its details.'}</div></Card>}
    </div>
  </>
}
