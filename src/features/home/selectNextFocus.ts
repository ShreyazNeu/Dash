import type {Task} from '../tasks/model'

const priority={High:0,Normal:1,Low:2}
const validTime=(iso?:string)=>{
  const at=iso?Date.parse(iso):NaN
  return Number.isFinite(at)?at:undefined
}
function compare(a:Task,b:Task,aDue:number,bDue:number) {
  if(aDue!==bDue)return aDue<bDue?-1:1
  if(!!a.pinned!==!!b.pinned)return a.pinned?-1:1
  const importance=priority[a.priority??'Normal']-priority[b.priority??'Normal']
  if(importance)return importance
  const createdA=validTime(a.createdAt)??Infinity
  const createdB=validTime(b.createdAt)??Infinity
  if(createdA!==createdB)return createdA<createdB?-1:1
  return a.id===b.id?0:a.id<b.id?-1:1
}

// Suggestions are derived from the current work area. Do not guess which
// unplanned task matters unless the owner has pinned it.
export function nextFocusTask(tasks:readonly Task[]){
  let selected:{task:Task;due?:number}|undefined
  for(const task of tasks){
    if(task.completedAt)continue
    const due=validTime(task.dueAt)
    if(due===undefined&&!task.pinned)continue
    if(!selected||compare(task,selected.task,due??Infinity,selected.due??Infinity)<0)selected={task,due}
  }
  return selected
}
