import {useEffect,useId,useRef,useState} from 'react'
import {useLiveQuery} from 'dexie-react-hooks'
import {Palette,X,Check,ChartColumn,ChartLine,ChartArea,Circle,CircleDashed,ChartPie,Gauge,Image,Minus,Activity,Zap} from 'lucide-react'
import {db,writeCore} from '../../lib/db'
import {defaults,put,usePreferences} from './preferences'
import {ChoiceTiles} from './ChoiceTiles'
import {revealTheme,themeIsLight} from '../../app/themeReveal'
import {themes} from './studioModel'
import {activePreset} from './themePresets'
import {wallpapers as images} from './wallpaperStore'

const choices={
  background:['Background','Glow','Dunes','Silk','Grid','Plain','Photo'],
  surface:['Card finish','Solid','Frosted','Glass'],
  accent:['Accent','Mint','Sky','Lilac','Amber','Coral','Peach','Ink','Ice'],
  weeklyChart:['Weekly chart','Bars','Line','Area'],
  gauge:['Progress dial','Segments','Ring','Arc'],
  breakdown:['Workload and priority','Bars','Donut']
}
type Control=keyof typeof choices
const chartIcons:Record<string,typeof ChartColumn>={Bars:ChartColumn,Line:ChartLine,Area:ChartArea,Segments:CircleDashed,Ring:Circle,Arc:Gauge,Donut:ChartPie}
const chartControls=['weeklyChart','gauge','breakdown'] as const
const accents:Record<string,string>={Mint:'#5eead4',Sky:'#88cfff',Lilac:'#c0a6ff',Amber:'#ffcd76',Coral:'#ff9d89',
  Peach:'#ffd1ac',Ink:'#f1f1f2',Ice:'#82c6ff'}
const motionOptions=[['Off',Minus],['Subtle',ChartLine],['Balanced',Activity],['Expressive',Zap]] as const

const presets:Record<string,Record<Control,string>&{theme:string}>={
  Classic:{theme:'dark',background:defaults.background,surface:'Solid',accent:'Mint',weeklyChart:'Bars',gauge:'Segments',breakdown:'Bars'},
  Dusk:{theme:'dark',background:'Dunes',surface:'Glass',accent:'Peach',weeklyChart:'Line',gauge:'Arc',breakdown:'Donut'},
  Porcelain:{theme:'light',background:'Silk',surface:'Frosted',accent:'Ink',weeklyChart:'Area',gauge:'Ring',breakdown:'Donut'},
  Graphite:{theme:'dark',background:'Grid',surface:'Frosted',accent:'Ice',weeklyChart:'Bars',gauge:'Ring',breakdown:'Bars'}
}

async function themeHasWallpaper(id:string){
  return Boolean(id&&(await themes.get(id))?.wallpaper)
}
async function activeThemeHasWallpaper(){
  const active=(await db.settings.get('studioId'))?.value
  return themeHasWallpaper(typeof active==='string'?active:'')
}
export function Wallpaper({background,override}:{background:string;override?:Blob}){
  const photo=useLiveQuery(()=>background==='Photo'?images.get('current'):undefined,[background])
  const image=background==='Photo'?(override??photo?.blob):undefined
  const layer=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const element=layer.current
    if(!image||!element)return
    const src=URL.createObjectURL(image)
    element.style.backgroundImage='url('+src+')'
    return ()=>{element.style.backgroundImage='';URL.revokeObjectURL(src)}
  },[image])
  return <div aria-hidden="true" className="wallpaper" ref={layer}/>
}

