import {useRef,useState} from 'react'
import {useLiveQuery} from 'dexie-react-hooks'
import {CalendarDays,ChartNoAxesColumn,Clock3,Flag,SlidersHorizontal,X} from 'lucide-react'
import {Card} from '../../components/ui/card'
import {db,writeCore} from '../../lib/db'
import {day} from '../../lib/date'
import {useToday} from '../../lib/useToday'
import {useWeek,weekdays} from '../settings/week'
import {useChoice} from '../settings/queries'
import {usePreferences} from '../settings/preferences'
import {useAreas} from '../tasks/areas'
import {TaskEditor} from '../tasks/TaskEditor'
import type {Task} from '../tasks/model'
import {summarize,capacityFor,validCapacity} from './workload'
import './capacity.css'

type Week=(number|null)[]
const unset:Week=Array(7).fill(null)
const hours=(n:number)=>n>=60?Math.floor(n/60)+'h'+(n%60?' '+n%60+'m':''):n+'m'
const local=(d:string)=>new Date(d+'T12:00')
function Chart({data,donut,count}:{data:ReturnType<typeof summarize>;donut:boolean;count:boolean}){
  const total=count?data.open:data.remaining
  const offsets=[0]
  if(donut&&total)for(const r of data.rows)offsets.push(offsets[offsets.length-1]+100*r.value/total)
  return <div className="load-chart">
    {donut&&total>0&&<div className="donut">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle className="load-donut-track" cx="50" cy="50" r="41" strokeWidth="12" fill="none" stroke="var(--track)"/>
        {data.rows.map((r,index)=>{
        const start=offsets[index]

        return <circle key={r.name} className="load-donut-mark" cx="50" cy="50" r="41" fill="none" stroke={r.color} strokeWidth="12" pathLength="100"
          strokeDasharray={100*r.value/total+' 100'} strokeDashoffset={-start}><title>{r.name+' · '+r.value+(count?' tasks':' min')}</title></circle>
      })}</svg><strong>{count?total:hours(total)}</strong>
    </div>}
    <div className="load-list">{data.rows.map(r=><div key={r.name}>
      <span title={r.name}>{r.name}</span>
      <b>{count?r.value:r.value?hours(r.value):'—'}{!count&&r.missing>0&&<small> · {r.missing} unknown</small>}</b>
      <div><i style={{transform:'scaleX('+(total?r.value/total:0)+')',backgroundColor:r.color}}/></div>
    </div>)}
    {!data.open&&<p>No open tasks in this range.</p>}</div>
  </div>
}
function CapacityEditor({saved,week,update,draft}:{saved:Week;week:string[];update:(v:Week|undefined)=>void;draft?:Week}){
  const values=draft??saved
  const [notice,say]=useState('')
  function change(next:Week|undefined){say('');update(next)}
  return <form className="capacity-form" onSubmit={async e=>{
    e.preventDefault()
    try{await writeCore(()=>db.settings.put({key:'capacityWeek',value:values}));update(undefined);say('Capacity saved.')}
    catch{say('Could not save. Check local storage.')}
  }}>
    <h3><Clock3/>Weekly capacity</h3>
    <div className="load-actions"><button type="button" onClick={()=>change([0,480,480,480,480,480,0])}>Weekdays 8h</button>
      <button type="button" onClick={()=>change(unset)}>Clear</button>
      {draft&&<button type="button" onClick={()=>change(undefined)}>Undo</button>}</div>
    {week.map(d=>{
      const i=local(d).getDay()
      return <label key={d}><span>{weekdays[i].slice(0,3)}</span>
        <input type="range" aria-label={weekdays[i]+' slider'} min="0" max="1440" step="15" value={values[i]??0}
          onChange={e=>change(values.with(i,Number(e.target.value)))}/>
        <input type="number" min="0" max="1440" aria-label={weekdays[i]+' capacity in minutes'} value={values[i]??''} placeholder="—"
          onChange={e=>change(values.with(i,e.target.value===''?null:Math.min(1440,Math.max(0,Math.round(Number(e.target.value))))))}/>
        <span>min</span></label>
    })}
    <small>All areas share this schedule. Blank is unset. Zero is a day off.</small>
    <div className="bar"><button className="add" disabled={!draft}>Save capacity</button><small role="status">{draft?'Preview':notice}</small></div>
  </form>
}
function WeekPlot({tasks,week,values}:{tasks:Task[];week:string[];values:Week}){
  const days=week.map(d=>({d,limit:capacityFor([d],values),...summarize(tasks,[d],'Day','Minutes')}))
  const overloaded=days.filter(r=>r.limit!==null&&r.remaining+r.completed>r.limit)
  const peak=Math.max(1,...days.map(d=>Math.max(d.limit??0,d.completed+d.remaining)))
  return <><div className="week-load">{days.map(r=>{
    const total=r.remaining+r.completed
    const unknown=r.missing+r.doneMissing
    const limit=r.limit
    const label=r.d+' · '+hours(r.remaining)+' open · '+hours(r.completed)+' done · '+unknown+' unknown · '+(limit===null?'capacity unset':hours(limit)+' capacity')
    return <div key={r.d} title={label} aria-label={label} tabIndex={0} role="img" data-over={limit!==null&&total>limit}>
      <b>{total?hours(total):unknown?'—':'0'}{unknown?' *':''}</b>
      <div><i style={{transform:'scaleY('+total/peak+')'}}/><i style={{transform:'scaleY('+r.completed/peak+')'}}/>
        {limit!==null&&<em style={{bottom:100*limit/peak+'%'}}/>}</div>
      <span>{local(r.d).toLocaleDateString('en',{weekday:'short'})}</span>
    </div>
  })}</div>
    {overloaded.length>0&&<div className="load-warning">Over capacity · {overloaded.map(r=>local(r.d).toLocaleDateString('en',{weekday:'short'})+' +'+hours(r.remaining+r.completed-(r.limit??0))).join(' · ')}</div>}
  </>
}
function Estimates({tasks}:{tasks:Task[]}){
  const [only,toggle]=useState(false)
  const [error,fail]=useState('')
  const list=tasks.filter(t=>!only||!t.minutes)
  return <section><div className="bar"><h3><Clock3/>Task estimates</h3><label><input type="checkbox" checked={only} onChange={()=>toggle(!only)}/> Missing only</label></div>
    <div className="estimate-list">{list.map(t=><form key={t.id+'-'+t.updatedAt} onSubmit={async e=>{
      e.preventDefault()
      const minutes=Number(new FormData(e.currentTarget).get('minutes'))||undefined
      try{
        await writeCore(()=>db.transaction('rw',db.tasks,async()=>{
          const current=await db.tasks.get(t.id)
          if(!current||current.minutes!==t.minutes)throw Error()
          await db.tasks.update(t.id,{minutes,updatedAt:new Date().toISOString()})
        }))
        fail('')
      }catch{fail('Could not save. Check the current estimate and try again.')}
    }}>
      <span title={t.title}>{t.title}<small>{t.completedAt?'Done':'Open'} · {t.dueAt?new Date(t.dueAt).toLocaleDateString():'Unscheduled'}</small></span>
      <input type="number" min="1" max="9007199254740991" placeholder="—" aria-label={'Minutes for '+t.title} defaultValue={t.minutes} name="minutes"/> min
      <button aria-label={'Save estimate for '+t.title}>Save</button>
    </form>)}
    {!list.length&&<p>{only?'No missing estimates.':'No tasks in this range.'}</p>}</div>
    {error&&<p role="alert">{error}</p>}
    <small>Clear minutes and save to remove an estimate.</small>
  </section>
}

