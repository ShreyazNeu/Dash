import {useEffectEvent,useLayoutEffect,useRef} from 'react'

// Matches the CSS quadratic ease-out curve used for the committed SVG/HTML fills.
export const valueMotionMillis=520
export function useValueMotion(values:number[],motion:boolean,paint:(values:number[])=>void){
  const displayed=useRef(values)
  const apply=useEffectEvent(paint)
  const key=values.join(',')
  useLayoutEffect(()=>{
    const target=key.split(',').map(Number)
    const from=displayed.current
    const draw=(values:number[])=>{displayed.current=values;apply(values)}
    if(!motion||from.length!==target.length||target.every((value,index)=>value===from[index])){
      draw(target)
      return
    }
    draw(from)
    let frame=0
    const started=performance.now()
    function tick(now:number){
      const time=Math.max(0,Math.min(1,(now-started)/valueMotionMillis))
      const amount=1-(1-time)**2
      draw(target.map((value,index)=>from[index]+(value-from[index])*amount))
      if(time<1)frame=requestAnimationFrame(tick)
    }
    frame=requestAnimationFrame(tick)
    return ()=>cancelAnimationFrame(frame)
  },[key,motion])
}
