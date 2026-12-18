import {createContext,useContext} from 'react'
import {useLiveQuery} from 'dexie-react-hooks'
import {db,writeCore} from '../../lib/db'
import type {Task} from './model'

export type Stage={id:string;name:string}
export type Area={id:string;name:string;stages:Stage[];charts:string[]}
export const chartNames=['Completion','Stages','Priority','Workload','Activity']
export const unassigned='unassigned'
export const all='all'
export const base:Area[]=[{id:all,name:'All tasks',stages:[],charts:['Completion','Priority','Workload']},
  {id:unassigned,name:'Unassigned',stages:[],charts:['Completion','Stages','Priority']}]
export function validAreas(v:unknown):v is Area[]{
  const named=(x:Stage)=>typeof x?.id==='string'&&!!x.id&&typeof x.name==='string'&&!!x.name.trim()
  return Array.isArray(v)&&v[0]?.id===all&&v[1]?.id===unassigned&&new Set(v.map(a=>a?.id)).size===v.length&&
    v.every((a:Area)=>named(a)&&Array.isArray(a.charts)&&a.charts.every(c=>chartNames.includes(c))&&
    Array.isArray(a.stages)&&a.stages.every(s=>named(s)&&!['open','done'].includes(s.id))&&new Set(a.stages.map(s=>s.id)).size===a.stages.length)
}
async function readAreas(){
  const stored=(await db.settings.get('areas'))?.value
  return validAreas(stored)?stored:structuredClone(base)
}
export const AreasContext=createContext({areas:base,active:base[0]})
export const useAreas=()=>useContext(AreasContext)
export function useAreaData(){
  return useLiveQuery(async()=>{
    const areas=await readAreas()
    const id=(await db.settings.get('activeArea'))?.value
    return {areas,active:areas.find(a=>a.id===id)??areas[0]}
  })
}
export const chooseArea=(value:string)=>writeCore(()=>db.settings.put({key:'activeArea',value}))
export const belongs=(t:Task,id:string)=>id===all||(t.areaId??unassigned)===id
export const stageName=(t:Task,areas:Area[])=>t.completedAt?'Done':
  areas.find(a=>a.id===(t.areaId??unassigned))?.stages.find(s=>s.id===t.stageId)?.name??'Open'

export function updateArea(area:Area,action:'add'|'remove'|'save'){
  return writeCore(()=>db.transaction('rw',db.settings,db.tasks,async()=>{
    const areas=await readAreas()
    const before=areas.find(a=>a.id===area.id)
    if(action==='add'){
      areas.push(area)
      await chooseArea(area.id)
    }else{
      if(!before)throw Error('Work area no longer exists.')
      if(action==='remove'){
        if(base.some(a=>a.id===area.id))throw Error('This area is permanent.')
        areas.splice(areas.indexOf(before),1)
        await chooseArea(all)
      }else areas[areas.indexOf(before)]=area
      if(action==='remove'||before.stages.some(s=>!area.stages.some(v=>v.id===s.id))){
        await db.tasks.filter(t=>belongs(t,area.id)).modify(t=>{
          if(action==='remove'){delete t.areaId;delete t.stageId}
          else if(!area.stages.some(s=>s.id===t.stageId))delete t.stageId
        })
      }
    }
    await db.settings.put({key:'areas',value:areas})
  }))
}
export function moveTask(task:Task,id:string){
  const now=new Date().toISOString()
  return writeCore(()=>db.tasks.update(task.id,{stageId:id==='done'?task.stageId:id==='open'?undefined:id,
    completedAt:id==='done'?task.completedAt??now:undefined,updatedAt:now}))
}
