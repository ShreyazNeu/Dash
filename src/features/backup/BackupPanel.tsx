import {useEffect,useId,useRef,useState} from 'react'
import {DatabaseBackup,Download,FileJson,HardDrive,ShieldCheck,TriangleAlert,Upload} from 'lucide-react'
import {snapshot,validate,replace,StalePreview,MigrationArchiveNotRestorable,type Backup} from '../../lib/backup'
import {Card} from '../../components/ui/card'
import {ArchiveIssue,migrationArchive} from '../../lib/migrationArchive'
import {desktop} from '../../lib/db'
import './backup.css'

type Review={local:Backup;incoming:Backup;fileName:string}
function downloadBackup(backup:Backup,prefix='vOS'){
  downloadFile(new Blob([JSON.stringify(backup,null,2)],{type:'application/json'}),backup.exportedAt,prefix)
}
function downloadFile(file:Blob,time:string,prefix:string){
  const a=document.createElement('a')
  const url=URL.createObjectURL(file)
  a.href=url
  a.download=prefix+'-'+time.replaceAll(':','-')+'.json'
  try{a.click()}finally{setTimeout(()=>URL.revokeObjectURL(url),30000)}
}

function Comparison({local,incoming,fileName,busy,onDownload,onCancel,onRestore}:Review&{
  busy:boolean;onDownload:()=>void;onCancel:()=>void;onRestore:()=>void
}){
  const title=useRef<HTMLHeadingElement>(null)
  useEffect(()=>{title.current?.focus()},[])
  const rows=[
    ['Tasks',local.tasks,incoming.tasks],
    ['Settings',local.settings,incoming.settings],
    ['Legacy habits',local.habits,incoming.habits],
    ['Legacy checks',local.habitCompletions,incoming.habitCompletions],
  ] as const
  return <section aria-label="Restore preview" className="backup-preview">
    <div className="backup-preview-head">
      <div>
        <h3 ref={title} tabIndex={-1}><ShieldCheck size={17} aria-hidden="true"/>Restore preview</h3>
        <p className="backup-preview-file">{fileName}</p>
      </div>
      <p className="backup-meta">Exported <time dateTime={incoming.exportedAt}>{new Date(incoming.exportedAt).toLocaleString()}</time></p>
    </div>
    <table aria-label="Record comparison" className="backup-comparison">
      <thead><tr><th scope="col">Records</th><th scope="col">Current</th><th scope="col">Backup</th><th scope="col">Removed</th></tr></thead>
      <tbody>{rows.map(([name,before,after],i)=>{
        if(i>1&&!before.length&&!after.length)return null
        const keys=new Set(after.map(x=>'id' in x?x.id:x.key))
        const lost=before.filter(x=>!keys.has('id' in x?x.id:x.key)).length
        return <tr key={name}>
          <th scope="row">{name}</th>
          <td>{before.length}</td><td>{after.length}</td>
          <td className={lost?'backup-removed':undefined}>{lost}</td>
        </tr>
      })}</tbody>
    </table>
    <p className="backup-warning"><TriangleAlert size={16} aria-hidden="true"/>
      <span>Records missing from the backup will be removed. Matching records will be overwritten. Save a recovery copy before replacing them.</span></p>
    <div className="backup-actions">
      <button disabled={busy} className="backup-action" onClick={onDownload}><Download size={16} aria-hidden="true"/>Download recovery copy</button>
      <button disabled={busy} className="backup-action" onClick={onCancel}>Cancel</button>
      <button disabled={busy} className="backup-action backup-destructive" onClick={onRestore}>Replace all data</button>
    </div>
  </section>
}

