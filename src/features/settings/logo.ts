import {objects} from '../home/visual'

export const choices={
  display:['Inline','Stacked','Orbit','Mark only'],
  font:['Sans','Serif','Mono','Rounded'],
  motion:['Still','On hover','Spin'],
  object:['Classic SVG',...objects],
  size:['Compact','Standard','Large','Centerpiece'],
  presentation:['Floating','Glass tile','Solid tile'],
  behavior:['Still','Hover only','Ambient','Interactive'],
  animation:['Object-specific','Float','Spin','Pulse','Orbit']
} as const
export const labels={
  display:'Display',font:'Font',motion:'Logo motion',object:'Object',size:'Size',
  presentation:'Presentation',behavior:'Motion',animation:'Animation',
  textSize:'Text size',textSpeed:'Orbit text speed',speed:'Object speed',reverseText:'Reverse text',
  custom:'Custom colors',body:'Body color',trim:'Accent color'
}
export type BrandOptions={ [K in keyof typeof choices]:typeof choices[K][number] } & {
  text:string; textSize:number; speed:number; custom:boolean; body:string; trim:string
  textSpeed:number; reverseText:boolean
}
export const threeDefaults={
  size:'Standard',presentation:'Floating',behavior:'Interactive',animation:'Object-specific',
  speed:50,custom:false,body:'#36e6bf',trim:'#91eaff',textSpeed:50,reverseText:false
} as const
export const defaultLogo:BrandOptions={
  ...threeDefaults,object:'Classic SVG',display:'Inline',font:'Sans',motion:'Still',text:'',textSize:0
}
