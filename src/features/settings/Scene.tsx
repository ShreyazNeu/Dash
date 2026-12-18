import {Canvas,useFrame,useThree} from '@react-three/fiber'
import {useEffect,useRef} from 'react'
import type {ShaderMaterial} from 'three'
import type {MotionConfig} from './motionModel'

const vertexShader=`
varying vec2 uv0;
void main(){
  uv0=uv;
  gl_Position=vec4(position.xy,0.,1.);
}`
const fragmentShader=`
varying vec2 uv0;
uniform float time,aspect,zoom;
uniform int mode;
uniform vec2 center;
uniform vec3 a,b,c;

float hash(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
void main(){
  vec2 p=(uv0-center)*vec2(aspect,1.)/zoom;
  float t=time*.22;
  vec3 col=vec3(0.);
  if(mode==0){
    float u=p.x*.92;
    float y=p.y+.17*sin(3.*u+t)+.13*cos(4.6*u-t*.75)+.05*sin(u*7.+t);
    float waves=.56+.19*sin(u*36.+t)+.12*sin(u*84.+t*2.)+.08*cos(u*147.-t);
    vec3 light=mix(a,b,.5+.5*sin(4.*u+t*.51));
    col=light*exp(-abs(y)*6.)*(.25+waves*smoothstep(-.09,.04,y))
        +c*.64*exp(-abs(y-.19+.09*sin(5.*u+t))*9.)
        +light*.32*exp(-abs(y+.025)*65.);
  }else if(mode==1){
    for(int i=0;i<32;i++){
      float z=float(i)/31.;
      float x=p.x*(2.8-z);
      float y=.35-z*.74+.12*sin(x*2.+z*5.+t)+.08*cos(x*3.-z*5.-t*.6)+.035*sin(x*6.+z*8.+t);
      float d=abs(y-p.y);
      vec3 hue=mix(mix(a,b,smoothstep(0.,.55,z)),c,smoothstep(.5,1.,z));
      col+=hue*(.52*exp(-d*560.)+.032*exp(-d*27.));
    }
  }else{
    for(int i=0;i<4;i++){
      float z=float(i)+1.;
      vec2 q=p*(10.+z*6.)+vec2(t*z,t*.43*z);
      vec2 cell=floor(q);
      float r=hash(cell+z);
      vec2 offset=vec2(hash(cell),hash(cell+23.))*.8+.1;
      float d=length(fract(q)-offset);
      float star=(1.-smoothstep(.006,.033,d))+.35*exp(-d*24.);
      col+=mix(mix(a,b,r),c,hash(cell+11.))*star*step(.67,r)*(.75+.25*sin(t*5.+r*60.));
    }
  }
  float k=max(col.r,max(col.g,col.b));
  gl_FragColor=vec4(col/max(.001,k),min(1.,k));
}`

function Field({config,playing}:{config:MotionConfig;playing:boolean}){
  const ref=useRef<ShaderMaterial>(null)
  const elapsed=useRef(0)
  const invalidate=useThree(s=>s.invalidate)
  const aspect=useThree(s=>s.size.width/s.size.height)
  useEffect(()=>{
    invalidate()
    if(!playing)return
    const id=setInterval(invalidate.bind(null,1),1000/config.fps)
    return ()=>clearInterval(id)
  },[playing,invalidate,config.fps])
  useFrame((_,dt)=>{
    if(playing)elapsed.current+=Math.min(.1,dt)*config.speed/100
    if(ref.current)ref.current.uniforms.time.value=elapsed.current+config.phase*.28
  })
  const [a,b,c]=config.colors.map(color=>[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255))
  return <mesh frustumCulled={false}>
    <planeGeometry args={[2,2]}/>
    <shaderMaterial ref={ref} transparent depthTest={false} vertexShader={vertexShader} fragmentShader={fragmentShader}
      uniforms={{a:{value:a},b:{value:b},c:{value:c},time:{value:0},aspect:{value:aspect},
        center:{value:[config.x/100,1-config.y/100]},zoom:{value:config.scale/100},
        mode:{value:['Aurora','Terrain','Stars'].indexOf(config.scene)}}}/>
  </mesh>
}
export default function Scene(props:{config:MotionConfig;playing:boolean}){
  return <Canvas frameloop="demand" dpr={props.config.fps===12?.65:1}
    gl={{alpha:true,antialias:false,powerPreference:'low-power'}}>
    <Field {...props}/>
  </Canvas>
}
