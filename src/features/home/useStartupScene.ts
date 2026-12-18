import {useCallback,useEffect,useState} from 'react'
import {available} from './webgl'

const grace=700
const quiet=240
let unlocked=false
let firstAutomaticMount:number|undefined

// A local SVG is already available. Load the optional renderer after the
// first shell response, not during a keyboard/pointer gesture or sidebar motion.
export function useStartupScene(explicit:boolean){
  const [support,setSupported]=useState<boolean>()
  const failure=useCallback(()=>setSupported(false),[])
  const pending=support===undefined
  useEffect(()=>{
    if(!pending)return
    function probe(){
      let supported=false
      try{supported=available()}catch{/* Keep the static scene if the optional probe fails. */}
      setSupported(supported)
    }
    if(explicit||unlocked){
      const timer=window.setTimeout(probe,0)
      return ()=>clearTimeout(timer)
    }
    firstAutomaticMount??=performance.now()
    let timer:number|undefined
    let idle:number|undefined
    let lastInput=0
    function track(){lastInput=performance.now()}
    function retry(wait:number){clearTimeout(timer);timer=window.setTimeout(check,wait)}
    function busy(){return performance.now()-lastInput<quiet||
      !!document.querySelector('.shell[data-sidebar-moving]')}
    function mark(){
      idle=undefined
      if(document.hidden)return
      if(busy()){retry(80);return}
      unlocked=true
      probe()
    }
    function check(){
      timer=undefined
      if(document.hidden)return
      if(busy()){retry(80);return}
      if(typeof requestIdleCallback==='function')idle=requestIdleCallback(mark,{timeout:1000})
      else retryIdle()
    }
    function retryIdle(){timer=window.setTimeout(mark,40)}
    function resume(){
      if(!document.hidden)retry(Math.max(0,(firstAutomaticMount??0)+grace-performance.now()))
      else{
        clearTimeout(timer)
        if(idle!==undefined)cancelIdleCallback(idle)
      }
    }
    document.addEventListener('visibilitychange',resume)
    window.addEventListener('pointerdown',track,true)
    window.addEventListener('keydown',track,true)
    resume()
    return ()=>{
      document.removeEventListener('visibilitychange',resume)
      window.removeEventListener('pointerdown',track,true)
      window.removeEventListener('keydown',track,true)
      clearTimeout(timer)
      if(idle!==undefined)cancelIdleCallback(idle)
    }
  },[pending,explicit])
  return {support,failure}
}
