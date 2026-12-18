import type {ComponentProps} from 'react'
import {cardStyle,usePhoto,type Finish} from '../settings/studioModel'

export function StyledTile({finish,style,...props}:ComponentProps<'section'>&{finish?:Finish}){
  const layer=usePhoto(finish?.pattern==='Photo'?finish.photo:undefined)
  return <section {...props} data-custom={finish?'yes':undefined} style={finish?{...style,...cardStyle(finish)}:style}>
    {finish?.pattern==='Photo'&&<div className="tile-photo" ref={layer}/>}
    {props.children}
  </section>
}
