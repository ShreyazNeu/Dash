import Dexie,{type Table,type Transaction} from 'dexie'
import {invoke,isTauri} from '@tauri-apps/api/core'
import type {Task} from '../../features/tasks/model'
import type {Habit,HabitCompletion} from '../../features/habits/model'
import type {Setting} from '../../features/settings/model'
import {validate,type Backup} from '../backup'

export const desktop=isTauri()
const oldStores={
  tasks:'id,dueAt,completedAt,createdAt',
  habits:'id,createdAt,archivedAt',
  habitCompletions:'id,habitId,date,&[habitId+date]',
  settings:'key',
}
const taskIndexes='id,dueAt,completedAt,createdAt,category,priority,*tags'

class Database extends Dexie {
  tasks!: Table<Task,string>
  habits!: Table<Habit,string>
  habitCompletions!: Table<HabitCompletion,string>
  settings!: Table<Setting,string>
  constructor(){
    // This cache never reads or writes the browser/PWA's Daymark database.
    super(desktop?'Daymark-native-projection':'Daymark')
    if(desktop)this.version(2).stores({...oldStores,tasks:taskIndexes})
    else{
      this.version(1).stores(oldStores)
      this.version(2).stores({tasks:taskIndexes})
        .upgrade(tx=>tx.table('tasks').toCollection().modify(t=>{t.priority??='Normal';t.tags??=[];t.steps??=[]}))
    }
  }
}
export const db=new Database()

const authorized=new WeakSet<object>()
const subscribers=new Set<()=>void>()
let revision:number|undefined
let blocked=''
let tail:Promise<void>=Promise.resolve()
export function nativeStorageIssue(){return blocked}
export function subscribeNativeStorage(listener:()=>void){
  subscribers.add(listener)
  return ()=>{subscribers.delete(listener)}
}

function stopWriting(){
  revision=undefined
  if(!blocked){
    blocked='SQLite could not confirm this change. Reload saved data before making more edits.'
    for(const listener of subscribers)listener()
  }
}
if(desktop)db.use({stack:'dbcore',name:'desktop-write-boundary',create:core=>({
  ...core,
  table(name){
    const table=core.table(name)
    return {...table,mutate(request){
      if(!authorized.has(request.trans)){
        stopWriting()
        return Promise.reject(Error('Core desktop writes must use writeCore.'))
      }
      return table.mutate(request)
    }}
  },
})})

function queue<T>(operation:()=>Promise<T>){
  const next=tail.then(operation)
  tail=next.then(()=>{},()=>{})
  return next
}
type NativeReply={revision:number;snapshot:unknown}
function revisionFrom(value:unknown){
  if(!Number.isSafeInteger(value)||Number(value)<0)throw Error('Invalid SQLite storage revision.')
  return Number(value)
}
async function writeProjection(tx:Transaction,data:Backup){
  authorized.add(tx.idbtrans)
  await db.tasks.clear()
  await db.habits.clear()
  await db.habitCompletions.clear()
  await db.settings.clear()
  await db.tasks.bulkAdd(data.tasks)
  await db.habits.bulkAdd(data.habits)
  await db.habitCompletions.bulkAdd(data.habitCompletions)
  await db.settings.bulkAdd(data.settings)
}
async function coreData(){
  return {tasks:await db.tasks.toArray(),habits:await db.habits.toArray(),
    habitCompletions:await db.habitCompletions.toArray(),settings:await db.settings.toArray()}
}
const ipcTimeout=15_000
export function startNativeStorage(){
  return queue(async()=>{
    if(!desktop)return
    // Keep the projection write lock while obtaining the canonical view. If
    // the app is opened twice, a stale bootstrap cannot overwrite a newer
    // cache while a successful save is being acknowledged.
    const next=await db.transaction('rw',db.tables,async tx=>{
      const result=await Dexie.waitFor(invoke<NativeReply>('load_dashboard'),ipcTimeout)
      const currentRevision=revisionFrom(result.revision)
      if(result.snapshot===null){
        if(currentRevision!==0)throw Error('A nonempty revision did not contain a SQLite snapshot.')
        const old=await coreData()
        if(Object.values(old).some(rows=>rows.length))
          throw Error('SQLite is empty but a previous desktop cache exists. Recovery is required before opening this workspace.')
      }else{
        if(currentRevision===0)throw Error('Unexpected SQLite snapshot at revision zero.')
        const saved=validate(JSON.stringify(result.snapshot))
        await writeProjection(tx,saved)
      }
      return currentRevision
    })
    revision=next
  })
}

export function writeCore<T>(operation:()=>PromiseLike<T>):Promise<T>{
  if(!desktop)return Promise.resolve(operation())
  const parent=Dexie.currentTransaction
  if(parent?.db===db){
    if(authorized.has(parent.idbtrans))return Promise.resolve(operation())
    stopWriting()
    return Promise.reject(Error('A desktop edit was attempted inside an unmanaged transaction.'))
  }
  return queue(async()=>{
    if(revision===undefined)throw Error(blocked||'SQLite storage is not ready.')
    const expectedRevision=revision
    let attempted=false
    let updated=expectedRevision
    try{
      const result=await db.transaction('rw',db.tables,async tx=>{
        authorized.add(tx.idbtrans)
        const before=JSON.stringify(await coreData())
        const result=await operation()
        const after=await coreData()
        if(before===JSON.stringify(after))return result
        const snapshot=validate(JSON.stringify({version:1,exportedAt:new Date().toISOString(),...after}))
        attempted=true
        const saved=await Dexie.waitFor(invoke<NativeReply>('save_dashboard',{expectedRevision,snapshot}),ipcTimeout)
        updated=revisionFrom(saved.revision)
        if(updated!==expectedRevision+1||!saved.snapshot)throw Error('Unexpected SQLite save acknowledgement.')
        return result
      })
      revision=updated
      return result
    }catch(error){
      // On timeout, conflict, or a failed local commit after a durable save,
      // the cache can no longer attest to SQLite. Never retry on its behalf.
      if(attempted)stopWriting()
      throw error
    }
  })
}
