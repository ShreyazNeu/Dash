import {useEffect,useLayoutEffect,useRef,useState,useSyncExternalStore} from 'react'
import App from './app/App'
import {nativeStorageIssue,startNativeStorage,subscribeNativeStorage} from './lib/db'
import './nativeWorkspace.css'

let starting:Promise<void>|undefined

function StorageRecovery({problem,reload}:{problem:string;reload:()=>void}){
  const modal=useRef<HTMLDialogElement>(null)
  const action=useRef<HTMLButtonElement>(null)
  useLayoutEffect(()=>{
    const dialog=modal.current!
    dialog.showModal()
    action.current?.focus()
    return ()=>dialog.close()
  },[])
  return <dialog ref={modal} className="native-workspace-recovery" aria-label="Desktop storage problem" onCancel={event=>event.preventDefault()}>
    <h2>Desktop storage needs attention</h2>
    <p role="alert">{problem}</p><button ref={action} type="button" onClick={reload}>Reload saved data</button>
  </dialog>
}

export function NativeWorkspace(){
  const [state,setState]=useState<'opening'|'ready'|'failed'>('opening')
  const [reason,setReason]=useState('')
  const problem=useSyncExternalStore(subscribeNativeStorage,nativeStorageIssue)
  useEffect(()=>{
    let mounted=true
    starting??=startNativeStorage()
    void starting.then(()=>{if(mounted)setState('ready')},error=>{
      if(!mounted)return
      setReason(error instanceof Error&&error.message.includes('previous desktop cache')?
        'A previous desktop cache was found, but SQLite is empty. It was left untouched. Recover the desktop database before starting again.':
        'Saved data was left untouched. Check that your desktop database is available, then try again.')
      setState('failed')
    })
    return ()=>{mounted=false}
  },[])
  const reload=()=>window.location.reload()
  if(state!=='ready')return <main className="native-workspace-opening" aria-label="Desktop storage">
    {state==='opening'?<p role="status">Opening the desktop SQLite workspace…</p>:
      <><div role="alert"><h1>Could not open the SQLite workspace</h1><p>{reason}</p></div>
      <button type="button" onClick={reload}>Try again</button></>}
  </main>
  return <>
    {problem&&<StorageRecovery problem={problem} reload={reload}/>}
    <div inert={!!problem}><App/></div>
  </>
}
