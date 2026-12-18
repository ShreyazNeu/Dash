import {useState} from 'react'
import {db,writeCore} from '../../lib/db'
import {useAllTasks,categoriesOf} from '../tasks/queries'
import {Card} from '../../components/ui/card'

export function Management(){
  const tasks=useAllTasks()??[]
  const [mode,set]=useState('Categories')
  const tags=mode==='Tags'
  const items=tags?[...new Set(tasks.flatMap(t=>t.tags??[]))].sort():categoriesOf(tasks)
  async function rename(old:string,name:string){
    const next=name.trim()
    if(next===old)return
    if(!confirm(next?'Rename “'+old+'” to “'+next+'” across all tasks?':'Remove “'+old+'” from all tasks?'))return
    await writeCore(()=>db.transaction('rw',db.tasks,db.settings,async()=>{
      const affected=tags?db.tasks.where('tags').equals(old):db.tasks.where('category').equals(old)
      await affected.modify(t=>{
        if(tags)t.tags=[...new Set(t.tags?.map(x=>x===old?next:x).filter(Boolean))]
        else t.category=next||undefined
        t.updatedAt=new Date().toISOString()
      })
      if(!tags&&(await db.settings.get('category'))?.value===old)await db.settings.put({key:'category',value:next})
    }))
  }
  return <Card><div className="bar"><h2>Manage labels</h2>
    <select aria-label="Label type" value={mode} onChange={e=>set(e.target.value)}><option>Categories</option><option>Tags</option></select></div>
    <p className="muted">Create labels on a task. Rename or merge them here by using the same name.</p>
    {items.map(item=><div key={item} className="item"><b className="grow">{item}</b>
      <small>{tasks.filter(t=>tags?t.tags?.includes(item):t.category===item).length} tasks</small>
      <button onClick={()=>rename(item,prompt('New name',item)??item)}>Rename</button>
      <button className="danger" onClick={()=>rename(item,'')}>Remove</button></div>)}
  </Card>
}
