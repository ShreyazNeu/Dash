import {useState,type CSSProperties} from 'react'
import {Activity,Columns2} from 'lucide-react'
import {day,daysEnding} from '../../lib/date'
import './rhythm.css'

const dateLabel=new Intl.DateTimeFormat(undefined,{weekday:'long',month:'short',day:'numeric',year:'numeric'})
const shortDay=new Intl.DateTimeFormat(undefined,{weekday:'short'})
type Bucket={date:Date;count:number}
const describe=({date,count}:Bucket)=>dateLabel.format(date)+': '+count

export function Rhythm({today,records}:{today:Date;records:readonly {date:string}[]}){
  const [compare,setCompare]=useState(false)
  const counts=new Map<string,number>()
  for(const record of records)counts.set(record.date,(counts.get(record.date)??0)+1)
  const fortnight=daysEnding(today,14).map(date=>({date,count:counts.get(day(date))??0}))
  const current=fortnight.slice(7)
  const previous=fortnight.slice(0,7)
  const scale=Math.max(1,...(compare?fortnight:current).map(row=>row.count))
  const sum=(week:Bucket[])=>week.reduce((total,row)=>total+row.count,0)
  const summary=compare?
    current.map((row,index)=>describe(row)+', previous '+describe(previous[index])).join('; '):
    current.map(describe).join('; ')

  return <section className="history-rhythm" aria-label="Recent activity" data-compare={compare}>
    <div className="history-rhythm-heading">
      <h3><Activity size={16} aria-hidden="true"/>Last 7 days</h3>
      <button type="button" className="history-compare-toggle" aria-pressed={compare} onClick={()=>setCompare(value=>!value)}>
        <Columns2 size={14} aria-hidden="true"/>Compare week
      </button>
    </div>
    {compare&&<dl className="history-rhythm-totals" aria-label="Week-over-week completion totals">
      <div><dt><i aria-hidden="true"/>Last 7 days</dt><dd>{sum(current)}</dd></div>
      <div data-series="previous"><dt><i aria-hidden="true"/>Previous 7 days</dt><dd>{sum(previous)}</dd></div>
    </dl>}
    <div className="history-chart" role="img" aria-label={(compare?'Completions by paired local dates: ':'Completions by local date: ')+summary}>
      {current.map(({date,count},index)=>{
        const prior=previous[index].count
        return <div key={day(date)} className="history-column" aria-hidden="true">
          {compare?<div className="history-compare-pair"><b>{count}</b><b data-series="previous">{prior}</b></div>:<b>{count}</b>}
          <div className="history-compare-pair">
            <div className="history-track"><i style={{transform:'scaleY('+count/scale+')'}}/></div>
            {compare&&<div className="history-track" data-series="previous"><i data-empty={prior===0||undefined}
              style={{'--comparison-fill':100*prior/scale+'%'} as CSSProperties}/></div>}
          </div>
          <small>{shortDay.format(date)}</small>
        </div>
      })}
    </div>
  </section>
}
