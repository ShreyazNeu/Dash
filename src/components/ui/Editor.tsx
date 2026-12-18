import {useId,useLayoutEffect,useRef,useState,type ReactNode} from 'react'
import {Pencil,Plus,X,Trash2} from 'lucide-react'
import {FieldFeedback} from './FieldFeedback'

type Props = {
  kind:string; title?:string; children?:ReactNode; trigger?:ReactNode
  save:(data:FormData)=>Promise<unknown>
  remove?:()=>Promise<unknown>
  describeFailure?:(error:unknown)=>string|undefined
}
export function Editor(props:Props){
  // Bind a draft to the task that opened it, even if the behind-dialog view changes.
  const [draft,setDraft]=useState<Props>()
  const {title,trigger,kind}=props
  const label=title?'Edit '+kind:'Add '+kind
  return <>
    <button type="button" className={trigger?'launch':title?'edit':'add'} title={title?'Edit '+title:label}
      aria-label={trigger?undefined:title?'Edit '+title:label} onClick={()=>setDraft(props)}>
      {trigger??(title?<Pencil size={15}/>:<><Plus size={15}/>{label}</>)}
    </button>
    {draft&&<EditorDialog {...draft} label={(draft.title?'Edit ':'Add ')+draft.kind} close={()=>setDraft(undefined)}/>}
  </>
}

function EditorDialog({kind,title,children,save,remove,describeFailure,label,close}:Props&{label:string;close:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null)
  const titleInput=useRef<HTMLInputElement>(null)
  const titleMessageId=useId()
  const [error,fail]=useState('')
  const [titleError,setTitleError]=useState('')
  const [busy,setBusy]=useState(false)
  useLayoutEffect(()=>{
    dialog.current!.showModal()
    titleInput.current?.focus()
  },[])
  function invalidTitle(){
    setTitleError(kind==='task'?'Enter a task title.':'Enter a title.')
    requestAnimationFrame(()=>titleInput.current?.focus())
  }
  async function run(action:()=>Promise<unknown>,verb:'save'|'delete'){
    fail('')
    setBusy(true)
    try {await action();dialog.current?.close()}
    catch(error) {fail(describeFailure?.(error)??('Could not '+verb+' this '+kind+'. Check available browser storage and try again.'))}
    finally {setBusy(false)}
  }
  return <dialog className="editor" ref={dialog} aria-label={label} onClose={e=>{if(e.target===e.currentTarget)close()}}>
    <form onSubmit={e=>{
      e.preventDefault()
      const data=new FormData(e.currentTarget)
      if(!String(data.get('title')??'').trim()){invalidTitle();return}
      void run(()=>save(data),'save')
    }}>
      <div className="bar"><h2>{label}</h2><button type="button" aria-label="Close" onClick={()=>dialog.current?.close()}><X size={19}/></button></div>
      <div className="editor-body">
        <div className="editor-title-field">
          <label>Title<input ref={titleInput} required pattern=".*\S.*" name="title"
            placeholder={kind==='task'?'What needs doing?':'Name your habit'} defaultValue={title}
            aria-invalid={titleError?true:undefined} aria-describedby={titleError?titleMessageId:undefined}
            onInvalid={e=>{e.preventDefault();invalidTitle()}}
            onInput={e=>{if(e.currentTarget.value.trim())setTitleError('')}}/></label>
          <FieldFeedback id={titleMessageId}>{titleError}</FieldFeedback>
        </div>
        {children}
      </div>
      <footer>
        <FieldFeedback className="editor-save-feedback">{error}</FieldFeedback>
        {remove&&<button className="danger flex items-center gap-2" type="button" disabled={busy} onClick={()=>{
          if(confirm('Delete this task and its subtasks?'))void run(remove,'delete')
        }}><Trash2 size={15}/>Delete {kind}</button>}
        <button type="button" className="ml-auto" onClick={()=>dialog.current?.close()}>Cancel</button>
        <button className="add" disabled={busy}>Save {kind}</button>
      </footer>
    </form>
  </dialog>
}
