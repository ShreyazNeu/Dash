import {CircleAlert,Info} from 'lucide-react'
import './fieldFeedback.css'

type Props={id?:string; children?:string; tone?:'error'|'info'; className?:string}
export function FieldFeedback({id,children,tone='error',className}:Props){
  const Icon=tone==='error'?CircleAlert:Info
  return <p className={'field-feedback'+(className?' '+className:'')} id={id}
    role={tone==='error'?'alert':'status'} aria-atomic="true" data-tone={tone} data-visible={!!children}>
    {children&&<><Icon size={16} aria-hidden="true"/><span>{children}</span></>}
  </p>
}
