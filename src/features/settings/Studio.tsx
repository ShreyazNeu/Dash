import {useState,useRef,useEffect,useId} from 'react'
import {flushSync} from 'react-dom'
import {revealTheme,themeIsLight} from '../../app/themeReveal'
import {useLiveQuery} from 'dexie-react-hooks'
import {Check,Copy,Paintbrush,X,LayoutGrid,Box,Activity,PanelLeft,Sun,Moon,Crosshair,Target,Gauge,SquareCheck,CalendarDays,ChartColumn,Flag} from 'lucide-react'
import {DeleteTheme} from './DeleteTheme'
import {FieldFeedback} from '../../components/ui/FieldFeedback'
import {defaultSidebar,applyDesign,cardStyle,finishes,themes,usePhoto,type Design,type Finish} from './studioModel'
import {GalleryControls} from '../home/Gallery'
import {SidebarControls} from '../../app/Sidebar'
import {MotionControls} from './Living'
import {ChoiceTiles} from './ChoiceTiles'
import {defaultMotion} from './motionModel'
import {put} from './preferences'
import {db} from '../../lib/db'
import type {Tile,Id} from '../home/layout'

type Props={panel:string;setPanel:(p:string)=>void;solo:boolean;toggle:()=>void;value:Design;edit:(v:Design)=>void;selected:Id;pick:(id:Id)=>void;tiles:Tile[];close:()=>void}
const tabs=[['Cards',LayoutGrid],['3D',Box],['Motion',Activity],['Sidebar',PanelLeft]] as const
const tileIcons={focus:Crosshair,goal:Target,progress:Gauge,tasks:SquareCheck,agenda:CalendarDays,heat:LayoutGrid,category:ChartColumn,priority:Flag}
const modes=[['light','Light',Sun],['dark','Dark',Moon]] as const
type NameIssue='missing'|'duplicate'
class DuplicateThemeName extends Error {}
const nameMessages={missing:'Enter a theme name to save this design.',duplicate:'A theme already uses this name. Choose a different name.'}
const ranges=[['blur','Blur',48,'px'],['transparency','Transparency',100,'%'],['radius','Corners',40,'px'],['shadow','Shadow',48,'px']] as const

