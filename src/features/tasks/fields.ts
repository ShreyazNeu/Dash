import {useLiveQuery} from 'dexie-react-hooks'
import {db,writeCore} from '../../lib/db'
export const kinds=['Text','Number','Date','Checkbox','Dropdown','Multiple choice','Link'] as const
export type Field={id:string;name:string;kind:typeof kinds[number];choices:string[];visible:boolean}
export function validFields(v:unknown):v is Field[]{
  return Array.isArray(v)&&v.every((f:Field)=>typeof f?.name==='string'&&!!f.name.trim()&&
    typeof f.id==='string'&&/^[\da-f-]{36}$/i.test(f.id)&&kinds.includes(f.kind)&&typeof f.visible==='boolean'&&
    Array.isArray(f.choices)&&f.choices.every(c=>typeof c==='string'))&&new Set(v.map(f=>f.id)).size===v.length
}
export const useFields=()=>useLiveQuery(async()=>{
  const value=(await db.settings.get('fields'))?.value
  return validFields(value)?value:[]
})??[]
export const writeFields=(value:Field[])=>writeCore(()=>db.settings.put({key:'fields',value}))
export function customValues(data:FormData,original:Record<string,string[]>={}){
  const values={...original}
  for(const key of data.getAll('fieldIds')){
    const id=String(key)
    values[id]=data.getAll('custom-'+id).map(v=>String(v).trim()).filter(Boolean)
  }
  return values
}
