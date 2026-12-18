import {useEffect,useRef} from 'react'
import {usePreferences} from '../settings/preferences'

export function useTileDepth(enabled:boolean){
  const board=useRef<HTMLDivElement>(null)
  const {motionIntensity}=usePreferences()
  useEffect(()=>{
    const grid=board.current
    if(!enabled||!grid||motionIntensity==='Off')return
    const allowed=matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)')
    let active:HTMLElement|null=null
    let frame=0
    let x=0
    let y=0
    function reset(){
      cancelAnimationFrame(frame)
      frame=0
      if(active)delete active.dataset.lit
      active=null
    }
    function paint(){
      frame=0
      if(!active)return
      const bounds=active.getBoundingClientRect()
      const dx=Math.max(0,Math.min(1,(x-bounds.left)/bounds.width))
      const dy=Math.max(0,Math.min(1,(y-bounds.top)/bounds.height))
      active.style.setProperty('--light-x',dx*100+'%')
      active.style.setProperty('--light-y',dy*100+'%')
      active.style.setProperty('--tilt-x',String(1-2*dy))
      active.style.setProperty('--tilt-y',String(2*dx-1))
      active.dataset.lit='true'
    }
    function move(event:PointerEvent){
      if(!allowed.matches||event.pointerType==='touch'||event.buttons){reset();return}
      const tile=event.target instanceof Element?event.target.closest<HTMLElement>('.tile'):null
      if(tile!==active){reset();active=tile}
      x=event.clientX
      y=event.clientY
      if(active&&!frame)frame=requestAnimationFrame(paint)
    }
    grid.addEventListener('pointermove',move)
    grid.addEventListener('pointerleave',reset)
    grid.addEventListener('pointerdown',reset)
    allowed.addEventListener('change',reset)
    return ()=>{
      reset()
      grid.removeEventListener('pointermove',move)
      grid.removeEventListener('pointerleave',reset)
      grid.removeEventListener('pointerdown',reset)
      allowed.removeEventListener('change',reset)
    }
  },[enabled,motionIntensity])
  return board
}
