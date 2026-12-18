import {snapshot,validate} from './backup'
import {themes,type Design} from '../features/settings/studioModel'
import {wallpapers} from '../features/settings/wallpaperStore'

const maxImage=12*1024*1024
const maxImages=64*1024*1024
const maxArchive=96*1024*1024
const formats=new Set(['image/png','image/jpeg','image/webp'])
export class ArchiveIssue extends Error {}

type Media={mime:string;base64:string;sha256:string}
type ArchivedFinish=Omit<NonNullable<Design['cards'][keyof Design['cards']]>, 'photo'>&{photo?:Media}
type ArchivedDesign=Omit<Design,'wallpaper'|'cards'>&{wallpaper?:Media;cards:Partial<Record<keyof Design['cards'],ArchivedFinish>>}

function isImage(bytes:Uint8Array,mime:string){
  if(mime==='image/png')return [137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n)
  if(mime==='image/jpeg')return bytes[0]===255&&bytes[1]===216&&bytes[2]===255
  return bytes.length>=12&&String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP'
}
function budget(){
  let used=0
  return async (blob:Blob):Promise<Media>=>{
    if(!(blob instanceof Blob)||!formats.has(blob.type)||blob.size<=0||blob.size>maxImage||used+blob.size>maxImages)
      throw new ArchiveIssue('The migration archive contains an unsupported image or exceeds the 64 MiB total image limit. Your saved data was not changed.')
    used+=blob.size
    const data=await blob.arrayBuffer()
    const bytes=new Uint8Array(data)
    if(!isImage(bytes,blob.type))throw new ArchiveIssue('A saved image does not match its file type. No archive was downloaded.')
    const digest=await crypto.subtle.digest('SHA-256',data)
    const sha256=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('')
    let binary=''
    for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000))
    return {mime:blob.type,base64:btoa(binary),sha256}
  }
}
async function readAppearance(){
  const encode=budget()
  const designs:ArchivedDesign[]=[]
  for(const design of await themes.toArray()){
    const {cards,wallpaper,...details}=design
    const archived:ArchivedDesign={...details,cards:{}}
    if(wallpaper)archived.wallpaper=await encode(wallpaper)
    for(const key of Object.keys(cards) as Array<keyof Design['cards']>){
      const finish=cards[key]
      if(!finish)continue
      const {photo,...options}=finish
      archived.cards[key]={...options,...(photo?{photo:await encode(photo)}:{})}
    }
    designs.push(archived)
  }
  const shared=await wallpapers.get('current')
  return {themes:designs,wallpaper:shared?await encode(shared.blob):null}
}

export async function migrationArchive(){
  const original=await snapshot()
  const appearance=await readAppearance()
  // Separate browser databases cannot share a transaction. Compare a second
  // read before export so a changed record or different image isn't missed by counts.
  const again=await readAppearance()
  const {exportedAt:ignored,...later}=await snapshot()
  const {exportedAt,...core}=original
  void ignored
  if(JSON.stringify(core)!==JSON.stringify(later)||JSON.stringify(appearance)!==JSON.stringify(again))
    throw new ArchiveIssue('Your dashboard changed during export. Nothing was changed. Try the export again.')
  const active=core.settings.find(item=>item.key==='studioId')
  const dangling=typeof active?.value==='string'&&!!active.value&&!appearance.themes.some(theme=>theme.id===active.value)
  if(dangling)active.value=''
  validate(JSON.stringify(original))
  const archive={...core,...appearance,version:2,exportedAt,
    ...(dangling?{warnings:['The selected Studio theme was missing in this browser and could not be included.']}:{}),
  }
  const file=new Blob([JSON.stringify(archive)],{type:'application/json'})
  if(file.size>maxArchive)throw new ArchiveIssue('The migration archive exceeds 96 MiB. No download was created.')
  return {file,exportedAt,missingTheme:dangling}
}
