import {useState,useEffect,useLayoutEffect,useRef} from 'react'
import {Activity,CalendarClock,Target,Pencil} from 'lucide-react'
import {Card} from '../../components/ui/card'
import {FieldFeedback} from '../../components/ui/FieldFeedback'
import {dateOf,day,daysEnding} from '../../lib/date'
import {useChoice} from '../settings/queries'
import {usePreferences,put} from '../settings/preferences'
import {useWeek} from '../settings/week'
import type {Task} from '../tasks/model'
import {TaskEditor} from '../tasks/TaskEditor'
import {categoriesOf} from '../tasks/queries'
import {useSceneMotion} from './webgl'
import {useValueMotion} from './valueMotion'
import './weeklyGoal.css'

type Props={title:string;tasks:Task[];today:Date}
const pointX=(index:number)=>index*50+25
const pointList=(heights:number[])=>heights.map((value,index)=>pointX(index)+','+value).join(' ')
const areaPoints=(values:number[])=>'25,74 '+pointList(values)+' '+pointX(values.length-1)+',74'
function WeeklyTrend({heights,area,motion,today,active}:{heights:number[];area:boolean;motion:boolean;today:number;active:number}){
  const line=useRef<SVGPolylineElement>(null)
  const fill=useRef<SVGPolygonElement>(null)
  const dots=useRef<(HTMLSpanElement|null)[]>([])
  const points=pointList(heights)
  useValueMotion(heights,motion,values=>{
    line.current?.setAttribute('points',pointList(values))
    fill.current?.setAttribute('points',areaPoints(values))
    values.forEach((value,index)=>{const dot=dots.current[index];if(dot)dot.style.top=value/82*100+'%'})
  })
  return <div className="weekly-trend-wrap" aria-hidden="true">
    <svg className="weekly-trend" viewBox="0 0 350 82" preserveAspectRatio="none">
    <line className="weekly-trend-axis" x1="0" x2="350" y1="74" y2="74" vectorEffect="non-scaling-stroke"/>
    {area&&<polygon ref={fill} points={areaPoints(heights)} fill="currentColor" opacity=".14"/>}
    <line className="weekly-trend-guide" x1={pointX(active)} x2={pointX(active)} y1="6" y2="74"
      strokeDasharray="3 4" vectorEffect="non-scaling-stroke"/>
    <polyline ref={line} points={points} fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
    </svg>
    {heights.map((value,index)=><span key={index} ref={node=>{dots.current[index]=node}}
      className={index===today?'weekly-trend-dot weekly-trend-today':'weekly-trend-dot'}
      style={{left:pointX(index)/350*100+'%',top:value/82*100+'%'}}/>)}
  </div>
}
function WeeklyActivityPlot({week,counts,current,mode,motion}:{week:string[];counts:number[];current:string;mode:string;motion:boolean}){
  const [chosen,choose]=useState('')
  const buttons=useRef<(HTMLButtonElement|null)[]>([])
  const todayIndex=week.indexOf(current)
  const selected=week.indexOf(chosen)
  const active=selected<0?Math.max(0,todayIndex):selected
  const peak=Math.max(1,...counts)
  // Unobserved future zeroes are not measurements. If a stored future record
  // exists, keep its actual count visible rather than guessing it is invalid.
  const end=Math.max(0,todayIndex,counts.findLastIndex(value=>value>0))
  const heights=counts.slice(0,end+1).map(count=>74-count/peak*66)
  const describe=(index:number)=>{
    const date=new Date(week[index]+'T12:00')
    const pending=week[index]>current&&counts[index]===0
    const count=counts[index]
    return {
      pending,
      short:date.toLocaleDateString('en',{weekday:'narrow'}),
      full:date.toLocaleDateString('en',{weekday:'long',month:'long',day:'numeric'}),
      caption:date.toLocaleDateString('en',{weekday:'short',month:'short',day:'numeric'}),
      total:pending?'Upcoming':count+' '+(count===1?'task':'tasks')+' completed',
    }
  }
  function move(index:number,key:string){
    if(key==='ArrowLeft')return Math.max(0,index-1)
    if(key==='ArrowRight')return Math.min(week.length-1,index+1)
    if(key==='Home')return 0
    if(key==='End')return week.length-1
    return index
  }
  const detail=describe(active)
  return <figure className="week-plot" data-chart={mode}>
    <div className="weekly-series">
      {mode!=='Bars'&&<WeeklyTrend key={mode+week[0]} heights={heights} area={mode==='Area'} motion={motion} today={todayIndex} active={active}/>}
      <div className="columns" role="group" aria-label="Daily completions this week">
        {counts.map((count,index)=>{
          const date=describe(index)
          const isToday=index===todayIndex
          return <button className="weekly-day-control" type="button" key={week[index]}
            ref={node=>{buttons.current[index]=node}}
            tabIndex={index===active?0:-1} aria-current={isToday?'date':undefined}
            aria-pressed={index===active} data-pending={date.pending||undefined}
            aria-label={(isToday?'Today, ':'')+date.full+': '+date.total}
            onClick={()=>choose(week[index])}
            onKeyDown={event=>{
              if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return
              event.preventDefault()
              const next=move(index,event.key)
              choose(week[next])
              buttons.current[next]?.focus()
            }}>
            <b aria-hidden="true">{count||''}</b>
            <span className="weekly-day-bar" aria-hidden="true"><i style={{transform:'scaleY('+count/peak+')'}}/></span>
            <em aria-hidden="true">{date.short}</em>
          </button>
        })}
      </div>
    </div>
    <figcaption className="weekly-reading">
      <span>{active===todayIndex&&<strong className="weekly-today-chip">Today</strong>}
        <time dateTime={week[active]}>{detail.caption}</time></span>
      <strong>{detail.total}</strong>
    </figcaption>
  </figure>
}
export function Goal({title,tasks,today}:Props){
  const week=useWeek(today)
  const {weeklyGoal:goal,weeklyChart,motionIntensity}=usePreferences()
  const {intensity}=useSceneMotion(motionIntensity)
  const [editing,set]=useState(false)
  const [saving,markSaving]=useState(false)
  const [saveError,report]=useState('')
  const field=useRef<HTMLInputElement>(null)
  const editButton=useRef<HTMLButtonElement>(null)
  const returnFocus=useRef(false)
  useLayoutEffect(()=>{
    if(editing)field.current?.focus()
    else if(returnFocus.current){returnFocus.current=false;editButton.current?.focus({preventScroll:true})}
  },[editing])
  function begin(){report('');set(true)}
  function close(){returnFocus.current=true;set(false)}
  async function save(value:string){
    markSaving(true);report('')
    try{await put('weeklyGoal',value);close()}
    catch{report('Could not save the weekly goal. Try again.');field.current?.focus()}
    finally{markSaving(false)}
  }
  const counts=week.map(d=>tasks.filter(t=>t.completedAt&&dateOf(t.completedAt)===d).length)
  const n=counts.reduce((a,b)=>a+b,0)
  const target=Number(goal)
  return <Card className="goal">
    <div className="bar"><h2><Target size={17}/>{title}</h2>
      <button type="button" ref={editButton} aria-label="Edit weekly goal" aria-expanded={editing} disabled={saving}
        onClick={()=>editing?close():begin()}><Pencil size={14}/></button></div>
    <div className="metric">{n} <span>{goal?'/ '+goal:''} tasks</span></div>
    <div className="track"><i style={{transform:'scaleX('+(target>0?Math.min(1,n/target):0)+')'}}/></div>
    {editing?<><form className="goal-form" onSubmit={e=>{
      e.preventDefault()
      if(!saving)void save(String(new FormData(e.currentTarget).get('goal')))
    }} onKeyDown={e=>{if(e.key==='Escape'&&!saving){e.preventDefault();close()}}}>
      <input ref={field} aria-label="Tasks per week" name="goal" type="number" min="1" max="999" placeholder="Tasks" defaultValue={goal} readOnly={saving}/>
      <button disabled={saving}>Save</button>
    </form><FieldFeedback>{saveError}</FieldFeedback></>:
      goal?<small>{n>=Number(goal)?'Goal reached':(Number(goal)-n)+' remaining this week'}</small>:<button className="link" onClick={begin}>Set a weekly target</button>}
    <WeeklyActivityPlot week={week} counts={counts} current={day(today)} mode={weeklyChart} motion={intensity>0}/>
  </Card>
}
export function Deadlines({title,tasks,today}:Props){
  const [range,select]=useChoice('deadlineRange',['Upcoming','Overdue','Today'])
  const clock=usePreferences().clock
  const [now,setNow]=useState(Date.now)
  useEffect(()=>{
    const refresh=()=>setNow(Date.now())
    const interval=setInterval(refresh,15000)
    window.addEventListener('focus',refresh)
    return ()=>{clearInterval(interval);window.removeEventListener('focus',refresh)}
  },[])
  const scheduled=tasks.flatMap(task=>{
    if(!task.dueAt||task.completedAt)return []
    const due=new Date(task.dueAt)
    const overdue=due.getTime()<now
    const sameDay=day(due)===day(today)
    return [{task,due,overdue,sameDay}]
  }).sort((a,b)=>a.due.getTime()-b.due.getTime())
  const late=scheduled.filter(t=>t.overdue)
  const list=range==='Overdue'?late:scheduled.filter(t=>range==='Today'?t.sameDay:!t.overdue)
  return <Card className="deadlines">
    <div className="bar"><h2><CalendarClock size={17}/>{title}</h2>
      <select aria-label="Deadline view" value={range} onChange={e=>select(e.target.value)}>
        <option>Upcoming</option><option>Overdue</option><option>Today</option></select>
    </div>
    <div className="scroll">
      {range==='Upcoming'&&late.length>0&&<button className="late-link" onClick={()=>select('Overdue')}>{late.length} overdue · View tasks →</button>}
      {list.map(({task:t,due,overdue,sameDay})=><div key={t.id} className="item deadline-row">
        <small className={overdue?'danger':sameDay?'today':''} title={due.toLocaleString()}>
          {overdue?'Overdue · ':''}{sameDay?'Today':due.toLocaleDateString('en',{month:'short',day:'numeric',year:due.getFullYear()!==today.getFullYear()?'numeric':undefined})}
          <br/>{due.toLocaleTimeString('en',{hour:'numeric',minute:'2-digit',hour12:clock==='Hide'?undefined:clock==='12 hour'})}
        </small>
        <i aria-hidden="true" style={{backgroundColor:t.color}}/>
        <TaskEditor task={t} categories={categoriesOf(tasks)} trigger={t.title}/>
      </div>)}
      {!list.length&&<div className="blank">No {range==='Overdue'?'overdue ':range==='Upcoming'?'upcoming ':''}deadlines{range==='Today'?' today':''}.
        <TaskEditor categories={categoriesOf(tasks)} trigger="+ Schedule a task"/></div>}
    </div>
  </Card>
}
export function Heat({title,tasks,today}:Props){
  const [range,select]=useChoice('heatRange',['16','12','8'])
  const counts=new Map<string,number>()
  for(const t of tasks)if(t.completedAt){
    const d=dateOf(t.completedAt);counts.set(d,1+(counts.get(d)??0))
  }
  const days=daysEnding(today,Number(range)*7)
  const currentDay=day(today)
  const sum=days.reduce((n,d)=>n+(counts.get(day(d))??0),0)
  return <Card className="history-map">
    <div className="bar"><h2><Activity size={17}/>{title}</h2>
      <select aria-label="Activity range" value={range} onChange={e=>select(e.target.value)}>
        {['8','12','16'].map(r=><option key={r} value={r}>{r} weeks</option>)}</select></div>
    <div className="heat" role="img" aria-label={sum+' completed tasks in the last '+range+' weeks'}>{days.map((d,index)=>{
      const date=day(d)
      const n=counts.get(date)??0
      return <i key={date} title={date+' · '+n+' completed'} data-level={Math.min(n,4)}
        data-today={date===currentDay||undefined} data-recent={index>=days.length-14||undefined}/>
    })}</div>
    <div className="bar legend"><span>{sum} completed</span><span className="heat-key" aria-hidden="true">
      Less {[0,1,2,3,4].map(level=><i key={level} data-level={level} title={level===4?'4 or more completed in a day':level+' completed in a day'}/>)} More
    </span></div>
  </Card>
}
export {Breakdown} from './Breakdown'