export function BackupPanel(){
  const [review,setReview]=useState<Review>()
  const [busy,setBusy]=useState(false)
  const [notice,setNotice]=useState<{text:string;error?:boolean}>()
  const [importIssue,setImportIssue]=useState('')
  const importIssueId=useId()
  const input=useRef<HTMLInputElement>(null)
  const returnToImport=useRef(false)
  const heading=useRef<HTMLHeadingElement>(null)
  useEffect(()=>{
    if(busy||!importIssue||!returnToImport.current)return
    returnToImport.current=false
    input.current?.focus()
  },[busy,importIssue])
  function showImportIssue(message:string){
    returnToImport.current=true
    setImportIssue(message)
  }
  async function run(action:()=>Promise<void>,failure:string){
    setNotice(undefined)
    setBusy(true)
    try{await action()}catch(error){
      if(error instanceof StalePreview){
        setReview(undefined)
        showImportIssue('Local records changed. Nothing was replaced. Choose the backup again to review the latest counts.')
      }else setNotice({error:true,text:error instanceof ArchiveIssue?error.message:failure})
    }finally{setBusy(false)}
  }
  return <Card className="backup-panel">
    <div className="backup-heading">
      <span className="backup-symbol" aria-hidden="true"><DatabaseBackup size={22}/></span>
      <div><h2 ref={heading} tabIndex={-1}>Backup and restore</h2><p>Keep a copy of your dashboard or bring back a previous one.</p></div>
      <span className="backup-local"><HardDrive size={14} aria-hidden="true"/>{desktop?"Local SQLite":"Browser storage"}</span>
    </div>
    <p className="backup-scope">{desktop?"This desktop workspace does not sync with the web app. A restore changes only this desktop workspace. Studio designs, images and the active timer stay in this desktop profile.":"This browser workspace does not sync with the Windows app. Use the same browser profile and site address to access these records."}</p>
    <div className="backup-options">
      <section className="backup-option" aria-label="Export current data">
        <span className="backup-symbol" aria-hidden="true"><Download size={18}/></span>
        <h3>Export a copy</h3>
        <p>Save your records outside this {desktop?'desktop app':'browser'}. Themes and photos aren't included in the standard JSON file.</p>
        <button disabled={busy} className="add backup-action" onClick={()=>{void run(async()=>{
          downloadBackup(await snapshot())
          setNotice({text:'Backup download started.'})
        },'Could not create a backup. Check available storage and download settings, then try again.')}}>Export JSON</button>
        <button disabled={busy} className="backup-action" onClick={()=>{void run(async()=>{
          const archive=await migrationArchive()
          downloadFile(archive.file,archive.exportedAt,'vOS-migration')
          setNotice({text:archive.missingTheme?'Archive download started. The previously selected Studio theme was missing and couldn’t be included.':'Migration archive download started.'})
        },'Could not create a migration archive. Your saved data was not changed.')}}>Export migration archive</button>
        <small>Includes Studio designs and images. For offline migration; not for standard restore.</small>
      </section>
      <section className="backup-option" aria-label="Restore from a file">
        <span className="backup-symbol" aria-hidden="true"><Upload size={18}/></span>
        <h3>Restore a backup</h3>
        <p>Choose a standard vOS JSON backup to compare it with the current records. Nothing is replaced until you confirm.</p>
        <label className="backup-action backup-file">
          <FileJson size={16} aria-hidden="true"/><span>Choose JSON file</span>
          <input ref={input} aria-label="Import JSON" aria-invalid={importIssue?true:undefined} aria-describedby={importIssue?importIssueId:undefined}
            disabled={busy} type="file" accept=".json,application/json" onChange={e=>{
            const f=e.target.files?.[0]
            e.target.value=''
            if(!f)return
            setReview(undefined)
            setImportIssue('')
            void run(async()=>{
              let source:string
              try{source=await f.text()}catch{
                showImportIssue('Could not read this file. Choose another vOS JSON backup.')
                return
              }
              let incoming:Backup
              try{incoming=validate(source)}catch(error){
                showImportIssue(error instanceof MigrationArchiveNotRestorable?
                  'This is a migration archive. Restore needs a standard vOS JSON backup.':error instanceof SyntaxError?
                  'This file is not valid JSON. Choose a JSON file exported from vOS.':
                  'This JSON is not a supported vOS backup. Choose an original export from vOS.')
                return
              }
              setReview({incoming,local:await snapshot(),fileName:f.name})
              setNotice({text:'Backup validated. Review the comparison before replacing data.'})
            },'Could not compare this backup with local records. Check available storage and try again.')
          }}/>
        </label>
        <p id={importIssueId} className="backup-import-issue" role="alert">{importIssue}</p>
      </section>
    </div>
    <p className="backup-scope"><strong>Standard and folder backups:</strong> tasks, work areas, layouts and settings. <strong>Migration archive:</strong> also includes Studio designs and images. A running timer is not exported.</p>
    {review&&<Comparison {...review} busy={busy}
      onDownload={()=>{void run(async()=>{
        downloadBackup(await snapshot(),'vOS-recovery')
        setNotice({text:'Recovery copy download started.'})
      },'Could not download the recovery copy. The comparison is still available. Try again before restoring.')}}
      onCancel={()=>{setReview(undefined);setNotice(undefined);input.current?.focus()}}
      onRestore={()=>{
        if(!confirm('Replace all current records and settings with this file?'))return
        void run(async()=>{
          await replace(review.incoming,review.local)
          setReview(undefined)
          heading.current?.focus()
          setNotice({text:'Backup restored.'})
        },'Could not replace the records. Nothing was replaced. Check available storage and try again.')
      }}/>}
    <p className="backup-notice" role="status">{notice?.error?undefined:notice?.text}</p>
    <p className="backup-notice" data-error role="alert">{notice?.error?notice.text:undefined}</p>
  </Card>
}
