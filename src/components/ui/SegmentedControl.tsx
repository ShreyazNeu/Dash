import type {CSSProperties} from 'react'
import './segmentedControl.css'

type Option<T extends string|number>=readonly [label:string,value:T]

export function SegmentedControl<T extends string|number>({label,className,options,value,onChange}:{
  label:string;className?:string;options:readonly [Option<T>,...Option<T>[]];value:T;onChange:(value:T)=>void
}){
  const selected=options.findIndex(([,option])=>option===value)
  const rail={
    '--segment-count':options.length,
    '--segment-index':selected,
  } as CSSProperties
  return <div role="group" aria-label={label} className={['segmented-control',className].filter(Boolean).join(' ')} style={rail}>
    {options.map(([name,option])=><button key={option} type="button" aria-pressed={option===value}
      onClick={()=>onChange(option)}>{name}</button>)}
  </div>
}
