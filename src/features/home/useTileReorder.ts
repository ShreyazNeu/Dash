import {useEffect,useEffectEvent,useLayoutEffect,useRef,useState,type PointerEvent, type RefObject} from 'react'
import {moveTile,type Id,type Layout} from './layout'

type Preview={base:Layout;layout:Layout;id?:Id}
type Point={x:number;y:number}
type Box={left:number;top:number;right:number;bottom:number}
type Drag={id:Id;pointer:number;base:Layout;layout:Layout;start:Point;at:Point;offset:Point;active:boolean;latch?:Box}
const contains=(b:Box,p:Point)=>p.x>=b.left&&p.x<=b.right&&p.y>=b.top&&p.y<=b.bottom

export function useTileReorder(board:RefObject<HTMLDivElement|null>,current:Layout,disabled:boolean,motion:boolean,change:(layout:Layout)=>void|Promise<unknown>){
  const [preview,show]=useState<Preview>()
  const [error,fail]=useState(false)
  const drag=useRef<Drag>(undefined)
  const before=useRef<Map<Id,DOMRect>>(undefined)
  const effects=useRef(new Map<HTMLElement,Animation>())
  const scroll=useRef(0)
  const live=preview?.base===current?preview:undefined
  const layout=live?.layout??current
  const moving=live?.id

  function tiles(){
    return [...(board.current?.querySelectorAll<HTMLElement>(':scope > [data-id]')??[])]
  }
  function get(id:Id){return tiles().find(el=>el.dataset.id===id)}

  // Use layout coordinates, not an animation's current visual position, for hit-testing.
  function bounds(el:HTMLElement){
    const grid=board.current!.getBoundingClientRect()
    const left=el.offsetLeft+grid.left
    const top=el.offsetTop+grid.top
    return {left,top,right:left+el.offsetWidth,bottom:top+el.offsetHeight}
  }
  function freeze(){
    before.current=motion?new Map(tiles().map(el=>[el.dataset.id as Id,el.getBoundingClientRect()])):undefined
    for(const animation of effects.current.values())animation.cancel()
    effects.current.clear()
  }
  function follow(d:Drag){
    const el=get(d.id)
    if(!el)return
    const b=bounds(el)
    const width=b.right-b.left
    const x=Math.max(0,Math.min(document.documentElement.clientWidth-width,d.at.x-d.offset.x))
    el.style.translate=(x-b.left)+'px '+(d.at.y-d.offset.y-b.top)+'px'
  }
  function rearrange(d:Drag){
    const grid=board.current?.getBoundingClientRect()
    if(!grid)return
    if(d.latch&&contains(d.latch,d.at))return
    const target=tiles().find(el=>el.dataset.id!==d.id&&contains(bounds(el),d.at))
    if(!target)return
    const from=d.layout.tiles.findIndex(tile=>tile.id===d.id)
    const to=d.layout.tiles.findIndex(tile=>tile.id===target.dataset.id)
    if(from<0||to<0||from===to)return
    // A card taking the just-vacated slot can't immediately reverse this swap.
    d.latch=bounds(target)
    freeze()
    d.layout=moveTile(d.layout,from,to)
    show({base:d.base,layout:d.layout,id:d.id})
  }
  function scrollFrame(d:Drag){
    scroll.current=0
    if(drag.current!==d||!d.active)return
    const edge=56
    const speed=d.at.y<edge?-Math.min(15,(edge-d.at.y)/4):
      d.at.y>innerHeight-edge?Math.min(15,(d.at.y-innerHeight+edge)/4):0
    if(!speed)return
    const top=window.scrollY
    window.scrollBy({top:speed,behavior:'instant'})
    if(window.scrollY!==top){
      d.latch=undefined
      follow(d)
      rearrange(d)
      scroll.current=requestAnimationFrame(()=>scrollFrame(d))
    }
  }
  function begin(event:PointerEvent<HTMLElement>,id:Id){
    if(disabled||drag.current||!event.isPrimary||event.button!==0||!board.current)return
    const el=get(id)
    if(!el)return
    event.preventDefault()
    effects.current.get(el)?.cancel()
    const box=el.getBoundingClientRect()
    const at={x:event.clientX,y:event.clientY}
    drag.current={id,pointer:event.pointerId,base:current,layout,start:at,at,offset:{x:at.x-box.left,y:at.y-box.top},active:false}
    board.current.setPointerCapture(event.pointerId)
  }
  function move(event:PointerEvent<HTMLDivElement>){
    const d=drag.current
    if(!d||d.pointer!==event.pointerId)return
    if(disabled||d.base!==current){end(false);return}
    d.at={x:event.clientX,y:event.clientY}
    if(!d.active){
      if(Math.hypot(d.at.x-d.start.x,d.at.y-d.start.y)<6)return
      d.active=true
      fail(false)
      show({base:d.base,layout:d.layout,id:d.id})
    }
    follow(d)
    rearrange(d)
    if(!scroll.current)scroll.current=requestAnimationFrame(()=>scrollFrame(d))
  }
  function end(save:boolean){
    const d=drag.current
    if(!d)return
    drag.current=undefined
    if(scroll.current){cancelAnimationFrame(scroll.current);scroll.current=0}
    if(board.current?.hasPointerCapture(d.pointer))board.current.releasePointerCapture(d.pointer)
    if(!d.active)return
    freeze()
    get(d.id)?.style.removeProperty('translate')
    const changed=d.layout.tiles.some((tile,index)=>tile.id!==d.base.tiles[index].id)
    if(save&&changed&&d.base===current){
      // Hold the final arrangement until its unchanged reference is replaced by the saved layout.
      const pending={base:d.base,layout:d.layout}
      show(pending)
      function saveFailed(){
        show(value=>value===pending?undefined:value)
        fail(true)
      }
      try{
        const saving=change(d.layout)
        // Draft edits apply synchronously in React; don't retain a stale preview
        // that could reappear when Cancel restores the original layout object.
        if(saving)void saving.catch(saveFailed)
        else show(undefined)
      }catch{saveFailed()}
    }else show(undefined)
  }
  function release(event:PointerEvent<HTMLDivElement>){
    if(drag.current?.pointer!==event.pointerId)return
    const box=board.current?.getBoundingClientRect()
    end(!!box&&contains(box,{x:event.clientX,y:event.clientY}))
  }
  function cancel(event:PointerEvent<HTMLDivElement>){
    if(drag.current?.pointer===event.pointerId)end(false)
  }
  const animateLayout=useEffectEvent(()=>{
    const positions=before.current
    before.current=undefined
    const d=drag.current
    if(d?.active)follow(d)
    if(!motion){
      for(const animation of effects.current.values())animation.cancel()
      effects.current.clear()
      return
    }
    if(!positions)return
    for(const el of tiles()){
      if(el.dataset.id===d?.id)continue
      const first=positions.get(el.dataset.id as Id)
      if(!first)continue
      const last=el.getBoundingClientRect()
      const x=first.left-last.left,y=first.top-last.top
      if(Math.abs(x)+Math.abs(y)<1)continue
      const animation=el.animate([{transform:`translate(${x}px,${y}px)`},{transform:'none'}],{
        duration:195,easing:'cubic-bezier(.2,.75,.25,1)',
      })
      effects.current.set(el,animation)
      const clear=()=>{if(effects.current.get(el)===animation)effects.current.delete(el)}
      void animation.finished.then(clear,clear)
    }
  })
  useLayoutEffect(()=>{animateLayout()},[preview,motion])
  const cancelDrag=useEffectEvent(()=>end(false))
  useEffect(()=>{
    if(drag.current&&(disabled||drag.current.base!==current))cancelDrag()
  },[current,disabled])
  useEffect(()=>{
    if(!moving)return
    function key(event:KeyboardEvent){if(event.key==='Escape'){event.preventDefault();cancelDrag()}}
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  },[moving])
  useEffect(()=>()=>{
    cancelAnimationFrame(scroll.current)
    for(const animation of effects.current.values())animation.cancel()
  },[])
  return {layout,moving,error,begin,move,release,cancel}
}
