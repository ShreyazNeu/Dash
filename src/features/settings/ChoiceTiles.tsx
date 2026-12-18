import type {MouseEvent,ReactNode} from 'react'
import {Check} from 'lucide-react'
import './appearanceControls.css'

type Choice={value:string;label?:string;visual:ReactNode}
export function ChoiceTiles({label,value,options,choose,kind,columns=3,heading=true}:{
  label:string;value:string;options:readonly Choice[];choose:(value:string,origin:HTMLButtonElement,event:MouseEvent<HTMLButtonElement>)=>void
  kind:string;columns?:2|3|4;heading?:boolean
}){
  return <div role="group" aria-label={label} className="visual-options" data-kind={kind} data-columns={columns}>
    {heading&&<strong>{label}</strong>}
    <div className="visual-option-grid">
      {options.map(option=><button type="button" key={option.value} data-option={option.value}
        aria-pressed={value===option.value} onClick={event=>choose(option.value,event.currentTarget,event)}>
        <span className="visual-option-art" aria-hidden="true">{option.visual}</span>
        <span className="visual-option-label">{option.label??option.value}</span>
        {value===option.value&&<Check className="visual-option-check" size={12} aria-hidden="true"/>}
      </button>)}
    </div>
  </div>
}
