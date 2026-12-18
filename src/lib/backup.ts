import {validCapacity} from '../features/home/workload'
import {validAreas,base,unassigned} from '../features/tasks/areas'
import {validFields} from '../features/tasks/fields'
import {readLayouts} from '../features/home/layout'
import {db,writeCore} from './db'
export function snapshot(){
  return db.transaction('r',db.tables,async()=>({
    version:1, exportedAt:new Date().toISOString(),
    tasks:await db.tasks.toArray(), habits:await db.habits.toArray(),
    habitCompletions:await db.habitCompletions.toArray(),settings:await db.settings.toArray()
  }))
}
export type Backup=Awaited<ReturnType<typeof snapshot>>
function requireValid(ok:unknown):asserts ok{
  if(!ok)throw Error('Invalid backup. Check the version, fields, links and duplicate records.')
}
const text=(v:unknown)=>typeof v==='string'&&!!v.trim()
const date=(s:string)=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s)
const iso=(s:string)=>typeof s==='string'&&date(s.slice(0,10))&&/T\d\d:\d\d:\d\d(\.\d+)?(Z|[+-]\d\d:\d\d)$/.test(s.slice(10))&&Number.isFinite(Date.parse(s))
const uuid=(s:string)=>typeof s==='string'&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s)
export class MigrationArchiveNotRestorable extends Error {}
export function validate(raw:string):Backup{
  const b:Backup=JSON.parse(raw,(_,v)=>{
    requireValid(typeof v!=='number'||Number.isFinite(v))
    return v
  })
  if(b?.version===2)throw new MigrationArchiveNotRestorable()
  requireValid(b?.version===1&&iso(b.exportedAt))
  for(const list of [b.tasks,b.habits,b.habitCompletions,b.settings])requireValid(Array.isArray(list))
  for(const list of [b.tasks,b.habits,b.habitCompletions]){
    const seen=new Set<string>()
    for(const item of list){
      requireValid(uuid(item?.id)&&!seen.has(item.id))
      seen.add(item.id)
    }
  }
  for(const item of [...b.tasks,...b.habits])requireValid(text(item.title)&&iso(item.createdAt)&&iso(item.updatedAt))
  for(const t of b.tasks)requireValid((t.notes===undefined||typeof t.notes==='string')&&
    (t.dueAt===undefined||iso(t.dueAt))&&(t.completedAt===undefined||iso(t.completedAt)))
  for(const h of b.habits)requireValid(h.archivedAt===undefined||iso(h.archivedAt))
  const ids=new Set(b.habits.map(h=>h.id))
  const pairs=new Set<string>()
  for(const c of b.habitCompletions){
    const pair=c.habitId+'_'+c.date
    requireValid(ids.has(c.habitId)&&date(c.date)&&iso(c.completedAt)&&!pairs.has(pair))
    pairs.add(pair)
  }
  const keys=new Set<string>()
  for(const s of b.settings){
    requireValid(text(s?.key)&&!keys.has(s.key)&&Object.hasOwn(s,'value'))
    keys.add(s.key)
  }
  const settings=new Map(b.settings.map(s=>[s.key,s.value]))
  if(settings.has('presetId'))requireValid(['','paper','slate','dusk'].includes(settings.get('presetId') as string))
  if(settings.has('cardTexture'))requireValid(['Plain','Fibers','Circuit','Satin'].includes(settings.get('cardTexture') as string))
  if(settings.has('motionIntensity'))requireValid(['Off','Subtle','Balanced','Expressive'].includes(settings.get('motionIntensity') as string))
  if(settings.has('capacityWeek'))requireValid(validCapacity(settings.get('capacityWeek')))
  const areas=settings.has('areas')?settings.get('areas'):base
  requireValid(validAreas(areas))
  const fields=settings.has('fields')?settings.get('fields'):[]
  requireValid(validFields(fields))
  if(settings.has('layouts')){
    const layouts=settings.get('layouts')
    requireValid(readLayouts(layouts)===layouts)
  }
  for(const t of b.tasks){
    const area=areas.slice(1).find(a=>a.id===(t.areaId??unassigned))
    requireValid(area&&(t.stageId==null||area.stages.some(s=>s.id===t.stageId)))
    requireValid(t.priority===undefined||['Low','Normal','High'].includes(t.priority))
    requireValid(t.minutes===undefined||(Number.isSafeInteger(t.minutes)&&t.minutes>0))
    requireValid(t.category===undefined||text(t.category))
    requireValid(t.pinned===undefined||typeof t.pinned==='boolean')
    requireValid(t.color===undefined||(typeof t.color==='string'&&/^#[0-9a-f]{6}$/i.test(t.color)))
    requireValid(t.tags===undefined||(Array.isArray(t.tags)&&t.tags.every(text)))
    requireValid(t.steps===undefined||(Array.isArray(t.steps)&&t.steps.every(s=>uuid(s?.id)&&text(s.title)&&typeof s.done==='boolean')&&
      new Set(t.steps.map(s=>s.id)).size===t.steps.length))
    if(t.custom!==undefined){
      requireValid(t.custom&&typeof t.custom==='object'&&!Array.isArray(t.custom))
      for(const [key,values] of Object.entries(t.custom)){
        requireValid(fields.some(f=>f.id===key)&&Array.isArray(values)&&values.every(v=>typeof v==='string'))
      }
    }
  }
  return b
}
export class StalePreview extends Error {}
function contents(b:Backup){
  return JSON.stringify([b.tasks,b.settings,b.habits,b.habitCompletions])
}
export function replace(backup:Backup,reviewed:Backup){
  const b=validate(JSON.stringify(backup))
  return writeCore(()=>db.transaction('rw',db.tables,async()=>{
    // Nested Dexie reads share this write transaction. Even same-count edits invalidate review.
    if(contents(await snapshot())!==contents(reviewed))throw new StalePreview()
    for(const table of [db.tasks,db.habits,db.habitCompletions,db.settings])await table.clear()
    await db.tasks.bulkAdd(b.tasks)
    await db.habits.bulkAdd(b.habits)
    await db.habitCompletions.bulkAdd(b.habitCompletions)
    await db.settings.bulkAdd(b.settings)
  }))
}