export function Breakdown({title,tasks,priority=false}:{title:string;tasks:Task[];priority?:boolean}){
  const today=useToday()
  const week=useWeek(today)
  const {active}=useAreas()
  const [range,setRange]=useChoice('loadRange',['This week','Today','All dates'])
  const [group,setGroup]=useChoice('loadGroup',['Category','Priority','Day'])
  const [unit,setUnit]=useChoice('workloadUnits',['Minutes','Tasks'])
  const [style,setStyle]=useChoice('loadChart',['Theme','Bars','Donut'])
  const [motion,setMotion]=useChoice('loadMotion',['On','Off'])
  const prefs=usePreferences()
  const dialog=useRef<HTMLDialogElement>(null)
  const [shown,show]=useState(false)
  const [draft,update]=useState<Week>()
  const saved=useLiveQuery(async()=> (await db.settings.get('capacityWeek'))?.value)
  const base=validCapacity(saved)?saved:unset
  const values=draft??base
  const dates=range==='Today'?[day(today)]:range==='This week'?week:null
  const count=priority||unit==='Tasks'
  const donut=(priority||style==='Theme'?prefs.breakdown:style)==='Donut'
  const by=priority||group==='Priority'?'Priority':group==='Day'?'Day':'Category'
  const summary=summarize(tasks,null,by,count?'Tasks':'Minutes')
  const Icon=priority?Flag:ChartNoAxesColumn
  const data=shown?summarize(tasks,dates,by,count?'Tasks':'Minutes'):summary
  const limit=dates?capacityFor(dates,values):null
  const scheduled=data.remaining+data.completed
  const missing=data.missing+data.doneMissing
  const warn=limit!==null&&scheduled>limit
  const controls=[['Workload range',range,setRange,['Today','This week','All dates']],
    ['Group by',group,setGroup,['Category','Priority','Day']],['Workload unit',unit,setUnit,['Minutes','Tasks']],
    ['Chart style',style,setStyle,['Theme','Bars','Donut']],['Chart motion',motion,setMotion,['On','Off']]] as const
  return <Card className="breakdown" data-animate={motion==='On'}>
    <div className="bar"><h2><Icon size={17}/>{title}</h2>
      {priority?<small>{summary.open} open</small>:<button className="plan-open" aria-label="Plan workload" onClick={()=>{show(true);dialog.current?.showModal()}}><SlidersHorizontal size={15}/>Plan</button>}</div>
    {!priority&&<small>{summary.open} open · {summary.remaining?hours(summary.remaining)+' estimated':'No estimates'} · {summary.missing} missing</small>}
    <div className="scroll"><Chart data={summary} donut={donut} count={count}/></div>
    {!priority&&<dialog ref={dialog} className="planner" aria-label="Workload & capacity" onClose={e=>{
      if(e.target===e.currentTarget){show(false);update(undefined)}
    }}>
      {shown&&<>
        <div className="bar"><h2>Workload &amp; capacity</h2>
          <button aria-label="Close planner" onClick={()=>dialog.current?.close()}><X size={19}/></button></div>
        <div className="load-tools">{controls.map(([label,value,set,options])=><label key={label}>{label}
          <select aria-label={label} value={value} onChange={e=>set(e.target.value)}>{options.map(o=><option key={o}>{o}</option>)}</select>
        </label>)}</div>
        <div className="plan-grid">
          <section>
            <div className="bar"><h3><CalendarDays/>Scheduled estimates</h3><small>{active.name} · {range}</small></div>
            <div className="load-stats">
              <span><b>{data.open&&data.open===data.missing?'—':hours(data.remaining)}</b>{data.open} open</span>
              <span><b>{data.done&&data.done===data.doneMissing?'—':hours(data.completed)}</b>{data.done} completed</span>
              <span><b>{limit===null?'—':hours(limit)}</b>Capacity</span>
              <span><b>{missing}</b>Unestimated</span>
            </div>
            <p className={warn?'danger':''} aria-live="polite">{!dates?'Choose Today or This week to compare capacity.':limit===null?'Set available minutes for each selected day.':
              hours(Math.abs(limit-scheduled))+(warn?' over capacity':' unallocated')+(missing?' · excludes missing estimates':'')}</p>
            <WeekPlot tasks={tasks} week={week} values={values}/>
            <small>This week by due date · {week[0]} – {week[6]}</small>
            <div className="load-key"><span>Open</span><span>Done</span><span>Capacity</span><span>* Missing estimate</span></div>
          </section>
          <CapacityEditor week={week} saved={base} update={update} draft={draft}/>
          <section><div className="bar"><h3><ChartNoAxesColumn/>Open by {group.toLowerCase()}</h3><small>{unit}</small></div>
            <Chart data={data} count={count} donut={donut}/>
            {!data.items.length&&<TaskEditor trigger="Add task"/>}
          </section>
          <Estimates tasks={data.items}/>
        </div>
      </>}
    </dialog>}
  </Card>
}
