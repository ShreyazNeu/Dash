import {useRef,useState} from 'react'
import {Activity,ArrowDown,ArrowUp,ChartBar,ChartColumn,ChartPie,Circle,CircleCheck,Columns3,Folder,Inbox,Layers3,Plus,Settings2,X} from 'lucide-react'
import {all,unassigned,chartNames,chooseArea,updateArea,useAreas,type Area} from './areas'
import type {Task} from './model'
import {TaskChoice} from './TaskChoice'

import '../../app/dialogs.css'

const symbols:Record<string,typeof Activity>={Completion:ChartPie,Stages:Columns3,Priority:ChartColumn,Workload:ChartBar,Activity}

export function AreaSelect(){
  const {areas,active}=useAreas()
  return <TaskChoice label="Work area" area value={active.id} onChange={id=>{void chooseArea(id)}} options={areas.map(a=>({
    value:a.id,label:a.name,icon:a.id===all?Layers3:a.id===unassigned?Inbox:Folder,
    tone:a.id===all?'accent':a.id===unassigned?'gold':'blue'
  }))}/>
}
export function Assignment({task}:{task?:Task}){
  const {areas,active}=useAreas()
  const [initial]=useState(()=>{
    const selected=task?task.areaId??unassigned:active.id===all?unassigned:active.id
    const area=areas.find(option=>option.id===selected)??areas[1]
    const custom=area.stages.find(option=>option.id===task?.stageId)?.id
    const stage=task?.completedAt?'done':custom??'open'
    return {selected:area.id,stage}
  })
  const [{selected,stage},setAssignment]=useState(initial)
  const area=areas.find(a=>a.id===selected)??areas[1]
  const stageInArea=stage==='done'||area.stages.some(option=>option.id===stage)?stage:'open'
  return <div className="pair">
    <input type="hidden" name="taskAreaChanged" value={String(selected!==initial.selected)}/>
    <input type="hidden" name="taskStageChanged" value={String(stage!==initial.stage)}/>
    <input type="hidden" name="taskCompletionChanged" value={String((stage==='done')!==(initial.stage==='done'))}/>
    <label>Work area<select name="areaId" value={area.id} onChange={e=>setAssignment({selected:e.target.value,stage:stageInArea==='done'?'done':'open'})}>
      {areas.slice(1).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}
    </select></label>
    <label>Stage<select aria-label="Stage" name="stageId" value={stageInArea} onChange={e=>setAssignment({selected:area.id,stage:e.target.value})}>
      <option value="open">Open</option>
      {area.stages.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
      <option value="done">Done</option>
    </select></label>
  </div>
}
export function AreaControls(){
  const {areas,active}=useAreas()
  const [draft,set]=useState<Area>(active)
  const [error,fail]=useState('')
  const dialog=useRef<HTMLDialogElement>(null)
  const creating=!areas.some(a=>a.id===draft.id)
  const custom=![all,unassigned].includes(draft.id)
  function open(a:Area){set(a);fail('');dialog.current?.showModal()}
  async function save(){
    const name=draft.name.trim()
    const names=['Open',...draft.stages.map(s=>s.name.trim()),'Done'].map(s=>s.toLowerCase())
    if(!name||areas.some(a=>a.id!==draft.id&&a.name.toLowerCase()===name.toLowerCase()))return fail('Enter a unique work area name.')
    if(names.includes('')||new Set(names).size!==names.length)return fail('Use distinct stage names. Open and Done are reserved.')
    if(!creating&&active.stages.some(s=>!draft.stages.find(d=>d.id===s.id))&&!confirm('Tasks in removed stages will return to Open. Completed tasks stay done. Continue?'))return
    try{await updateArea({...draft,name,stages:draft.stages.map(s=>({...s,name:s.name.trim()}))},creating?'add':'save');dialog.current?.close()}
    catch{fail('Could not save the work area.')}
  }
  return <div className="layout-actions">
    <AreaSelect/>
    <button className="control" onClick={()=>open({id:crypto.randomUUID(),name:'',stages:[],charts:['Completion','Stages','Priority']})}><Plus size={15}/>New area</button>
    <button className="control" onClick={()=>open(active)}><Settings2 size={15}/>Customize area</button>
    <dialog className="area-dialog" ref={dialog} aria-label="Work area settings">
      <div className="bar"><h2>{creating?'New work area':draft.name}</h2><button aria-label="Close" onClick={()=>dialog.current?.close()}><X size={17}/></button></div>
      {custom&&<label>Area name<input className="field" value={draft.name} maxLength={60} onChange={e=>set({...draft,name:e.target.value})}/></label>}
      {draft.id!==all?<section>
        <div className="bar"><b>Stages</b><button className="mini-action" onClick={()=>set({...draft,stages:[...draft.stages,{id:crypto.randomUUID(),name:''}]})}>+ Add stage</button></div>
        <div className="stage-path">
        <small><Circle size={14}/>Open</small>
        {draft.stages.map((s,i)=><div className="layout-row" key={s.id}>
          <input aria-label={'Stage '+(i+1)} maxLength={45} value={s.name} onChange={e=>set({...draft,stages:draft.stages.map(x=>x===s?{...s,name:e.target.value}:x)})}/>
          <button disabled={!i} aria-label="Move stage up" onClick={()=>{
            const stages=draft.stages.slice();stages.splice(i-1,0,...stages.splice(i,1));set({...draft,stages})
          }}><ArrowUp size={15}/></button>
          <button disabled={i===draft.stages.length-1} aria-label="Move stage down" onClick={()=>{
            const stages=draft.stages.slice();stages.splice(i+1,0,...stages.splice(i,1));set({...draft,stages})
          }}><ArrowDown size={15}/></button>
          <button aria-label="Remove stage" onClick={()=>set({...draft,stages:draft.stages.filter(x=>x!==s)})}><X size={15}/></button>
        </div>)}
        <small><CircleCheck size={14}/>Done</small>
        </div>
      </section>:<small>Choose a specific area to configure its stages.</small>}
      <fieldset><legend>Visible charts</legend>
        <div className="chart-choices">
        {chartNames.map(c=>{
          const Icon=symbols[c]
          return <label key={c}><Icon size={18}/>{c}<input type="checkbox" checked={draft.charts.includes(c)}
          onChange={e=>set({...draft,charts:e.target.checked?[...draft.charts,c]:draft.charts.filter(x=>x!==c)})}/></label>
        })}
        </div>
      </fieldset>
      {error&&<p role="alert">{error}</p>}
      <div className="bar">
        {!creating&&custom&&<button className="danger" onClick={async()=>{
          if(confirm('Delete this area? Tasks move to Unassigned and keep their completion state.')){
            await updateArea(draft,'remove');dialog.current?.close()
          }
        }}>Delete area</button>}
        <button className="ml-auto" onClick={()=>dialog.current?.close()}>Cancel</button>
        <button className="add" onClick={save}>Save area</button>
      </div>
    </dialog>
  </div>
}