export function Studio({panel,setPanel,solo,toggle,value,edit,selected,pick,tiles,close}:Props){
  const [actionIssue,reportAction]=useState('')
  const [nameIssue,reportName]=useState<{code:NameIssue}>()
  const nameInput=useRef<HTMLInputElement>(null)
  const focusName=useRef(false)
  const nameId=useId()
  const nameErrorId=useId()
  const [busy,setBusy]=useState(false)
  const [dirty,changed]=useState(false)
  const [discardAction,setDiscardAction]=useState<'close'|{themeId:string}>()
  const discardDialog=useRef<HTMLDialogElement>(null)
  const discardTrigger=useRef<HTMLElement|null>(null)
  const discardSafe=useRef<HTMLButtonElement>(null)
  const discardTitleId=useId()
  const discardBodyId=useId()
  useEffect(()=>{
    const dialog=discardDialog.current
    if(discardAction&&dialog&&!dialog.open){
      dialog.showModal()
      discardSafe.current?.focus()
    }
  },[discardAction])
  const first=useRef<HTMLSelectElement>(null)
  const saved=useLiveQuery(async()=>{
    const list:{id:string;name:string}[]=[]
    await themes.orderBy('name').eachKey((name,cursor)=>{list.push({id:String(cursor.primaryKey),name:String(name)})})
    return list
  })??[]
  useEffect(()=>{first.current?.focus({preventScroll:true})},[])
  useEffect(()=>{
    if(!nameIssue||busy||!focusName.current)return
    focusName.current=false
    nameInput.current?.focus({preventScroll:true})
    nameInput.current?.scrollIntoView({block:'nearest',inline:'nearest'})
  },[nameIssue,busy])
  useEffect(()=>{
    first.current?.closest('fieldset')?.scrollTo({top:0})
  },[panel])
  const original=value.cards[selected]
  const [inherited,seed]=useState(finishes.Carbon)
  useEffect(()=>{
    if(original)return
    const frame=requestAnimationFrame(()=>{
      const card=document.querySelector('[data-id="'+selected+'"] [data-slot=card]')
      if(!card)return
      const style=getComputedStyle(card)
      const read=(key:string)=>style.getPropertyValue('--'+key).trim()
      const ctx=document.createElement('canvas').getContext('2d')!
      const color=(key:string)=>{ctx.fillStyle=read(key);return String(ctx.fillStyle)}
      seed({fill:color('panel'),text:color('ink'),accent:color('accent'),end:color('raised'),pattern:'Plain',
        blur:parseFloat(read('blur'))||0,transparency:100-parseFloat(read('glass')),radius:parseFloat(style.borderRadius),shadow:16})
    })
    return ()=>cancelAnimationFrame(frame)
  },[original,selected,value.base])
  const f=original??inherited
  const previewPhoto=usePhoto(f.pattern==='Photo'?f.photo:undefined)
  const selectedTitle=tiles.find(tile=>tile.id===selected)?.title??'Card'
  function nameProblem(raw:string,id:string):NameIssue|undefined{
    const name=raw.trim().toLowerCase()
    if(!name)return 'missing'
    return saved.some(theme=>theme.id!==id&&theme.name.trim().toLowerCase()===name)?'duplicate':undefined
  }
  function flagName(code:NameIssue){
    focusName.current=true
    reportName({code})
  }
  function update(patch:Partial<Design>){
    const nextName=patch.name
    if(nextName!==undefined)reportName(issue=>issue?.code===nameProblem(nextName,patch.id??value.id)?issue:undefined)
    changed(true);edit({...value,...patch})
  }
  function change(patch:Partial<Finish>){
    update({cards:{...value.cards,[selected]:{...f,...patch}}})
  }
  function loadTheme(id:string){
    void run(async()=>{
      const design=id?await themes.get(id):{id:'',name:'',base:value.base,cards:{}}
      if(!design)throw Error()
      edit(design);changed(false);reportName(undefined)
    },'Could not load that theme. Your current draft is still open. Try choosing it again.')
  }
  function dismissDiscard(){
    discardDialog.current?.close()
    setDiscardAction(undefined)
    discardTrigger.current?.focus({preventScroll:true})
  }
  useEffect(()=>{
    if(busy)return
    function dismiss(event:KeyboardEvent){
      if(event.key!=='Escape'||event.repeat||event.defaultPrevented||event.isComposing||document.querySelector('dialog[open]'))return
      // Let Escape close an open native dropdown before it closes the editor.
      if(event.target instanceof Element&&CSS.supports('selector(:open)')&&event.target.closest('select')?.matches(':open'))return
      event.preventDefault()
      if(!dirty)close()
      else{
        discardTrigger.current=document.activeElement instanceof HTMLElement?document.activeElement:null
        setDiscardAction('close')
      }
    }
    document.addEventListener('keydown',dismiss)
    return ()=>document.removeEventListener('keydown',dismiss)
  },[busy,dirty,close])
  async function run(action:()=>Promise<void>,failure:string,handle?:(error:unknown)=>boolean){
    setBusy(true);reportAction('')
    try{await action()}catch(error){if(!handle?.(error))reportAction(failure)}
    finally{setBusy(false)}
  }
  function save(){
    if(busy)return
    reportAction('')
    const problem=nameProblem(value.name,value.id)
    if(problem){flagName(problem);return}
    reportName(undefined)
    const name=value.name.trim()
    void run(async()=>{
      const design={...value,name,id:value.id||crypto.randomUUID()}
      await themes.db.transaction('rw',themes,async()=>{
        const normalized=name.toLowerCase()
        let taken=false
        await themes.orderBy('name').eachKey((key,cursor)=>{
          if(cursor.primaryKey!==design.id&&String(key).trim().toLowerCase()===normalized)taken=true
        })
        if(taken)throw new DuplicateThemeName()
        await themes.put(design)
      })
      edit(design)
      changed(false)
      try{await applyDesign(design)}catch{
        reportAction('Theme saved, but could not be applied. Choose Apply & save to retry.')
        return
      }
      close()
    },'Theme couldn’t be saved. Your edits are still open. Check browser storage and try again.',error=>{
      if(!(error instanceof DuplicateThemeName)&&!(error&&typeof error==='object'&&'name' in error&&error.name==='ConstraintError'))return false
      flagName('duplicate')
      return true
    })
  }
  function selectCard(id:Id){
    pick(id)
    document.querySelector('[data-id="'+id+'"]')?.scrollIntoView({block:'nearest'})
  }
  async function upload(file:File,workspace=false){
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12*1024*1024){
      reportAction('Image not accepted. Choose a PNG, JPEG or WebP up to 12 MB.');return
    }
    try{const image=await createImageBitmap(file);image.close()}
    catch{reportAction('Couldn’t open this image. Choose another PNG, JPEG or WebP.');return}
    if(workspace)update({wallpaper:file})
    else change({pattern:'Photo',photo:file,blur:0,transparency:65})
  }
  return <section className="studio" aria-label="Theme Studio">
    <div className="bar"><Paintbrush size={17}/><strong>Theme Studio</strong>
      <button aria-label="Cancel theme edits" disabled={busy} onClick={event=>{
        if(!dirty)close()
        else{discardTrigger.current=event.currentTarget;setDiscardAction('close')}
      }}><X size={18}/></button></div>
    <fieldset disabled={busy}>
      <div className="studio-row">
        <select ref={first} aria-label="Saved themes" value={value.id} onChange={e=>{
          const id=e.target.value
          if(!dirty)loadTheme(id)
          else{discardTrigger.current=e.currentTarget;setDiscardAction({themeId:id})}
        }}>
          <option value="">New theme</option>
          {saved.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        {value.id&&<>
          <button title="Duplicate theme" aria-label="Duplicate theme" onClick={()=>update({id:'',name:value.name.slice(0,35)+' copy'})}><Copy size={16}/></button>
          <DeleteTheme key={value.id} remove={()=>void run(async()=>{
              await themes.delete(value.id)
              if((await db.settings.get('studioId'))?.value===value.id)await put('studioId','')
              close()
          },'Couldn’t finish removing that theme. Reopen Theme Studio to check whether it was removed.')}/>
        </>}
      </div>
      <div className="studio-name-field">
        <label htmlFor={nameId}>Theme name <small aria-hidden="true">Required to save</small></label>
        <input ref={nameInput} id={nameId} placeholder="Name your theme" maxLength={40} required value={value.name}
          aria-invalid={nameIssue?true:undefined} aria-describedby={nameIssue?nameErrorId:undefined}
          onChange={event=>update({name:event.target.value})}/>
        <FieldFeedback id={nameErrorId}>{nameIssue?nameMessages[nameIssue.code]:undefined}</FieldFeedback>
      </div>
      <div className="studio-sections">{tabs.map(([p,Icon])=>
        <button key={p} aria-pressed={panel===p} onClick={()=>setPanel(p)}><Icon size={15} aria-hidden="true"/>{p}</button>)}</div>
      <div className="studio-panel-content" key={panel}>
      {panel==='3D'?<GalleryControls design={value} onChange={update} hidden={!!tiles.find(t=>t.id==='progress')?.hidden}/>:panel==='Sidebar'?<SidebarControls config={value.rail??defaultSidebar} onChange={rail=>update({rail})}/>:
        panel==='Motion'?<MotionControls config={value.motion??defaultMotion} onChange={motion=>update({motion})} solo={solo} toggle={toggle}/>:<>
      <ChoiceTiles label="Workspace mode" kind="mode" columns={2} value={value.base.theme}
        choose={(theme,origin,event)=>{
          if(theme===value.base.theme)return
          void revealTheme(origin,theme==='dark',()=>flushSync(()=>update({base:{...value.base,theme}})),
            ()=>themeIsLight()===(theme==='light'),event).catch(()=>{})
        }}
        options={modes.map(([mode,label,Icon])=>({value:mode,label,visual:
          <span className="mode-window" data-mode={mode}><Icon size={16}/><i/><i/></span>}))}/>
      <div className="samples scenes" role="group" aria-label="Workspace background">
        {['Glow','Dunes','Silk','Grid','Plain','Photo'].map(background=>
          <button key={background} aria-pressed={value.base.background===background}
            onClick={()=>update({base:{...value.base,background}})}>
            <span aria-hidden="true" data-scene={background}/>{background}
          </button>)}
      </div>
      {value.base.background==='Photo'&&<>
        <input type="file" aria-label="Theme wallpaper" accept="image/png,image/jpeg,image/webp" onChange={e=>{
          const file=e.target.files?.[0]
          if(file)void run(()=>upload(file,true),'Couldn’t add that wallpaper. Choose another image and try again.')
          e.target.value=''
        }}/>
        {value.wallpaper?<button onClick={()=>update({wallpaper:undefined})}>Use shared wallpaper</button>:<small>Choose an image or use the shared wallpaper.</small>}
      </>}
      <div className="studio-rule">Card finish</div>
      <ChoiceTiles label="Card to style" kind="widget" value={selected} choose={id=>selectCard(id as Id)}
        options={tiles.filter(tile=>!tile.hidden).map(tile=>{const Icon=tileIcons[tile.id];return {
          value:tile.id,label:tile.title,visual:<Icon size={18}/>
        }})}/>
      <div className="studio-finish-preview" role="img" aria-label={'Finish preview: '+selectedTitle} style={cardStyle(f)}>
        {f.pattern==='Photo'&&<div className="finish-preview-photo" ref={previewPhoto} aria-hidden="true"/>}
        <small aria-hidden="true">Live finish preview</small>
        <span aria-hidden="true">{selectedTitle}</span>
        <div aria-hidden="true" className="finish-preview-bars"><i/><i/><i/></div>
      </div>
      <div className="samples">{Object.entries(finishes).map(([name,style])=>
        <button key={name} onClick={()=>change({...style,photo:undefined})}>
          <span aria-hidden="true" style={{background:'linear-gradient(135deg,'+style.fill+','+style.end+')',color:style.accent}}>Aa</span>{name}
        </button>)}</div>
      <div role="group" aria-label="Card background" className="samples patterns">
        {(['Plain','Gradient','Mesh','Photo'] as const).map(v=>
          <button key={v} aria-pressed={f.pattern===v} onClick={()=>change({pattern:v})}>
            <span data-pattern={v} aria-hidden="true"/>{v}
          </button>)}
      </div>
      {f.pattern==='Photo'&&<>
        <input type="file" aria-label="Card photo" accept="image/png,image/jpeg,image/webp" onChange={e=>{
          const file=e.target.files?.[0]
          if(file)void run(()=>upload(file),'Couldn’t add that card photo. Choose another image and try again.')
          e.target.value=''
        }}/>
        {f.photo?<button onClick={()=>change({photo:undefined,pattern:'Plain'})}>Remove card photo</button>:<small>Choose a photo. Transparency reveals the image.</small>}
      </>}
      <div className="colors">
        {([['fill','Fill'],['end','Blend'],['text','Text'],['accent','Accent']] as const).map(([key,label])=>
          key==='end'&&['Plain','Photo'].includes(f.pattern)?null:
          <label key={key}><input type="color" aria-label={'Card '+label.toLowerCase()} value={f[key]} onChange={e=>change({[key]:e.target.value})}/>{label}</label>)}
      </div>
      {ranges.map(([key,label,max,unit])=><label className="slider" key={key}>{label}
        <input type="range" aria-label={label} min="0" max={max} value={f[key]} onChange={e=>change({[key]:Number(e.target.value)})}/>
        <span>{f[key]}{unit}</span></label>)}
      <div className="studio-row">
        <button disabled={!original} onClick={()=>{
          const cards={...value.cards};delete cards[selected];update({cards})
        }}>Reset card</button>
        <button onClick={()=>{
          if(confirm('Replace finishes on all cards, including hidden cards?'))update({cards:Object.fromEntries(tiles.map(t=>[t.id,f]))})
        }}>Apply to all</button>
      </div>
      </>}
      </div>
    </fieldset>
    <footer className="studio-footer">
      <FieldFeedback className="studio-action-feedback">{actionIssue}</FieldFeedback>
      <button disabled={busy} onClick={save}><Check size={16}/>{value.id?'Apply & save':'Save theme'}</button>
    </footer>
    {discardAction&&<dialog ref={discardDialog} className="studio-discard" aria-labelledby={discardTitleId} aria-describedby={discardBodyId}
      onCancel={event=>{event.preventDefault();dismissDiscard()}}>
      <h2 id={discardTitleId}>Discard unsaved theme edits?</h2>
      <p id={discardBodyId}>{discardAction==='close'?'Your unsaved changes will be lost. Your saved theme will stay as it is.':'Switching themes will discard your unsaved changes.'}</p>
      <div className="studio-discard-actions">
        <button type="button" ref={discardSafe} onClick={dismissDiscard}>Keep editing</button>
        <button type="button" className="studio-discard-confirm" onClick={()=>{
          dismissDiscard()
          if(discardAction==='close')close()
          else loadTheme(discardAction.themeId)
        }}>Discard changes</button>
      </div>
    </dialog>}
  </section>
}
