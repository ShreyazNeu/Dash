import {Tasks} from '../tasks/Tasks'
import {day} from '../../lib/date'
import {useRecords} from '../history/records'
import {Progress} from './Progress'
import {Focus} from './Focus'
import {Breakdown,Deadlines,Goal,Heat} from './Metrics'
import {defaults,storeLayouts,type Layouts,type Layout,type Tile,type Id} from './layout'
import {DashboardGrid} from './DashboardGrid'
import type {Design} from '../settings/studioModel'
import './handoff.css'

export function Home({today,paper,saved,draft,adjust,design,pick,selected,openCalendar,openTask}:{openTask?:(id:string)=>void;openCalendar?:(day:string)=>void;design?:Design;pick?:(id:Id)=>void;selected?:Id;today:Date;paper:boolean;saved?:Layouts;draft?:Layouts;adjust:(draft:Layouts)=>void}){
  const data=useRecords()
  const layouts=draft??saved
  const current=layouts?.items.find(l=>l.name===layouts.active)??defaults('Work')
  if(!data||!layouts)return <div className={'board'+(current.compact?' dense':'')} role="status">
    <span className="sr-only">Loading workspace…</span>
    {current.tiles.map(t=>t.hidden?null:<div key={t.id} aria-hidden="true" className="tile skeleton-card"
      style={{gridColumn:'span '+t.width,height:t.height}}/>)}
  </div>
  const {tasks}=data
  const change=(next:Layout)=>{
    const updated={...layouts,items:layouts.items.map(l=>l===current?next:l)}
    if(draft)adjust(updated)
    else return storeLayouts(updated)
  }
  const render=({id,title}:Tile)=>{
    const props={tasks,today,title}
    switch(id){
      case 'focus':return <Focus {...props} openTask={openTask}/>
      case 'goal':return <Goal {...props}/>
      case 'progress':return <Progress visual={design?.visual} accent={design?.cards.progress?.accent} data={data} title={title} today={day(today)} paper={paper}/>
      case 'tasks':return <Tasks compact title={title} openCalendar={openCalendar}/>
      case 'agenda':return <Deadlines {...props}/>
      case 'heat':return <Heat {...props}/>
      case 'category':return <Breakdown {...props}/>
      case 'priority':return <Breakdown {...props} priority/>
    }
  }
  return <DashboardGrid current={current} change={change} resizing={!!draft} cards={design?.cards} pick={pick} selected={selected}>
    {render}
  </DashboardGrid>
}
