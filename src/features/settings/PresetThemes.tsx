import {useEffect,useId,useRef,useState} from 'react'
import {Check,RotateCcw} from 'lucide-react'
import {FieldFeedback} from '../../components/ui/FieldFeedback'
import {revealTheme,themeIsLight} from '../../app/themeReveal'
import {usePreferences} from './preferences'
import {useTheme} from './queries'
import {PresetPreview} from './PresetPreview'
import {activePreset,applyPreset,matchesPreset,themePresets,undoPreset,type PresetId,type PresetUndo} from './themePresets'
import './presetThemes.css'

export function PresetThemes(){
  const prefs=usePreferences()
  const light=!!useTheme()
  const active=activePreset(prefs)
  const customized=!!active&&!matchesPreset(active,prefs,light)
  const [chosen,choose]=useState<PresetId>()
  const [busy,setBusy]=useState(false)
  const [notice,notify]=useState('')
  const [issue,report]=useState('')
  const [saved,setSaved]=useState<PresetUndo>()
  const undo=useRef<HTMLButtonElement>(null)
  const applyButton=useRef<HTMLButtonElement>(null)
  const cardId=useId()
  const pendingFocus=useRef<'undo'|'choice'|'apply'|undefined>(undefined)
  const choices=useRef<Partial<Record<PresetId,HTMLButtonElement>>>({})
  const selected=themePresets.find(preset=>preset.id===chosen)??active??themePresets[0]
  const isApplied=selected.id===active?.id&&!customized

  useEffect(()=>{
    if(busy)return
    if(pendingFocus.current==='undo')undo.current?.focus({preventScroll:true})
    if(pendingFocus.current==='apply')applyButton.current?.focus({preventScroll:true})
    if(pendingFocus.current==='choice')choices.current[selected.id]?.focus({preventScroll:true})
    pendingFocus.current=undefined
  },[busy,selected.id])

  async function apply(origin:HTMLButtonElement,activation:{detail:number;clientX:number;clientY:number}){
    if(busy||isApplied)return
    setBusy(true)
    notify('')
    report('')
    try{
      const nextLight=selected.values.theme==='light'
      const save=async()=>{setSaved(await applyPreset(selected))}
      if(nextLight!==light)await revealTheme(origin,light,save,()=>themeIsLight()===nextLight,activation)
      else await save()
      pendingFocus.current='undo'
      notify(selected.name+' applied.')
    }catch{pendingFocus.current='apply';report('Could not apply the preset. Try again.')}
    finally{setBusy(false)}
  }

  async function restore(){
    if(busy||!saved)return
    setBusy(true)
    report('')
    try{
      const restored=await undoPreset(saved)
      setSaved(undefined)
      pendingFocus.current='choice'
      if(restored){choose(undefined);notify('Previous appearance restored.')}
      else{notify('');report('Appearance changed since applying the preset. Those changes were kept.')}
    }catch{pendingFocus.current='undo';report('Could not undo the preset. Try again.')}
    finally{setBusy(false)}
  }

  return <section className="preset-theme-panel" aria-labelledby="preset-themes-heading">
    <header className="preset-theme-header">
      <h2 id="preset-themes-heading" tabIndex={-1}>Preset Themes</h2>
      <p>Preview a look before applying it. Your tasks and layouts stay as they are.</p>
    </header>
    <div className="preset-theme-grid" role="group" aria-label="Theme presets">
      {themePresets.map(preset=><button type="button" key={preset.id}
        ref={el=>{if(el)choices.current[preset.id]=el;else delete choices.current[preset.id]}}
        className="preset-theme-choice" aria-pressed={selected.id===preset.id} aria-label={preset.name}
        aria-describedby={cardId+preset.id+"-details"+(active?.id===preset.id?" "+cardId+preset.id+"-active":"")} disabled={busy}
        onClick={()=>{choose(preset.id);if(!saved)notify('');report('')}}>
        <PresetPreview id={preset.id} motion={prefs.motionIntensity==='Off'?'Off':preset.motion}/>
        <span className="preset-theme-copy">
          <span className="preset-theme-title"><strong>{preset.name}</strong>{active?.id===preset.id&&<span id={cardId+preset.id+"-active"} className="preset-theme-active"><Check size={13}/>{customized?'Customized':'Applied'}</span>}</span>
          <span className="preset-theme-details" id={cardId+preset.id+"-details"}>
            <span>{preset.summary}</span>
            <span className="preset-theme-tags">{preset.features.map(label=><span key={label}>{label}</span>)}</span>
          </span>
        </span>
      </button>)}
    </div>
    <div className="preset-theme-footer">
      <div><strong>{selected.name}</strong><span>{isApplied?'Current theme':selected.id===active?.id?'Appearance customized':'Preview selected'}</span></div>
      {saved&&<button type="button" ref={undo} className="control" disabled={busy} onClick={()=>void restore()}><RotateCcw size={15}/>Undo</button>}
      <button type="button" ref={applyButton} className="add" disabled={busy||isApplied} onClick={event=>{
        const {detail,clientX,clientY}=event
        void apply(event.currentTarget,{detail,clientX,clientY})
      }}>{busy?'Saving…':'Apply preset'}</button>
    </div>
    {issue&&<FieldFeedback>{issue}</FieldFeedback>}
    <p className="sr-only" role="status">{notice}</p>
  </section>
}
