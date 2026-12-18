import {useId,useLayoutEffect,useRef} from 'react'
import {Clock3,Eye,EyeOff,Moon,Sun} from 'lucide-react'
import {ChoiceTiles} from './ChoiceTiles'
import {put,usePreferences,type Key} from './preferences'
import {setTheme,useTheme} from './queries'
import './appearancePreferences.css'
import {revealTheme,themeIsLight} from '../../app/themeReveal'

const textFields=[['workspace','Workspace name'],['subtitle','Dashboard label']] as const
const preferenceTiles=[
  ['size','Text size',['Small','Standard','Large']],
  ['density','Card spacing',['Comfortable','Tight','Roomy']],
  ['corners','Corners',['Rounded','Soft','Square']],
  ['sidebar','Navigation',['Expanded','Icons','Closed']],
  ['greeting','Greeting',['Show','Hide']],
  ['clock','Clock',['24 hour','12 hour','Hide']],
  ['seconds','Seconds',['Show','Hide']],
  ['dateFormat','Date format',['Long','Short','ISO']],
] as const
const formats:Record<string,string>={Long:'Monday, September 14',Short:'Sep 14',ISO:'2026-09-14'}
const timeLabels:Record<string,string>={'24 hour':'09:41','12 hour':'9:41 AM'}
const dateLabels:Record<string,string>={Long:'Monday, Sep 14',Short:'Sep 14',ISO:'2026-09-14'}
type Preference=typeof preferenceTiles[number][0]

function Graphic({setting,value}:{setting:Preference;value:string}){
  if(setting==='clock'||setting==='dateFormat')return <span className="detail-demo-label">
    {value==='Hide'?<EyeOff size={17}/>:setting==='clock'?<><Clock3 size={13}/>{timeLabels[value]}</>:dateLabels[value]}
  </span>
  if(setting==='greeting'||setting==='seconds')return value==='Show'?<Eye size={17}/>:<EyeOff size={17}/>
  return <span className="detail-demo" data-preview={setting} data-value={value}>
    {setting==='size'?'Aa':setting==='corners'?<b/>:<><i/><i/><i/></>}
  </span>
}

// Keep the native input mounted so a successful save does not reset keyboard focus.
function PreferenceTextInput({id,name,value}:{id:string;name:typeof textFields[number][0];value:string}){
  const input=useRef<HTMLInputElement>(null)
  useLayoutEffect(()=>{
    if(input.current&&input.current.value!==value)input.current.value=value
  },[value])
  return <input ref={input} id={id} name={name} defaultValue={value} maxLength={80}
    required={name==='workspace'} placeholder={name==='subtitle'?'Optional':undefined}/>
}

export function AppearancePreferences({notice}:{notice:(message:string)=>void}){
  const prefs=usePreferences()
  const light=useTheme()
  const prefix=useId()
  const time=prefs.clock==='12 hour'
    ?'9:41'+(prefs.seconds==='Show'?':28':'')+' AM'
    :'09:41'+(prefs.seconds==='Show'?':28':'')
  async function save(label:string,act:()=>Promise<unknown>){
    try{await act();notice(label+' saved.')}
    catch{notice('Could not save '+label.toLowerCase()+'. Try again.')}
  }
  function store(key:Key,label:string,value:string){return save(label,()=>put(key,value))}
  return <section className="appearance-detail" aria-label="Workspace details">
    <div className="appearance-detail-intro">
      <div><h3>Workspace details</h3><small>Changes are saved as you choose. The sample updates here.</small></div>
      <div className="appearance-mini" role="img" aria-label="Live workspace appearance preview"
        data-mini-sidebar={prefs.sidebar} data-mini-density={prefs.density} data-mini-size={prefs.size} data-mini-corners={prefs.corners}>
        <div className="mini-sidebar" aria-hidden="true"><i/><i/><i/></div>
        <div className="mini-content" aria-hidden="true">
          <div className="mini-title"><b>{prefs.greeting==='Show'?'Good morning.':prefs.workspace}</b>
            {prefs.clock!=='Hide'&&<small>{time}</small>}</div>
          <p>{prefs.subtitle||'Workspace'}<small>{formats[prefs.dateFormat]??formats.Long}</small></p>
          <div className="mini-widgets"><i/><i/><i/></div>
        </div>
      </div>
    </div>
    <div className="appearance-text">
      {textFields.map(([key,label])=><form key={key} className="pref" onSubmit={event=>{
        event.preventDefault()
        const value=String(new FormData(event.currentTarget).get(key)).trim()
        if(key==='workspace'&&!value){notice('Enter a workspace name.');return}
        void store(key,label,value)
      }}>
        <label htmlFor={prefix+'-'+key}>{label}</label>
        <PreferenceTextInput id={prefix+'-'+key} name={key} value={prefs[key]}/>
        <button type="submit">Save</button>
      </form>)}
    </div>
    <div className="appearance-detail-options">
      <ChoiceTiles label="Theme" kind="mode" columns={2} value={light?'Light':'Dark'}
        choose={(choice,origin,event)=>{
          const next=choice==='Light'
          if(next!==!!light)void save('Theme',()=>revealTheme(origin,!next,()=>setTheme(next),()=>themeIsLight()===next,event))
        }}
        options={[{value:'Light',visual:<span className="mode-window" data-mode="light"><Sun size={16}/><i/><i/></span>},
          {value:'Dark',visual:<span className="mode-window" data-mode="dark"><Moon size={16}/><i/><i/></span>}]}/>
      {preferenceTiles.map(([key,label,choices])=><ChoiceTiles key={key} label={label} kind={key}
        columns={choices.length===2?2:3} value={prefs[key]} choose={v=>void store(key,label,v)}
        options={choices.map(value=>({value,visual:<Graphic setting={key} value={value}/> }))}/>)}
    </div>
  </section>
}
