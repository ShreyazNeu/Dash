export function day(d = new Date()) {
  return [d.getFullYear(), d.getMonth()+1, d.getDate()].map(x=>String(x).padStart(2,'0')).join('-')
}
export const dateOf = (iso:string) => day(new Date(iso))
export function daysEnding(today: Date, size: number) {
  return Array.from({length:size}, (_,i)=>new Date(today.getFullYear(),today.getMonth(),today.getDate()+i-size+1,12))
}
