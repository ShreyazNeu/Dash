import {useLayoutEffect,useRef} from 'react'
import {put} from '../features/settings/preferences'

type Mode='Expanded'|'Icons'|'Closed'
type Move={shell:HTMLElement;rail:HTMLElement;from:number;railWidth:number;appearance:Mode;next:Mode}
const reducedQuery='(prefers-reduced-motion: reduce)'
const timing={duration:240,easing:'cubic-bezier(.2,.72,.23,1)',fill:'both'} as const

function track(shell:HTMLElement){return parseFloat(getComputedStyle(shell).gridTemplateColumns)||0}
function columns(width:number){return width+'px minmax(0,1fr)'}

export function useSidebarMotion(mode:string,intensity:string,enabled:boolean){
  const pending=useRef<Move|null>(null)
  const stop=useRef<(()=>void)|null>(null)
  const scroll=useRef<number|null>(null)

  useLayoutEffect(()=>{
    if(!enabled||intensity==='Off')stop.current?.()
    const intent=pending.current
    if(!intent||intent.next!==mode)return
    pending.current=null
    stop.current?.()
    const {shell,rail,from,railWidth,appearance}=intent
    const closing=mode==='Closed'
    if(!closing&&scroll.current!==null)rail.scrollTop=scroll.current
    const media=matchMedia(reducedQuery)
    if(!enabled||intensity==='Off'||media.matches||typeof shell.animate!=='function')return
    const to=closing?0:track(shell)
    if(Math.abs(from-to)<1)return
    const width=closing?railWidth:rail.getBoundingClientRect().width
    if(width<=0)return
    shell.style.setProperty('--sidebar-motion-width',width+'px')
    shell.dataset.sidebarMoving=appearance
    if(scroll.current!==null)rail.scrollTop=scroll.current
    const railEdge=width+(parseFloat(getComputedStyle(rail).marginInlineStart)||0)
    const grid=shell.animate([{gridTemplateColumns:columns(from)},{gridTemplateColumns:columns(to)}],timing)
    const panel=rail.animate([{transform:`translateX(${from-railEdge}px)`},{transform:`translateX(${to-railEdge}px)`}],timing)
    const finish=()=>{
      if(stop.current!==finish)return
      stop.current=null
      grid.cancel()
      panel.cancel()
      delete shell.dataset.sidebarMoving
      shell.style.removeProperty('--sidebar-motion-width')
      window.removeEventListener('resize',finish)
      media.removeEventListener('change',onPreference)
      if(!closing&&scroll.current!==null)rail.scrollTop=scroll.current
    }
    function onPreference(){if(media.matches)finish()}
    stop.current=finish
    window.addEventListener('resize',finish)
    media.addEventListener('change',onPreference)
    void Promise.all([grid.finished,panel.finished]).then(finish,()=>{})
  },[enabled,intensity,mode])
  useLayoutEffect(()=>()=>stop.current?.(),[])

  return function toggle(button:HTMLButtonElement,next:Mode){
    const shell=button.closest<HTMLElement>('.shell')
    const rail=shell?.querySelector<HTMLElement>(':scope > .side-panel')
    if(!shell||!rail){void put('sidebar',next);return}
    if(mode!=='Closed')scroll.current=rail.scrollTop
    const from=mode==='Closed'&&!stop.current?0:track(shell)
    const appearance=next==='Closed'?(mode==='Icons'?'Icons':'Expanded'):next
    const intent={shell,rail,from,railWidth:rail.getBoundingClientRect().width,appearance,next}
    pending.current=intent
    void put('sidebar',next).catch(()=>{if(pending.current===intent)pending.current=null})
  }
}
