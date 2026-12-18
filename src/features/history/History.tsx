import {useRef,useState} from 'react'
import {CalendarDays,CheckCircle2,ClipboardCheck,Search,X} from 'lucide-react'
import {Card} from '../../components/ui/card'
import {SegmentedControl} from '../../components/ui/SegmentedControl'
import {day,daysEnding} from '../../lib/date'
import {useToday} from '../../lib/useToday'
import {useAreas} from '../tasks/areas'
import {usePreferences} from '../settings/preferences'
import {useRecords} from './records'
import {Rhythm} from './Rhythm'
import './history.css'

const periods=[['All time',0],['Last 7 days',7],['Last 30 days',30]] as const
const dateLabel=new Intl.DateTimeFormat(undefined,{weekday:'long',month:'short',day:'numeric',year:'numeric'})
const clock12=new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit',hourCycle:'h12'})
const clock24=new Intl.DateTimeFormat(undefined,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
type RecordItem=NonNullable<ReturnType<typeof useRecords>>['records'][number]

export function History(){
  const data=useRecords()
  const {active}=useAreas()
  const {clock}=usePreferences()
  const timeLabel=clock==='12 hour'?clock12:clock24
  const today=useToday()
  const [range,setRange]=useState<number>(0)
  const [query,setQuery]=useState('')
  const searchField=useRef<HTMLInputElement>(null)
  const lower=range?day(daysEnding(today,range)[0]):undefined
  const upper=day(today)
  const needle=query.trim().toLocaleLowerCase()
  const matched=(data?.records??[]).filter(record=>!needle||record.title.toLocaleLowerCase().includes(needle))
  const records=lower?matched.filter(record=>record.date>=lower&&record.date<=upper):matched
  const groups=new Map<string,RecordItem[]>()
  for(const record of records){
    const list=groups.get(record.date)
    if(list)list.push(record)
    else groups.set(record.date,[record])
  }
  const count=records.length
  return <Card className="history-report" role="region" aria-label="Completion history">
    <div className="history-intro">
      <h2><ClipboardCheck size={20} aria-hidden="true"/>Completion history</h2>
      <p>See when tasks were completed in <strong>{active.name}</strong>.</p>
    </div>
    <div className="history-controls">
      <SegmentedControl label="History date range" className="history-periods" options={periods} value={range} onChange={setRange}/>
      <div className="history-search">
        <Search size={15} aria-hidden="true"/>
        <input type="search" ref={searchField} aria-label="Search completed tasks" value={query} placeholder="Search completed tasks"
          onChange={event=>setQuery(event.target.value)}/>
        {query&&<button type="button" aria-label="Clear history search" onClick={()=>{
          setQuery('')
          searchField.current?.focus()
        }}><X size={15} aria-hidden="true"/></button>}
      </div>
    </div>
    {!data?<p role="status" className="history-state">Loading completions…</p>:<>
      <div className="history-overview">
        <dl className="history-stats" aria-label="Completion totals">
          <div><dt><CheckCircle2 size={15} aria-hidden="true"/>Completed tasks</dt><dd>{count}</dd></div>
          <div><dt><CalendarDays size={15} aria-hidden="true"/>Active days</dt><dd>{groups.size}</dd></div>
        </dl>
        <Rhythm today={today} records={matched}/>
      </div>
      <section className="history-timeline" aria-label="Completion timeline">
        <div className="history-timeline-title"><h3>Timeline</h3><small role="status">{count} completed {count===1?'task':'tasks'}</small></div>
        {count===0?<p className="history-state">{data.records.length?'No completions match these filters.':'No completions yet'}</p>:
          Array.from(groups,([date,items])=><section className="history-day" key={date}>
            <h4><time dateTime={date}>{dateLabel.format(new Date(date+'T12:00:00'))}</time><small>{items.length}</small></h4>
            <ul>{items.map(item=><li key={item.id}>
              <CheckCircle2 size={15} aria-hidden="true"/>
              <span>{item.title}</span>
              <time dateTime={item.at}>{timeLabel.format(new Date(item.at))}</time>
            </li>)}</ul>
          </section>)}
      </section>
    </>}
  </Card>
}
