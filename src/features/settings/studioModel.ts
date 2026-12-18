import {defaultLogo} from './logo'
import type {Visual} from '../home/visual'
import type {MotionConfig} from './motionModel'
import type {SidebarConfig} from '../../app/Sidebar'
import Dexie from 'dexie'
import {useLiveQuery} from 'dexie-react-hooks'
import {useEffect,useRef,type CSSProperties} from 'react'
import type {Id} from '../home/layout'
import {defaults} from './preferences'
import {db,writeCore} from '../../lib/db'

export type Finish={
  fill:string; text:string; accent:string; end:string; pattern:'Plain'|'Gradient'|'Mesh'|'Photo'
  blur:number; transparency:number; radius:number; shadow:number; photo?:Blob
}
const base={blur:22,transparency:34,radius:20,shadow:16,pattern:'Gradient'} as const
export const finishes:Record<string,Finish>={
  Glacier:{...base,fill:'#effaff',end:'#bdd8e7',text:'#142337',accent:'#155677'},
  Citrus:{...base,fill:'#f3f2e9',end:'#deded4',text:'#282920',accent:'#606500',transparency:10,radius:28},
  Iris:{...base,fill:'#fafaff',end:'#dadcf8',text:'#272443',accent:'#6626c5',pattern:'Mesh',transparency:12},
  Carbon:{...base,fill:'#303135',end:'#16171b',text:'#f6f7fb',accent:'#8de7d3',transparency:18,radius:12}
}
const keys=['look','background','surface','accent','weeklyChart','gauge','breakdown','corners'] as const
export function capture(prefs:typeof defaults,light:boolean){
  return {...Object.fromEntries(keys.map(key=>[key,prefs[key]])),theme:light?'light':'dark'} as Record<typeof keys[number]|'theme',string>
}
export const defaultSidebar:SidebarConfig={style:'Classic',pins:[],brand:true,clock:true,compact:false}
export type Design={visual?:Visual;motion?:MotionConfig;rail?:SidebarConfig;wallpaper?:Blob;id:string;name:string;cards:Partial<Record<Id,Finish>>;base:ReturnType<typeof capture>}
const library=new Dexie('vos.studio')
library.version(1).stores({themes:'id,&name'})
library.version(2).stores({themes:'id,&name'}).upgrade(tx=>
  tx.table('themes').toCollection().modify((theme:Design)=>{
    if(theme.rail)theme.rail.logo??=defaultLogo
  }))
// The global intensity preference stays outside individual themes.
library.version(3).stores({themes:'id,&name'}).upgrade(tx=>
  tx.table('themes').toCollection().modify((theme:Design)=>{
    if(theme.rail)theme.rail.logo={...defaultLogo,...theme.rail.logo}
  }))
export const themes=library.table<Design,string>('themes')
export function useDesign(id:string){
  return useLiveQuery(()=>id?themes.get(id):undefined,[id])
}
export async function applyDesign(design:Design){
  await writeCore(()=>db.settings.bulkPut(Object.entries({...design.base,studioId:design.id,presetId:'',cardTexture:'Plain'}).map(([key,value])=>({key,value}))))
}

export function usePhoto(blob?:Blob){
  const layer=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const el=layer.current
    if(!blob||!el)return
    const src=URL.createObjectURL(blob)
    el.style.backgroundImage='url('+src+')'
    return ()=>{el.style.backgroundImage='';URL.revokeObjectURL(src)}
  },[blob])
  return layer
}

export function cardStyle(f:Finish):CSSProperties{
  const paint=(color:string)=>'color-mix(in srgb,'+color+' '+(100-f.transparency)+'%,transparent)'
  const a=paint(f.fill),b=paint(f.end)
  const background=f.pattern==='Photo'?a:
    f.pattern==='Mesh'?'radial-gradient(ellipse at 95% 0%,'+b+',transparent 76%),'+a:
    f.pattern==='Gradient'?'linear-gradient(135deg,'+a+','+b+')':a
  return {'--finish':background,'--f-fill':f.fill,'--f-ink':f.text,'--f-accent':f.accent,
    '--f-radius':f.radius+'px','--f-shadow':f.shadow+'px','--f-blur':f.blur+'px'} as CSSProperties
}
