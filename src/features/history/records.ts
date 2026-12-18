import {dateOf} from '../../lib/date'
import {useTasks} from '../tasks/queries'

export function useRecords(){
  const tasks=useTasks()
  if(!tasks)return
  const records=tasks.flatMap(t=>t.completedAt?[{id:t.id,title:t.title,date:dateOf(t.completedAt),kind:'Task',at:t.completedAt}]:[])
    .sort((a,b)=>Date.parse(b.at)-Date.parse(a.at))
  return {tasks,records}
}
