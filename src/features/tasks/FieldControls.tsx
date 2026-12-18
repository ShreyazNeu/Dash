import {useRef,useState} from 'react'
import {Pencil,Plus,Settings2,X} from 'lucide-react'
import {kinds,useFields,writeFields,type Field} from './fields'
import type {Task} from './model'

function Builder({fields,field}:{fields:Field[];field?:Field}){
  const dialog=useRef<HTMLDialogElement>(null)
  const [kind,change]=useState<Field['kind']>(field?.kind??'Text')
  const [error,fail]=useState('')
  const list=kind==='Dropdown'||kind==='Multiple choice'
  async function save(){
    const el=dialog.current!
    const name=el.querySelector<HTMLInputElement>('[data-name]')!.value.trim()
    const choices=list?[...new Set(el.querySelector('textarea')!.value.split('\n').map(s=>s.trim()).filter(Boolean))]:[]
    if(!name||fields.some(f=>f!==field&&f.name.toLowerCase()===name.toLowerCase()))return fail('Choose a unique field name.')
    if(list&&!choices.length)return fail('Add at least one choice.')
    const next={id:field?.id??crypto.randomUUID(),name,kind,choices,visible:field?.visible??true}
    await writeFields(field?fields.map(f=>f.id===field.id?next:f):[...fields,next])
    el.close()
  }
  return <>
    <button type="button" className="mini-action" aria-label={field?'Configure '+field.name:'New field'} onClick={()=>{
      fail('');change(field?.kind??'Text')
      const el=dialog.current!
      el.querySelector<HTMLInputElement>('[data-name]')!.value=field?.name??''
      const area=el.querySelector('textarea')
      if(area)area.value=field?.choices.join('\n')??''
      el.showModal()
    }}>{field?<Pencil size={14}/>:<><Plus size={14}/>New field</>}</button>
    <dialog className="builder" aria-label="Field settings" ref={dialog} onKeyDown={e=>{
      if(e.key==='Enter'&&e.target instanceof HTMLInputElement){e.preventDefault();void save()}
    }}>
      <div className="bar"><h2>{field?'Edit field':'New task field'}</h2><button type="button" aria-label="Close field settings" onClick={()=>dialog.current?.close()}><X size={17}/></button></div>
      <label>Field name<input data-name="" placeholder="e.g. Client" maxLength={60}/></label>
      <label>Field type<select aria-label="Field type" value={kind} disabled={!!field} onChange={e=>change(e.target.value as Field['kind'])}>
        {kinds.map(k=><option key={k}>{k}</option>)}
      </select></label>
      {list&&<label>Options, one per line<textarea rows={4} defaultValue={field?.choices.join('\n')}/></label>}
      <small>Available on all tasks. Manage fields in Settings. Changes here save separately.</small>
      {error&&<p role="alert">{error}</p>}
      <button type="button" className="add" onClick={save}>Save field</button>
    </dialog>
  </>
}
export function CustomInputs({task}:{task?:Task}){
  const fields=useFields()
  return <section>
    <div className="bar"><b>Custom fields</b><Builder fields={fields}/></div>
    <div className="pair">
      {fields.filter(f=>f.visible).map(f=>{
        const name='custom-'+f.id
        const values=task?.custom?.[f.id]??[]
        const options=[...new Set([...f.choices,...values])]
        return <div key={f.id}>
          <input type="hidden" name="fieldIds" value={f.id}/>
          {f.kind==='Multiple choice'?<fieldset><legend>{f.name}</legend>{options.map(v=>
            <label className="inline-check" key={v}><input type="checkbox" name={name} value={v} defaultChecked={values.includes(v)}/>{v}</label>)}</fieldset>:
          f.kind==='Checkbox'?<label className="inline-check"><input name={name} type="checkbox" defaultChecked={!!values.length} value="Yes"/>{f.name}</label>:
          <label>{f.name}{f.kind==='Dropdown'?<select name={name} defaultValue={values[0]??''}>
            <option value="">Unset</option>{options.map(v=><option key={v}>{v}</option>)}
          </select>:<input name={name} type={f.kind==='Link'?'url':f.kind.toLowerCase()} step="any" defaultValue={values[0]}/>}</label>}
        </div>
      })}
    </div>
  </section>
}
export function FieldSettings(){
  const fields=useFields()
  return <>
    <div className="bar"><h2><Settings2 size={16}/>Task fields</h2><Builder fields={fields}/></div>
    <small>Hidden fields keep their values. Field types stay fixed to protect existing entries.</small>
    {fields.map((f,i)=><div key={f.id} className="item"><span className="grow">{f.name} · {f.kind}</span>
      <button disabled={!i} onClick={()=>{
        const next=fields.slice();next.splice(i-1,0,...next.splice(i,1));void writeFields(next)
      }}>Move up</button>
      <button onClick={()=>writeFields(fields.map(x=>x===f?{...x,visible:!x.visible}:x))}>{f.visible?'Hide':'Show'}</button>
      <Builder fields={fields} field={f}/>
    </div>)}
  </>
}
