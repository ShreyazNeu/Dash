import Dexie,{type Table} from 'dexie'
import {useLiveQuery} from 'dexie-react-hooks'
import {useEffect,useState} from 'react'
import {FolderOpen} from 'lucide-react'
import {snapshot} from '../../lib/backup'
import {Card} from '../../components/ui/card'
import './backup.css'

type Directory=FileSystemDirectoryHandle & {
  queryPermission:(options:{mode:'readwrite'})=>Promise<PermissionState>
}
type Picker=Window & {showDirectoryPicker?:(options:{mode:'readwrite'})=>Promise<Directory>}
type Destination={id:string;folder:Directory;last?:string}
// Browser permissions stay device-specific and never enter a portable JSON file.
const device=new Dexie('Daymark-device') as Dexie & {destinations:Table<Destination,string>}
device.version(1).stores({destinations:'id'})
const options={mode:'readwrite'} as const
const backupEvery=86400000
function timeUntilBackup(last?:string){
  const savedAt=last?Date.parse(last):NaN
  return Number.isFinite(savedAt)?Math.max(0,savedAt+backupEvery-Date.now()):0
}
async function withFolderLock(action:()=>Promise<void>){
  if(navigator.locks)await navigator.locks.request('vos-folder-backup',action)
  else await action()
}

async function write(folder:Directory){
  if(await folder.queryPermission(options)!=='granted')throw Error('Choose the folder again to allow writing.')
  const data=await snapshot()
  const name='vOS-'+data.exportedAt.replaceAll(':','-')+'-'+crypto.randomUUID().slice(0,8)+'.json'
  const file=await folder.getFileHandle(name,{create:true})
  const stream=await file.createWritable()
  await stream.write(JSON.stringify(data,null,2))
  await stream.close()
  return data.exportedAt
}
export function Folder({visible}:{visible:boolean}){
  const dest=useLiveQuery(()=>device.destinations.get('auto'))
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const supported=!!(window as Picker).showDirectoryPicker
  const last=dest?.last
  const name=dest?.folder.name
  useEffect(()=>{
    if(!name||busy||error)return
    let stopped=false
    let timer:ReturnType<typeof setTimeout>
    function schedule(since?:string){
      timer=setTimeout(async()=>{
        try{
          await withFolderLock(async()=>{
            const current=await device.destinations.get('auto')
            if(stopped||!current)return
            // Another window may have saved today's copy while this one waited.
            if(timeUntilBackup(current.last)>0){schedule(current.last);return}
            const last=await write(current.folder)
            await device.destinations.update('auto',{last})
          })
        }catch{
          if(!stopped)setError('Automatic backup paused. Choose the folder again or export manually.')
        }
      },timeUntilBackup(since))
    }
    schedule(last)
    return ()=>{stopped=true;clearTimeout(timer)}
  },[last,name,busy,error])
  async function choose(){
    try{
      setBusy(true)
      const folder=await (window as Picker).showDirectoryPicker!(options)
      await withFolderLock(async()=>{
        const last=await write(folder)
        // Publish the new destination only when its first backup already exists.
        await device.destinations.put({id:'auto',folder,last})
      })
      setError('')
    }catch(e){
      if(!(e instanceof DOMException&&e.name==='AbortError'))setError('Cannot write to this folder. Try another or use Export JSON.')
    }finally{setBusy(false)}
  }
  async function stop(){
    setBusy(true)
    try{
      await withFolderLock(async()=>{await device.destinations.delete('auto')})
      setError('')
    }catch{setError('Could not stop automatic backups. Try again.')}
    finally{setBusy(false)}
  }
  if(!visible)return error?<p role="alert">{error}</p>:null
  return <Card className="backup-folder">
    <div className="backup-heading">
      <span className="backup-symbol" aria-hidden="true"><FolderOpen size={20}/></span>
      <div><h2>Folder backup</h2>
        <p>{supported?'Save a new JSON file now and every 24 hours while vOS is running and has permission. Older backups are kept.':'This browser supports manual JSON export only.'}</p>
      </div>
    </div>
    {supported&&<div className="backup-folder-status">
      <strong>{name||'No folder selected'}</strong>
      <span>{error?'Backup paused':last?'Last saved '+new Date(last).toLocaleString():dest?'Waiting for first backup':'Choose one to enable automatic backups on this device.'}</span>
    </div>}
    <div className="backup-actions">
      {supported&&<button disabled={busy} className="add backup-action" onClick={choose}>Choose folder and save</button>}
      {dest&&<button disabled={busy} className="backup-action" onClick={stop}>Stop automatic backups</button>}
    </div>
    {error&&<p role="alert" className="backup-notice" data-error>{error}</p>}
  </Card>
}
