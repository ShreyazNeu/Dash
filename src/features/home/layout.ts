import {useLiveQuery} from 'dexie-react-hooks'
import {db,writeCore} from '../../lib/db'

export const definitions=[
  ['focus','Today’s focus',4],['goal','Weekly goal',4],['progress','Progress',4],
  ['tasks','Tasks',8],['agenda','Deadlines',4],
  ['heat','Activity',4],['category','Workload',4],['priority','Priority',4],
] as const
export type Id=typeof definitions[number][0]
export type Tile={id:Id;title:string;width:number;height?:number;hidden:boolean}
export type Layout={name:string;tiles:Tile[];compact:boolean}
export function defaults(name:string):Layout{
  return {name,compact:false,tiles:definitions.map(([id,title,width])=>({id,title,width,hidden:false}))}
}
export type Layouts={active:string;items:Layout[]}
const initial={active:'Work',items:[defaults('Work')]}
export function readLayouts(value:unknown):Layouts{
  const obj=value as Layouts
  if(!Array.isArray(obj?.items)||!obj.items.length||!obj.items.some(l=>l?.name===obj.active))return initial
  if(new Set(obj.items.map(l=>l?.name)).size!==obj.items.length)return initial
  if(!obj.items.every(l=>l&&typeof l.name==='string'&&l.name.trim()&&typeof l.compact==='boolean'&&Array.isArray(l.tiles)&&l.tiles.some(t=>t?.hidden===false)&&l.tiles.length===definitions.length&&
    definitions.every(([id])=>l.tiles.some(t=>t?.id===id&&typeof t.title==='string'&&t.title.trim()&&typeof t.hidden==='boolean'&&Number.isInteger(t.width)&&t.width>=3&&t.width<=12&&(t.height===undefined||(Number.isInteger(t.height)&&t.height>=160&&t.height<=800))))))return initial
  return obj
}
export const useLayouts=()=>useLiveQuery(async()=>readLayouts((await db.settings.get('layouts'))?.value))
export const storeLayouts=(value:Layouts)=>writeCore(()=>db.settings.put({key:'layouts',value}))
export function moveTile(layout:Layout,from:number,to:number){
  const tiles=layout.tiles.slice()
  tiles.splice(to,0,...tiles.splice(from,1))
  return {...layout,tiles}
}
