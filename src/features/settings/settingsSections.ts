import {DatabaseBackup,Flag,Folder,LayoutGrid,MonitorCog,Palette,PanelsTopLeft,Tags,Target} from 'lucide-react'

export const settingsTabs=[
  {name:'Appearance',icon:Palette,detail:'Theme and finish'},
  {name:'Preset Themes',icon:PanelsTopLeft,detail:'Ready-made looks'},
  {name:'Home cards',icon:LayoutGrid,detail:'Layout and summaries'},
  {name:'Task defaults',icon:Flag,detail:'New task behavior'},
  {name:'Focus & goals',icon:Target,detail:'Timer and weekly targets'},
  {name:'Work areas',icon:Folder,detail:'Areas, stages and charts'},
  {name:'Fields & labels',icon:Tags,detail:'Tags and custom values'},
  {name:'Backup',icon:DatabaseBackup,detail:'Export and restore'},
  {name:'Startup',icon:MonitorCog,detail:'Windows launch'},
] as const


const messages={
  'Home cards':'Choose what the dashboard shows without changing your tasks.',
  'Task defaults':'Set the starting values and the way tasks appear.',
  'Focus & goals':'Choose your weekly rhythm and the durations available in the focus timer.',
}
export type VisualTab=keyof typeof messages
export const isVisualTab=(tab:string):tab is VisualTab=>Object.hasOwn(messages,tab)
export const settingsDescription=(tab:VisualTab)=>messages[tab]
