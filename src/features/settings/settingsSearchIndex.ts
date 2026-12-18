import type {settingsTabs} from './settingsSections'

type Section=typeof settingsTabs[number]['name']
export type SettingResult={section:Section;label:string;selector?:string;aliases?:string;outsidePanel?:boolean}
const group=(label:string)=>'[aria-label="'+label+'"]'
const setting=(section:Section,label:string,aliases='',selector?:string,outsidePanel?:boolean):SettingResult=>({section,label,aliases,selector,outsidePanel})

// Index only existing, locally available settings. Alias text is never used as a selector.
const entries=[
  setting('Preset Themes','Preset Themes','preloaded looks ready made paper slate dusk','#preset-themes-heading'),
  setting('Appearance','Theme','light dark mode theme switch',group('Theme')),
  setting('Appearance','Background','wallpaper style glow dunes silk grid plain',group('Background')),
  setting('Appearance','Local wallpaper','photo image upload picture shared wallpaper', '.appearance .photo input'),
  setting('Appearance','Card finish','surface solid frosted glass',group('Card finish')),
  setting('Appearance','Accent','palette color colour mint',group('Accent')),
  setting('Appearance','Motion intensity','animation reduce reduced motion off effects',group('Motion intensity')),
  setting('Appearance','Workspace name','title rename dashboard', 'input[name="workspace"]'),
  setting('Appearance','Dashboard label','subtitle heading description', 'input[name="subtitle"]'),
  setting('Appearance','Text size','font scale large small readable',group('Text size')),
  setting('Appearance','Card spacing','density compact tight roomy',group('Card spacing')),
  setting('Appearance','Corners','radius rounded square soft',group('Corners')),
  setting('Appearance','Navigation','sidebar rail icons closed',group('Navigation')),
  setting('Appearance','Greeting','welcome header',group('Greeting')),
  setting('Appearance','Clock','time format 12 hour 24 hour',group('Clock')),
  setting('Appearance','Seconds','clock seconds',group('Seconds')),
  setting('Appearance','Date format','calendar date iso',group('Date format')),
  setting('Appearance','Weekly chart','chart graph bars line area',group('Weekly chart')),
  setting('Appearance','Progress dial','chart gauge ring arc segments',group('Progress dial')),
  setting('Appearance','Workload and priority','chart bars donut',group('Workload and priority')),
  setting('Home cards','Dashboard layouts','dashboard widgets arrange edit layout',group('Dashboard layouts')),
  setting('Home cards','Pinned task summary','pins task count estimated time priority',group('Pinned task summary')),
  setting('Home cards','Progress visual','planet gauge 3d widget',group('Progress visual')),
  setting('Home cards','Planet rotation','orbit planet spin',group('Planet rotation')),
  setting('Home cards','Progress range','today backlog all tasks',group('Progress range')),
  setting('Home cards','Activity weeks','history heatmap activity',group('Activity weeks')),
  setting('Home cards','Deadline filter','upcoming overdue due dates',group('Deadline filter')),
  setting('Home cards','Workload by category','planned minutes tasks',group('Workload by category')),
  setting('Task defaults','Priority','high normal low default flag',group('Priority')),
  setting('Task defaults','Task color','colour default swatch',group('Task color')),
  setting('Task defaults','Category','default category', 'input[name="category"]'),
  setting('Task defaults','Estimated minutes','default duration estimate','input[name="estimate"]'),
  setting('Task defaults','Pin new tasks','auto pin automatically',group('Pin new tasks')),
  setting('Task defaults','Home task view','list all today week someday',group('Home task view')),
  setting('Task defaults','Initial order','sort sorting newest priority due date estimate',group('Initial order')),
  setting('Task defaults','Tags on rows','labels show hide tag',group('Tags on rows')),
  setting('Task defaults','Custom values on rows','custom fields display labels',group('Custom values on rows')),
  setting('Focus & goals','Session lengths in minutes','timer duration pomodoro add duration', '.setting-session-actions input'),
  setting('Focus & goals','Focus timer','timer on off show hide',group('Focus timer')),
  setting('Focus & goals','First day of week','week start monday sunday',group('First day of week')),
  setting('Focus & goals','Tasks per week','weekly goal target quantity','input[name="weeklyGoal"]'),
  setting('Work areas','Work areas','workspace areas manage stages charts','[data-slot="card"] h2'),
  setting('Fields & labels','Task fields','custom field values new field',group('New field')),
  setting('Fields & labels','Manage labels','categories tags rename',group('Label type')),
  setting('Backup','Export JSON','backup download export save copy',group('Export current data')+' button'),
  setting('Backup','Restore a backup','backup import restore replace json recovery recover',group('Import JSON')),
  setting('Backup','Folder backup','automatic folder backups', '.backup-folder h2',true),
  setting('Startup','Windows startup','manual server start login sign in npm launch at login launch on login boot autostart auto start', '.startup-hero h2'),
  setting('Startup','Install the app window','browser app install PWA standalone',group('Browser app install')+' h3'),
  setting('Startup','See a new build','update reload refresh ctrl shift r','.startup-details summary'),
]

const normalize=(text:string)=>text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()
export function searchSettings(query:string){
  const term=normalize(query)
  if(!term)return []
  const words=term.split(' ')
  return entries.flatMap(item=>{
    const label=normalize(item.label)
    const aliases=normalize(item.aliases??'')
    const section=normalize(item.section)
    const text=label+' '+aliases+' '+section
    const rank=label===term?0:label.startsWith(term)?1:label.includes(term)?2:
      aliases.includes(term)?3:words.every(word=>text.includes(word))?4:-1
    return rank<0?[]:[{item,rank}]
  }).sort((a,b)=>a.rank-b.rank).map(({item})=>item)
}
