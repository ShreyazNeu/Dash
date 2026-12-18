// A local view transition, independent of theme persistence or live-query ownership.
import './themeReveal.css'

type Commit=()=>void|Promise<unknown>
export type RevealClick={detail:number;clientX:number;clientY:number}
let active:ViewTransition|undefined

export function themeIsLight(){return document.querySelector('.shell')?.classList.contains('light')??false}

function waitForPaint(matches:()=>boolean){
  if(matches())return Promise.resolve(true)
  return new Promise<boolean>(resolve=>{
    function finish(result:boolean){clearTimeout(timer);observer.disconnect();resolve(result)}
    const observer=new MutationObserver(()=>{if(matches())finish(true)})
    const timer=window.setTimeout(()=>finish(matches()),420)
    observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','data-look','data-saved-look']})
  })
}

export async function revealTheme(origin:HTMLElement,reverse:boolean,commit:Commit,matches:()=>boolean,click?:RevealClick){
  const box=origin.getBoundingClientRect()
  const point=click&&click.detail>0?{x:click.clientX,y:click.clientY}:{x:box.left+box.width/2,y:box.top+box.height/2}
  // Save every legitimate choice even if a previous effect is interrupted.
  if(active){
    const previous=active
    previous.skipTransition()
    await previous.updateCallbackDone.catch(()=>{})
  }
  const reduce=window.matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)')
  const shell=origin.closest<HTMLElement>('.shell')
  if(!document.startViewTransition||reduce.matches||shell?.dataset.intensity==='Off'||document.visibilityState==='hidden'){
    await commit()
    return
  }
  const root=document.documentElement
  const x=Math.max(0,Math.min(innerWidth,point.x))
  const y=Math.max(0,Math.min(innerHeight,point.y))
  const radius=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y))+3
  const direction=reverse?'contract':'expand'
  root.dataset.themeReveal=direction
  const transition=document.startViewTransition(async()=>{
    await commit()
    if(!await waitForPaint(matches))transition.skipTransition()
  })
  active=transition
  const stop=()=>{if(reduce.matches)transition.skipTransition()}
  reduce.addEventListener('change',stop)
  const clean=()=>{
    reduce.removeEventListener('change',stop)
    if(active!==transition)return
    active=undefined
    delete root.dataset.themeReveal
  }
  void transition.finished.then(clean,clean)
  void transition.ready.then(()=>{
    const inner=`circle(0px at ${x}px ${y}px)`
    const outer=`circle(${radius}px at ${x}px ${y}px)`
    root.animate({clipPath:reverse?[outer,inner]:[inner,outer]},{
      duration:shell?.dataset.intensity==='Expressive'?540:shell?.dataset.intensity==='Balanced'?460:360,
      easing:'cubic-bezier(.22,.72,.25,1)',fill:'both',
      pseudoElement:`::view-transition-${reverse?'old':'new'}(root)`
    })
  }).catch(()=>{transition.skipTransition()})
  await transition.updateCallbackDone
}
