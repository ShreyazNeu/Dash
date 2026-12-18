import {db,writeCore} from '../../lib/db'
import {useLiveQuery} from 'dexie-react-hooks'
export const useTheme = () => useLiveQuery(async()=> (await db.settings.get('theme'))?.value === 'light')
export const setTheme = (light:boolean)=>writeCore(()=>db.settings.put({key:'theme',value:light?'light':'dark'}))

export function useChoice(key:string,options:string[]){
  const value=useLiveQuery(async()=>String((await db.settings.get(key))?.value??''),[key])
  return [value&&options.includes(value)?value:options[0],(choice:string)=>writeCore(()=>db.settings.put({key,value:choice}))] as const
}
