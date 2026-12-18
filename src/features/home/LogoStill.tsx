import {useId} from 'react'
import type {Visual} from './visual'

type Props={object:Visual['object'];body:string;trim:string}

// Also used by the object picker so each swatch needs no rendering context.
export function LogoStill({object,body,trim}:Props){
  const id=useId()
  const paint='url(#'+id+')'
  const paths={
    Planet:<g transform="rotate(-23 50 50)">
      <ellipse cx="50" cy="50" rx="45" ry="14" fill="none" stroke={trim} strokeWidth="4"/>
      <circle cx="50" cy="50" r="27" fill={paint}/>
      <path d="M5 50a45 14 0 0 0 90 0" stroke={trim} strokeWidth="4" fill="none"/>
      <circle cx="86" cy="40" r="5" fill={trim}/>
    </g>,
    Crystal:<g fill={paint} stroke={trim} strokeWidth="2">
      <path d="M34 55 50 5 67 55 50 92Z M34 55 50 64 67 55 M50 5V92"/>
      <path d="M34 74 12 54 16 30 30 44Z M66 74 88 54 84 30 70 44Z"/>
    </g>,
    Gyroscope:<>
      {[0,55,110].map(a=><ellipse key={a} cx="50" cy="50" rx="42" ry="18" transform={'rotate('+a+' 50 50)'} fill="none" stroke={a?body:trim} strokeWidth="5"/>)}
      <circle cx="50" cy="50" r="12" fill={paint}/>
    </>,
    Knot:<path d="M50 20C22-12 4 62 43 77S111 39 71 39 2 33 14 67 110 85 50 20Z" stroke={paint} strokeWidth="13" fill="none"/>,
    Helix:<g fill="none" strokeWidth="7" strokeLinecap="round">
      <path stroke={trim} d="M27 10C27 40 73 60 73 90"/>
      <path stroke={body} d="M73 10C73 40 27 60 27 90"/>
      {[20,35,65,80].map(y=><path key={y} d={'M35 '+y+'h30'} stroke={trim} strokeWidth="3"/>)}
    </g>,
    Bloom:<>{Array.from({length:10},(_,i)=><ellipse key={i} cx="50" cy="28" rx="10" ry="22" fill={paint} transform={'rotate('+i*36+' 50 50)'}/>)}</>
  }
  return <svg aria-hidden="true" viewBox="0 0 100 100" width="100%" height="100%" data-still={object}>
    <defs><radialGradient id={id} cx=".32" cy=".24" r=".78">
      <stop stopColor={trim}/><stop offset=".48" stopColor={body}/><stop offset="1" stopColor="#111a32"/>
    </radialGradient></defs>
    {paths[object]}
  </svg>
}
