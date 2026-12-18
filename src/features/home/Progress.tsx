import {useId,useRef,useState,useEffect} from 'react'
import {Orbit as OrbitIcon} from 'lucide-react'
import {Card} from '../../components/ui/card'
import {usePreferences} from '../settings/preferences'
import {useChoice} from '../settings/queries'
import {filterTasks} from '../tasks/queries'
import {Orbit} from './Orbit'
import {useSceneMotion} from './webgl'
import {useValueMotion} from './valueMotion'
import type {Visual} from './visual'
import type {useRecords} from '../history/records'

const ranges=['All tasks','Due today','Today + backlog']
const segments=Array.from({length:52},(_,index)=>index*360/52)
function SegmentMarks({stroke}:{stroke:string}){
  return segments.map(angle=><path key={angle} d="M80 6v14" strokeLinecap="round" strokeWidth="4.6"
    stroke={stroke} transform={'rotate('+angle+' 80 80)'}/>)
}

function ProgressNumber({percent,motion}:{percent:number|undefined;motion:boolean}){
  const number=useRef<HTMLElement>(null)
  useValueMotion([percent??0],motion&&percent!==undefined,([value])=>{
    if(number.current)number.current.textContent=percent===undefined?'-':Math.round(value)+'%'
  })
  return <strong ref={number} aria-hidden="true">{percent===undefined?'-':percent+'%'}</strong>
}

export function Progress({data,today,paper,title,accent,visual,preview,sample}:{visual?:Visual;preview?:boolean;sample?:number;accent?:string;title:string;data:NonNullable<ReturnType<typeof useRecords>>;today:string;paper:boolean}){
  const {progressView,gauge,motionIntensity}=usePreferences()
  const {intensity}=useSceneMotion(motionIntensity)
  const maskId=useId()
  const planet=preview||progressView!=='Gauge only'
  const arc=gauge==='Arc'
  const [scope,setScope]=useChoice('scope',ranges)
  const [expanded,setExpanded]=useState(false)
  const dialog=useRef<HTMLDialogElement>(null)
  useEffect(()=>{if(expanded)dialog.current?.showModal()},[expanded])
  const tasks=filterTasks(data.tasks,scope,today)
  const completed=tasks.filter(t=>t.completedAt).length
  const total=tasks.length
  const fraction=sample!==undefined?sample/100:total?completed/total:0
  const percent=sample??(total?Math.round(fraction*100):undefined)
  const caption=sample!==undefined?'Sample only':total?completed+' of '+total+' done':'No items'
  const length=arc?75:100
  function expand(){
    if(expanded)dialog.current?.close()
    else setExpanded(true)
  }
  const panel=(large:boolean)=>{
    const mask=maskId+(large?'-dialog':'-card')
    return <Card className={planet?'progress':'progress gauge-only'}>
      <div className="readout">
        <h2><OrbitIcon size={17}/>{title}</h2>
        <div className="meter" data-gauge={gauge} aria-label={sample!==undefined?sample+' percent sample':completed+' of '+total+' completed'}>
          <svg viewBox="0 0 160 160" aria-hidden="true" focusable="false">
            {gauge==='Segments'?<>
              <defs><mask id={mask} x="0" y="0" width="160" height="160" maskUnits="userSpaceOnUse" style={{maskType:'alpha'}}>
                <circle className="meter-sweep" cx="80" cy="80" r="67" fill="none" pathLength="100" stroke="white" strokeWidth="24"
                  transform="rotate(-90 80 80)" strokeDasharray="100 100" strokeDashoffset={100*(1-fraction)}/>
              </mask></defs>
              <g><SegmentMarks stroke="var(--track)"/></g>
              <g mask={'url(#'+mask+')'}><SegmentMarks stroke="var(--accent)"/></g>
            </>:<g transform={arc?'rotate(135 80 80)':'rotate(-90 80 80)'}>
              <circle cx="80" cy="80" r="69" fill="none" pathLength="100" stroke="var(--track)" strokeWidth={arc?5:10}
                strokeLinecap="round" strokeDasharray={length+' 100'}/>
              <circle className="meter-sweep" cx="80" cy="80" r="69" fill="none" pathLength="100" stroke="var(--accent)" strokeWidth={arc?5:10}
                strokeLinecap="round" opacity={fraction>0?1:0} strokeDasharray={length+' 100'} strokeDashoffset={length*(1-fraction)}/>
            </g>}
          </svg>
          <div><ProgressNumber percent={percent} motion={intensity>0}/><small>{caption}</small></div>
          <span className="sr-only" aria-live={large||!expanded?'polite':undefined}>
            {percent===undefined?'No tasks in this range.':percent+' percent. '+caption+'.'}
          </span>
        </div>
        <div className="switches">
          {preview?<small>{sample===undefined?scope:'Preview progress'}</small>:<select aria-label="Task range" value={scope} onChange={e=>setScope(e.target.value)}>
            {ranges.map(s=><option key={s}>{s}</option>)}
          </select>}
        </div>
      </div>
      {planet&&<Orbit config={visual} preview={preview} accent={accent} fraction={fraction} paper={paper} expanded={large} hidden={expanded&&!large} expand={expand}/>}
    </Card>
  }
  return <>
    <div className="placeholder">{panel(false)}</div>
    <dialog className="zoom" aria-label="Progress" ref={dialog} onClose={()=>setExpanded(false)}>{expanded&&panel(true)}</dialog>
  </>
}
