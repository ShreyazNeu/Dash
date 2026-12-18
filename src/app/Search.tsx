import {useEffect,useId,useLayoutEffect,useRef,useState} from 'react'
import {Search as Icon,X} from 'lucide-react'
import {categoriesOf,useTasks} from '../features/tasks/queries'
import {TaskEditor} from '../features/tasks/TaskEditor'
import {useFields} from '../features/tasks/fields'
import './picker.css'

const batchSize=50

export function Search(){
  const dialog=useRef<HTMLDialogElement>(null)
  const [visible,show]=useState(false)
  function open(){show(true);dialog.current?.showModal()}
  useEffect(()=>{
    function key(e:KeyboardEvent){
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('dialog[open]')){
        e.preventDefault();open()
      }
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  },[])
  return <>
    <button className="control search" title="Search tasks (Ctrl K)" onClick={open}><Icon size={16}/><span className="workspace-action-label">Search tasks</span><kbd aria-hidden="true">Ctrl K</kbd></button>
    <dialog className="picker" ref={dialog} aria-label="Search tasks" onClose={e=>{if(e.target===e.currentTarget)show(false)}}>
      {visible&&<SearchResults close={()=>dialog.current?.close()}/>}
    </dialog>
  </>
}

function SearchResults({close}:{close:()=>void}){
  const [query,set]=useState('')
  const [limit,show]=useState(batchSize)
  const input=useRef<HTMLInputElement>(null)
  const list=useRef<HTMLDivElement>(null)
  const listId=useId()
  const nextFocus=useRef<number|null>(null)
  useLayoutEffect(()=>{
    const index=nextFocus.current
    if(index===null)return
    const trigger=list.current?.children.item(index)?.querySelector<HTMLButtonElement>('button')
    const target=trigger??input.current
    target?.focus()
    nextFocus.current=null
  },[limit])
  const tasks=useTasks()
  const fields=useFields().filter(f=>f.visible)
  const categories=categoriesOf(tasks??[])
  const term=query.trim().toLowerCase()
  const results=tasks?.filter(t=>!term||[t.title,t.notes,t.category,t.priority,...t.tags??[],...t.steps?.map(s=>s.title)??[],
    ...fields.flatMap(f=>t.custom?.[f.id]??[])].join(' ').toLowerCase().includes(term))
  const shown=results?.slice(0,limit)
  const total=results?.length??0
  const visibleCount=shown?.length??0
  return <div className="picker-content">
    <div className="bar"><input ref={input} autoFocus name="search" autoComplete="off" className="field grow" type="search" aria-label="Search terms" onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();close()}}} placeholder="Search tasks, tags, notes or fields…" value={query} onChange={e=>{set(e.target.value);show(batchSize);if(list.current)list.current.scrollTop=0}}/>
      <button aria-label="Close search" onClick={close}><X size={16}/></button></div>
    <small role="status">{results ? results.length+(results.length===1?' result':' results') : 'Loading…'}</small>
    {!!shown?.length&&<div className="picker-list search-results" ref={list} id={listId}>
      {shown.map(t=><div key={t.id} className="item"><TaskEditor task={t} categories={categories}
        trigger={<>{t.title} <small>{t.category} · {t.completedAt?'Done':'Open'}</small></>}/></div>)}
    </div>}
    {visibleCount<total&&<div className="picker-actions items-center gap-3">
      <small>Showing {visibleCount} of {total}</small>
      <button type="button" className="mini-action ml-auto" aria-controls={listId} onClick={()=>{
        nextFocus.current=visibleCount
        show(limit+batchSize)
      }}>Show more</button>
    </div>}
  </div>
}