export function Appearance(){
  const prefs=usePreferences()
  const preset=activePreset(prefs)
  const [error,setError]=useState('')
  const photo=useLiveQuery(()=>images.count())
  const themePhoto=useLiveQuery(()=>themeHasWallpaper(prefs.studioId),[prefs.studioId],false)
  const photoHelpId=useId()
  async function save(action:()=>Promise<unknown>){
    setError('')
    try{await action()}catch{setError('Could not save. Check available browser storage and try again.')}
  }
  async function upload(file:File){
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12*1024*1024){
      setError('Choose a PNG, JPEG or WebP up to 12 MB.')
      return
    }
    try{
      const bitmap=await createImageBitmap(file)
      bitmap.close()
    }catch{setError('This image could not be opened.');return}
    await save(async()=>{
      await images.put({id:'current',blob:file})
      if(!await activeThemeHasWallpaper())await put('background','Photo')
    })
  }
  return <div className="appearance">
    {preset&&<p className="appearance-theme-source">Theme: <strong>{preset.name}</strong><span>Color changes keep its card materials and details.</span></p>}
    <div className="looks" role="group" aria-label={preset?'Base palette':'Quick looks'}>{Object.entries(presets).map(([name,values])=>
      <button key={name} data-swatch={name} aria-pressed={!prefs.studioId&&prefs.look===name}
        onClick={event=>{
          if(preset){void save(()=>put('look',name));return}
          const nextLight=values.theme==='light'
          const currentLight=themeIsLight()
          const origin=event.currentTarget
          const apply=()=>writeCore(()=>db.settings.bulkPut(Object.entries({...values,look:name,studioId:'',presetId:'',cardTexture:'Plain'}).map(([key,value])=>({key,value}))))
          // Re-selecting a preset still restores its defaults after manual adjustments.
          if(!prefs.studioId&&prefs.look===name&&currentLight===nextLight){void save(apply);return}
          void save(()=>revealTheme(origin,!nextLight&&currentLight,apply,
            ()=>origin.closest<HTMLElement>('.shell')?.dataset.look===name&&themeIsLight()===nextLight&&origin.getAttribute('aria-pressed')==='true',event))
        }}>
        <span aria-hidden="true"><i/><i/><i/></span>
        {name}{!prefs.studioId&&prefs.look===name&&<Check size={13}/>}
      </button>)}</div>
    {!preset&&<small>Quick looks change the palette and several appearance settings together.</small>}
    <ChoiceTiles label="Background" kind="background" value={prefs.background} choose={v=>void save(()=>put('background',v))}
      options={choices.background.slice(1).map(value=>({value,visual:<span className="visual-scene" data-scene={value}>
        {value==='Photo'&&<Image size={14}/>}</span>}))}/>
    <ChoiceTiles label="Card finish" kind="finish" value={prefs.surface} choose={v=>void save(()=>put('surface',v))}
      options={choices.surface.slice(1).map(value=>({value,visual:<span className="surface-demo" data-surface={value}/>}))}/>
    <ChoiceTiles label="Accent" kind="accent" columns={4} value={prefs.accent} choose={v=>void save(()=>put('accent',v))}
      options={choices.accent.slice(1).map(value=>({value,visual:<span className="visual-tint" style={{backgroundColor:accents[value]}}/>}))}/>
    {chartControls.map(key=><ChoiceTiles key={key} label={choices[key][0]} kind="chart" value={prefs[key]} choose={v=>void save(()=>put(key,v))}
      options={choices[key].slice(1).map(value=>{const Icon=chartIcons[value];return {value,visual:<Icon size={17}/>}})}/>)}
    <ChoiceTiles label="Motion intensity" kind="motion" columns={4} value={prefs.motionIntensity}
      choose={v=>void save(()=>put('motionIntensity',v))}
      options={motionOptions.map(([value,Icon])=>({value,visual:<Icon size={17}/>}))}/>
    <div className="photo">
      <label>Local wallpaper<input type="file" aria-describedby={photoHelpId} accept="image/png,image/jpeg,image/webp" onChange={e=>{
        const file=e.target.files?.[0]
        if(file)void upload(file)
        e.target.value=''
      }}/></label>
      {!!photo&&<button className="link" onClick={()=>save(async()=>{
        if((await db.settings.get('background'))?.value==='Photo'&&!await activeThemeHasWallpaper()){
          await put('background',defaults.background)
        }
        await images.delete('current')
      })}>{themePhoto?'Remove shared photo':'Remove photo'}</button>}
    </div>
    <small id={photoHelpId}>{themePhoto
      ?'This changes the shared photo. Edit this theme’s own image in Theme Studio. '
      :prefs.background==='Photo'&&photo===0?'Choose an image above. ':''}
      The migration archive includes photos. Standard backups don’t.</small>
    {error&&<p role="alert">{error}</p>}
  </div>
}

export function AppearanceMenu(){
  const trigger=useRef<HTMLButtonElement>(null)
  const panel=useRef<HTMLElement>(null)
  function close(){
    panel.current?.hidePopover()
    trigger.current?.focus({preventScroll:true})
  }
  return <>
    <button ref={trigger} className="control customization-item" type="button" aria-label="Customize appearance" popoverTarget="appearance">
      <Palette size={17}/>Appearance
    </button>
    <section id="appearance" ref={panel} aria-label="Customize appearance" popover="auto" onKeyDown={event=>{
      if(event.key==='Escape'&&!event.defaultPrevented){
        event.preventDefault()
        close()
      }
    }}>
      <div className="bar"><h2>Appearance</h2><button type="button" aria-label="Close appearance" autoFocus onClick={close}><X size={18}/></button></div>
      <Appearance/>
    </section>
  </>
}
