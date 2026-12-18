export const objects=['Planet','Crystal','Gyroscope','Knot','Helix','Bloom'] as const
export type Visual={
  object:typeof objects[number]
  body:string; trim:string; light:string
  brightness:number; direction:number; ambient:number; gloss:number
  scale:number; tilt:number; yaw:number
  animation:'Spin'|'Float'|'Pulse'|'Orbit'|'Object-specific'|'Still'; speed:number; reverse:boolean; orbit:boolean
}
export const palettes={
  Tide:['#36e6bf','#91eaff','#ffffff'],
  Solar:['#f77940','#ffd385','#ffe8d5'],
  Glacier:['#509dff','#b1e5ff','#ceeaff'],
  Orchid:['#aa76ff','#ffaacc','#fff1ff']
}
const presetObjects={
  paper:{body:'#7899b2',trim:'#c08759',light:'#fff0d8'},
  slate:{body:'#907aff',trim:'#55dee9',light:'#c1f6ff'},
  dusk:{body:'#ba6289',trim:'#ffc075',light:'#ffe1cf'},
} as const
export function visualDefaults(accent?:string,look?:string,paper?:boolean,preset?:keyof typeof presetObjects):Visual{
  const [body,trim,light]=look==='Dusk'||paper&&look!=='Porcelain'?palettes.Solar:look==='Graphite'?palettes.Glacier:
    look==='Porcelain'?['#bcc5d7','#707787','#ffffff']:palettes.Tide
  return {object:'Planet',...(preset?presetObjects[preset]:{body:accent||body,trim:accent||trim,light}),brightness:100,direction:135,ambient:42,gloss:70,
    scale:100,tilt:17,yaw:0,animation:'Spin',speed:50,reverse:false,orbit:true}
}
