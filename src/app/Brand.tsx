import {useId,type CSSProperties} from 'react'
import {RotateCcw} from 'lucide-react'
import {usePreferences} from '../features/settings/preferences'
import {choices,defaultLogo,labels,threeDefaults,type BrandOptions} from '../features/settings/logo'
import {LogoScene} from './LogoScene'
import {LogoStill} from '../features/home/LogoStill'
import {objects} from '../features/home/visual'
import './brand.css'

const logoSizes={Compact:36,Standard:56,Large:84,Centerpiece:120}

function ClassicMark(){
  return <svg className="brand-mark" aria-hidden="true" viewBox="0 0 100 100" width="32" height="32">
    <rect width="100" height="100" rx="28" fill="var(--preset-logo-back,#101619)"/>
    <g className="saturn" fill="none" stroke="var(--preset-orbit,currentColor)" strokeWidth="6">
      <circle cx="50" cy="50" r="27"/>
      <ellipse cx="50" cy="50" rx="45" ry="12"/>
      <circle cx="50" cy="50" r="3"/>
    </g>
  </svg>
}

export function Brand({options=defaultLogo,workspace,preview=false}:{options?:BrandOptions;workspace:string;preview?:boolean}){
  const path=useId()
  const text=options.text.trim()||workspace
  const letters=Array.from(text)
  const ring=letters.length>26?letters.slice(0,25).join('')+'…':text
  const three=options.object!=='Classic SVG'
  const orbit=options.display==='Orbit'
  const style={
    '--logo-mark-size':`${logoSizes[options.size]}px`,
    '--logo-preview-size':`${64+logoSizes[options.size]*.72}px`,
    '--logo-text-size':options.textSize?`${options.textSize}px`:undefined,
    '--logo-orbit-duration':options.textSpeed?`${800/options.textSpeed}s`:undefined,
    '--logo-orbit-direction':options.reverseText?'reverse':'normal',
  } as CSSProperties
  const label=preview&&three?undefined:text
  const caption=orbit?<svg className="brand-orbit" data-rotating={options.textSpeed>0} aria-hidden="true" viewBox="0 0 100 100">
    <defs><path id={path} d="M50 50m-38 0a38 38 0 1 1 76 0a38 38 0 1 1 -76 0"/></defs>
    <text fontSize={Math.min(14,(options.textSize||21)*13/21,220/Math.max(Array.from(ring).length,1))} fill="currentColor" textAnchor="middle">
      <textPath href={'#'+path} startOffset="25%">{ring}</textPath>
    </text>
  </svg>:null
  return <div className="brand" data-display={options.display} data-font={options.font} data-kind={three?'scene':'classic'}
    data-logo-preview={preview} data-motion={options.motion} data-behavior={options.behavior} title={label} role={label?'img':undefined} aria-label={label} style={style}>
    {three?<div className="brand-scene-wrap">
      <div className="brand-mark-frame" data-presentation={options.presentation}>
        <LogoScene options={options} preview={preview}/>
      </div>
      {caption}
    </div>:<><ClassicMark/>{caption}</>}
    {!orbit&&options.display!=='Mark only'&&<b>{text}</b>}
  </div>
}

type SelectKey='display'|'font'|'motion'|'size'|'presentation'|'behavior'|'animation'

export function BrandControls({options=defaultLogo,change}:{options?:BrandOptions;change:(next:BrandOptions)=>void}){
  const {workspace}=usePreferences()
  const pattern=useId()
  const three=options.object!=='Classic SVG'
  const showText=options.display!=='Mark only'
  const themeBody='var(--accent)'
  const themeTrim='var(--ink)'
  function select(key:SelectKey){
    const label=key==='behavior'?'Object motion':labels[key]
    return <label>{label}<select aria-label={label} value={options[key]} onChange={e=>change({...options,[key]:e.target.value})}>
      {choices[key].map(item=><option key={item}>{item}</option>)}
    </select></label>
  }
  function range(key:'textSize'|'textSpeed'|'speed',min:number,max:number,display:string){
    const value=key==='textSize'&&options.textSize===0?21:options[key]
    return <div className="logo-range">
      <label>{labels[key]}<input type="range" aria-label={labels[key]} aria-valuetext={display} min={min} max={max} value={value}
        onChange={e=>change({...options,[key]:e.currentTarget.valueAsNumber})}/></label>
      <div className="logo-range-value">
        <output aria-hidden="true">{display}</output>
        {key==='textSize'&&options.textSize!==0&&<button type="button" onClick={()=>change({...options,textSize:0})} aria-label="Use default text size">Auto</button>}
      </div>
    </div>
  }
  return <div className="logo-controls">
    <div className="logo-preview" role="region" aria-label="Logo preview">
      <button type="button" className="logo-reset" onClick={()=>change(defaultLogo)} title="Reset logo" aria-label="Reset logo"><RotateCcw size={15}/></button>
      <Brand options={options} workspace={workspace} preview/>
    </div>
    <fieldset className="logo-object-picker">
      <legend>{labels.object}</legend>
      {!three&&<small className="logo-legacy-note">Legacy logo in use. Choose a 3D object to replace it.</small>}
      <div className="logo-objects">
        {objects.map(object=><label key={object} className="logo-object-choice">
          <input type="radio" className="sr-only" name={pattern} value={object} checked={object===options.object}
            onChange={()=>change(three?{...options,object}:{...options,...threeDefaults,object})}/>
          <span className="logo-object-icon" aria-hidden="true">
            <LogoStill object={object} body={options.custom?options.body:themeBody} trim={options.custom?options.trim:themeTrim}/>
          </span>
          {object}
        </label>)}
      </div>
    </fieldset>
    <fieldset className="logo-fields">
      <legend>Layout</legend>
      {select('display')}
      {three&&<>{select('size')}{select('presentation')}</>}
      {showText&&<>
        <label className="logo-name">Logo text<input maxLength={26} placeholder={workspace}
          value={options.text} onChange={e=>change({...options,text:e.target.value})}/></label>
        {select('font')}
        {range('textSize',12,32,options.textSize?`${options.textSize} px`:'Auto')}
      </>}
    </fieldset>
    <fieldset className="logo-fields">
      <legend>Motion</legend>
      {three?<>
        {select('behavior')}
        {select('animation')}
        {range('speed',0,100,`${options.speed}%`)}
      </>:select('motion')}
      {options.display==='Orbit'&&(three||options.motion==='Spin')&&<>
        {range('textSpeed',0,100,options.textSpeed?`${options.textSpeed}%`:'Stopped')}
        <label>{labels.reverseText}<input type="checkbox" checked={options.reverseText} onChange={e=>change({...options,reverseText:e.target.checked})}/></label>
      </>}
    </fieldset>
    {three&&<fieldset className="logo-fields">
      <legend>Colors</legend>
      <label>{labels.custom}<input type="checkbox" checked={options.custom} onChange={e=>change({...options,custom:e.target.checked})}/></label>
      {options.custom&&<div className="logo-colors">
        <label>{labels.body}<input type="color" value={options.body} onChange={e=>change({...options,body:e.target.value})}/></label>
        <label>{labels.trim}<input type="color" value={options.trim} onChange={e=>change({...options,trim:e.target.value})}/></label>
      </div>}
    </fieldset>}
  </div>
}
