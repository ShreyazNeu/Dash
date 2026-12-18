import type {LucideIcon} from 'lucide-react'
import './taskChoices.css'

type Choice={value:string;label:string;icon:LucideIcon;tone?:'accent'|'blue'|'gold'|'rose'}

export function TaskChoice({label,value,options,onChange,area=false}:{
  label:string;value:string;options:Choice[];onChange:(next:string)=>void;area?:boolean
}){
  const selected=options.find(option=>option.value===value)??options[0]
  if(!selected)return null
  const Icon=selected.icon
  return <div className="task-choice" data-area={area}>
    {!area&&<span className="task-choice-caption" aria-hidden="true">{label}</span>}
    <div className="task-choice-field" data-tone={selected.tone??'accent'}>
      <Icon className="task-choice-icon" size={16} aria-hidden="true"/>
      <select aria-label={label} value={selected.value} onChange={e=>onChange(e.target.value)}>
        {options.map(option=><option key={option.value} value={option.value} data-tone={option.tone??'accent'}>{option.label}</option>)}
      </select>
    </div>
  </div>
}
