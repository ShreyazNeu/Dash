import {useEffect,useRef,useState} from 'react'
import {Check,Trash2} from 'lucide-react'
import './deleteTheme.css'

const holdMs=1100

export function DeleteTheme({remove}:{remove:()=>void}){
  const [holding,setHolding]=useState(false)
  const [ready,setReady]=useState(false)
  const timer=useRef<number | undefined>(undefined)
  const started=useRef<number | null>(null)
  const released=useRef<'tap'|'hold'|'cancel'>('cancel')
  function cancel(){
    clearTimeout(timer.current)
    started.current=null
    setHolding(false)
    setReady(false)
  }
  useEffect(()=>{
    window.addEventListener('blur',cancel)
    return ()=>{
      window.removeEventListener('blur',cancel)
      clearTimeout(timer.current)
    }
  },[])
  return <button type="button" className="delete-theme" aria-label="Delete saved theme"
    title="Click to confirm or hold until the check appears and release to delete the theme and its images"
    style={{animationDuration:holdMs+'ms'}} data-holding={holding}
    onPointerDown={e=>{
      if(!e.isPrimary||e.button!==0)return
      cancel()
      released.current='cancel'
      started.current=e.timeStamp
      setHolding(true)
      timer.current=window.setTimeout(()=>setReady(true),holdMs)
    }}
    onPointerMove={e=>{
      if(!holding||!e.isPrimary)return
      // Touch capture can keep delivering events outside the button.
      const box=e.currentTarget.getBoundingClientRect()
      if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)cancel()
    }}
    onBlur={cancel} onPointerLeave={cancel} onPointerCancel={cancel}
    onPointerUp={e=>{
      if(!e.isPrimary||e.button!==0||started.current===null)return
      const elapsed=e.timeStamp-started.current
      if(elapsed<350)released.current='tap'
      if(ready)released.current='hold'
      cancel()
    }}
    onClick={e=>{
      const gesture=released.current
      released.current='cancel'
      if(e.detail===0||gesture==='tap'){
        if(confirm('Delete this saved theme and its card images?'))remove()
      }else if(gesture==='hold')remove()
    }}>
    {ready?<Check size={16}/>:<Trash2 size={16}/>}
  </button>
}
