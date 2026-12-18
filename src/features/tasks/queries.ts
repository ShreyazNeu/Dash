import {belongs,useAreas,unassigned} from './areas'
import {customValues} from './fields'
import {db,writeCore} from '../../lib/db'
import {useLiveQuery} from 'dexie-react-hooks'
import type {Task} from './model'
import {day,dateOf} from '../../lib/date'
export const useAllTasks = () => useLiveQuery(()=>db.tasks.orderBy('createdAt').reverse().toArray())
export function useTasks(){
  const {active}=useAreas()
  return useAllTasks()?.filter(t=>belongs(t,active.id))
}
export class TaskUnavailableError extends Error {}
export class TaskAssignmentChangedError extends Error {}
export function taskDueInput(iso?:string){
  if(!iso)return ''
  const local=new Date(iso)
  return day(local)+'T'+local.toTimeString().slice(0,5)
}
export async function saveTask(data:FormData,id?:string,original?:Task){
  const due=String(data.get('due')??'')
  // The minute-only control cannot represent stored seconds or distinguish a DST fold.
  // Leave an unchanged date outside the patch, including a newer date set by another tab.
  const dueChange=!id||due!==taskDueInput(original?.dueAt)
    ?{dueAt:due?new Date(due).toISOString():undefined}
    :{}
  const updatedAt=new Date().toISOString()
  const tags=[...new Set(String(data.get('tags')??'').split(',').map(t=>t.trim().replace(/^#/,'')).filter(Boolean))]
  const area=String(data.get('areaId')||unassigned)
  const stage=String(data.get('stageId')||'open')
  const areaId=area===unassigned?undefined:area
  const done=stage==='done'
  const customStage=stage!=='open'&&!done?stage:undefined
  const fields={
    custom:customValues(data,original?.custom),
    category:String(data.get('category')??'').trim()||undefined,color:String(data.get('color')||'#6ce6bc'),
    priority:(data.get('priority')||'Normal') as Task['priority'],minutes:Number(data.get('minutes'))||undefined,
    pinned:data.has('pinned'),tags,steps:JSON.parse(String(data.get('steps')||'[]')) as Task['steps'],title:String(data.get('title')).trim(),notes:String(data.get('notes')).trim()||undefined,
    ...dueChange,updatedAt}
  if(!id)return writeCore(()=>db.tasks.add({...fields,id:crypto.randomUUID(),createdAt:updatedAt,
    areaId,stageId:customStage,completedAt:done?updatedAt:undefined}))
  // Draft intent is independent of concurrent updates to the same task.
  const areaChanged=data.get('taskAreaChanged')==='true'
  const stageChanged=data.get('taskStageChanged')==='true'
  const completionChanged=data.get('taskCompletionChanged')==='true'
  return writeCore(()=>db.transaction('rw',db.tasks,async()=>{
    const live=await db.tasks.get(id)
    if(!live)throw new TaskUnavailableError()
    const moved=areaChanged&&areaId!==live.areaId
    const nextArea=moved?areaId:live.areaId
    const assignment:Pick<Task,'areaId'|'stageId'|'completedAt'>={}
    if(moved)assignment.areaId=areaId
    if(stageChanged||moved){
      if(customStage&&nextArea!==areaId)throw new TaskAssignmentChangedError()
      if(!done||moved)assignment.stageId=customStage
    }
    if(completionChanged)assignment.completedAt=done?live.completedAt??updatedAt:undefined
    await db.tasks.update(id,{...fields,...assignment})
    return id
  }))
}
export const deleteTask=(id:string)=>writeCore(()=>db.tasks.delete(id))
export function byDueDate(a:Task,b:Task){
  if(!a.dueAt)return b.dueAt?1:0
  if(!b.dueAt)return -1
  return Date.parse(a.dueAt)-Date.parse(b.dueAt)
}
export function toggleTask({id}:Pick<Task,'id'>){
  const updatedAt=new Date().toISOString()
  // Dexie runs this callback on the latest record in a read-write transaction.
  return writeCore(()=>db.tasks.update(id,task=>{
    task.completedAt=task.completedAt?undefined:updatedAt
    task.updatedAt=updatedAt
  }))
}
export function setTaskCompleted(id:string,completed:boolean){
  const updatedAt=new Date().toISOString()
  return writeCore(()=>db.tasks.update(id,task=>{
    if(!!task.completedAt===completed)return false
    task.completedAt=completed?updatedAt:undefined
    task.updatedAt=updatedAt
  }))
}
export function filterTasks(tasks:Task[],scope:string,today:string){
  return tasks.filter(t=>scope==='All tasks'||(scope==='Due today'?t.dueAt&&dateOf(t.dueAt)===today:
    t.completedAt?dateOf(t.completedAt)===today:!t.dueAt||dateOf(t.dueAt)<=today))
}

export function patchTask(id:string,changes:Pick<Task,'pinned'|'steps'>){
  return writeCore(()=>db.tasks.update(id,{...changes,updatedAt:new Date().toISOString()}))
}
export function categoriesOf(items:{category?:string}[]){
  return [...new Set(items.flatMap(t=>t.category?[t.category]:[]))].sort()
}
