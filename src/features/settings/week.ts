import {useChoice} from './queries'
import {day} from '../../lib/date'
export const weekdays=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']
export function useWeek(today:Date){
  const [start]=useChoice('weekStart',weekdays)
  const offset=(today.getDay()-weekdays.indexOf(start)+7)%7
  return Array.from({length:7},(_,i)=>day(new Date(today.getFullYear(),today.getMonth(),today.getDate()-offset+i,12)))
}
