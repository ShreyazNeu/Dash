import {db,writeCore} from '../../lib/db'
import {defaults,type Key} from './preferences'
import type {Setting} from './model'

type AppearanceKey=Extract<Key,'look'|'background'|'surface'|'accent'|'weeklyChart'|'gauge'|'breakdown'|'corners'|'density'|'size'|'motionIntensity'|'cardTexture'>
type Values=Record<AppearanceKey,string>&{theme:'dark'|'light'}
export type PresetId='paper'|'slate'|'dusk'
type Preset={id:PresetId;name:string;summary:string;features:readonly string[];motion:'Off'|'Subtle'|'Balanced';values:Values}
export const themePresets:readonly Preset[]=[
  {id:'paper',name:'Paper',summary:'Ivory, ink blue, and fine paper fibers.',features:['Paper fibers','Editorial type','Weekly bars'],motion:'Subtle',
    values:{theme:'light',look:'Porcelain',background:'Plain',surface:'Solid',accent:'Sky',cardTexture:'Fibers',weeklyChart:'Bars',gauge:'Ring',breakdown:'Bars',corners:'Soft',density:'Roomy',size:'Large',motionIntensity:'Subtle'}},
  {id:'slate',name:'Slate',summary:'Midnight indigo, lilac signals, and a fine circuit grid.',features:['Circuit grid','Squared cards','Trend line'],motion:'Subtle',
    values:{theme:'dark',look:'Graphite',background:'Grid',surface:'Solid',accent:'Lilac',cardTexture:'Circuit',weeklyChart:'Line',gauge:'Arc',breakdown:'Bars',corners:'Square',density:'Tight',size:'Standard',motionIntensity:'Subtle'}},
  {id:'dusk',name:'Dusk',summary:'Deep plum, amber light, and a satin finish.',features:['Satin glow','Rounded cards','Area chart'],motion:'Balanced',
    values:{theme:'dark',look:'Dusk',background:'Dunes',surface:'Glass',accent:'Amber',cardTexture:'Satin',weeklyChart:'Area',gauge:'Segments',breakdown:'Donut',corners:'Rounded',density:'Comfortable',size:'Standard',motionIntensity:'Balanced'}},
]

export function activePreset(prefs:typeof defaults){
  return prefs.studioId?undefined:themePresets.find(preset=>preset.id===prefs.presetId)
}

export function matchesPreset(preset:Preset,prefs:typeof defaults,light:boolean){
  if(prefs.studioId)return false
  return Object.entries(preset.values).every(([key,value])=>
    key==='theme'?value===(light?'light':'dark'):
      (key==='motionIntensity'&&prefs.motionIntensity==='Off')||prefs[key as AppearanceKey]===value
  )
}

type Stamp={key:string;value:string;previous:Setting|undefined}
export type PresetUndo=readonly Stamp[]

export async function applyPreset(preset:Preset):Promise<PresetUndo>{
  return writeCore(()=>db.transaction('rw',db.settings,async()=>{
    const options={...preset.values,presetId:preset.id,studioId:''}
    const entries=Object.entries(options)
    const original=await db.settings.bulkGet(entries.map(([key])=>key))
    const snapshot=entries.map(([key,value],index)=>{
      const old=original[index]
      return {key,value:key==='motionIntensity'&&old?.value==='Off'?'Off':value,previous:old}
    })
    await db.settings.bulkPut(snapshot.map(({key,value})=>({key,value})))
    return snapshot
  }))
}
export async function undoPreset(snapshot:PresetUndo){
  return writeCore(()=>db.transaction('rw',db.settings,async()=>{
    const current=await db.settings.bulkGet(snapshot.map(row=>row.key))
    // If another tab/app changed the same appearance settings, don't replace those edits.
    if(!snapshot.every((row,index)=>current[index]?.value===row.value))return false
    await db.settings.bulkPut(snapshot.flatMap(row=>row.previous?[row.previous]:[]))
    await db.settings.bulkDelete(snapshot.filter(row=>!row.previous).map(row=>row.key))
    return true
  }))
}
