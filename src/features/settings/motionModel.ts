export const scenes=['Off','Aurora','Terrain','Stars','Spotlight','Dots'] as const
export type MotionConfig={
  scene:typeof scenes[number]; colors:string[]; speed:number; intensity:number; scale:number
  paused:boolean; fps:number; x:number; y:number; phase:number
}
export const palettes={
  Lagoon:['#38edc7','#2388fa','#ad83ff'],
  Ember:['#ffb367','#f05e67','#9846af'],
  Frost:['#dffaff','#739de4','#69f4ff'],
  Moss:['#c9ed84','#27ae8a','#2f89a5']
}
export const defaultMotion:MotionConfig={scene:'Off',colors:palettes.Lagoon,speed:65,intensity:65,scale:100,paused:false,fps:24,x:50,y:50,phase:0}
