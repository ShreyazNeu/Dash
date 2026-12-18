import {createContext,useContext} from 'react'
import {useLiveQuery} from 'dexie-react-hooks'
import {db,writeCore} from '../../lib/db'

export const defaults={
  studioId:'',presetId:'',cardTexture:'Plain',look:'Classic',background:'Plain',surface:'Solid',weeklyChart:'Bars',gauge:'Segments',breakdown:'Bars',
  workspace:'vOS',subtitle:'',accent:'Mint',clock:'24 hour',seconds:'Show',sidebar:'Expanded',
  size:'Standard',corners:'Rounded',greeting:'Show',density:'Comfortable',dateFormat:'Long',
  priority:'Normal',category:'',estimate:'',color:'#6ce6bc',autoPin:'No',taskView:'Today',sort:'Newest',
  tagDisplay:'Show',fieldDisplay:'Show',sessions:'25, 15, 30, 45, 50, 60, 90',
  focusStats:'Show',timer:'Show',progressView:'Planet + gauge',motionIntensity:'Subtle',motion:'On',scope:'All tasks',heatRange:'16',
  deadlineRange:'Upcoming',workloadUnits:'Minutes',weekStart:'Sunday',weeklyGoal:'',minutes:'25',
}
export type Key=keyof typeof defaults
export const PreferencesContext=createContext(defaults)
export const usePreferences=()=>useContext(PreferencesContext)
export function usePreferenceData(){
  return useLiveQuery(async()=>{
    const prefs={...defaults}
    for(const {key,value} of await db.settings.toArray()){
      if(Object.hasOwn(prefs,key)&&typeof value==='string')prefs[key as Key]=value
    }
    return prefs
  })??defaults
}
export function put(key:Key,value:string){return writeCore(()=>db.settings.put({key,value}))}
export function reset(keys:Key[]){return writeCore(()=>db.settings.bulkDelete(keys))}
export function durations(text:string){
  const entries=text.split(',').map(x=>x.trim()).filter(x=>/^[1-9]\d{0,2}$/.test(x))
  return entries.length?[...new Set(entries)]:['25']
}
