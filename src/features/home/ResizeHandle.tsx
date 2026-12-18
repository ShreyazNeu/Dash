import {useRef} from 'react'
import {MoveDiagonal2} from 'lucide-react'
import type {Tile} from './layout'

const columnWidth=(width:number)=>Math.min(12,Math.max(3,Math.round(width)))
const pixelHeight=(height:number)=>Math.min(800,Math.max(160,Math.round(height)))

export function ResizeHandle({tile,resize}:{tile:Tile;resize:(width:number,height?:number)=>void}){
  const start=useRef<{x:number;y:number;width:number;height:number;unit:number}|undefined>(undefined)
  return <>
    <small className="dimensions">{tile.width}/12 · {tile.height?tile.height+' px':'Auto'}</small>
    <button type="button" className="resize" aria-label={'Resize '+tile.title}
      aria-description="Left and Right change width. Up and Down change height. Enter resets height."
      title="Drag to resize. Left and Right change width. Up and Down change height. Enter resets height."
      onPointerDown={e=>{
        const card=e.currentTarget.parentElement!
        const grid=card.parentElement!
        e.preventDefault()
        start.current={x:e.clientX,y:e.clientY,width:tile.width,height:card.offsetHeight,
          unit:(grid.clientWidth+parseFloat(getComputedStyle(grid).columnGap))/12}
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={e=>{
        const s=start.current
        if(s&&e.currentTarget.hasPointerCapture(e.pointerId))resize(columnWidth(s.width+(e.clientX-s.x)/s.unit),pixelHeight(s.height+e.clientY-s.y))
      }}
      onLostPointerCapture={()=>{start.current=undefined}}
      onDoubleClick={()=>resize(tile.width)}
      onKeyDown={e=>{
        if(e.key==='Enter'){e.preventDefault();resize(tile.width);return}
        if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
          e.preventDefault()
          resize(columnWidth(tile.width+(e.key==='ArrowRight'?1:-1)),tile.height)
        }else if(e.key==='ArrowUp'||e.key==='ArrowDown'){
          e.preventDefault()
          resize(tile.width,pixelHeight(e.currentTarget.parentElement!.offsetHeight+(e.key==='ArrowDown'?16:-16)))
        }
      }}><MoveDiagonal2 size={16}/></button>
  </>
}
