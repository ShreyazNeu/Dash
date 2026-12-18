import {Canvas,useFrame,useThree} from '@react-three/fiber'
import {useEffect,useRef,type RefObject} from 'react'
import type {Group} from 'three'
import {Sculpture} from './Sculpture'
import type {Visual} from './visual'

const vertexShader = `
varying vec3 point;
varying vec3 facing;
void main(){
  point=position;
  facing=normalMatrix*normal;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
// Layered contours follow the rotating sphere, while edge lighting stays in view space.
const fragmentShader = `
varying vec3 point;
varying vec3 facing;
uniform float progress;
uniform vec3 tint,source,lightColor;
uniform float intensity,ambient,gloss;
float hash(vec3 p){
  p=fract(p*.1031);
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float noise(vec3 p){
  vec3 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  vec2 k=vec2(0.,1.);
  return mix(mix(mix(hash(i),hash(i+k.yxx),f.x),mix(hash(i+k.xyx),hash(i+k.yyx),f.x),f.y),
             mix(mix(hash(i+k.xxy),hash(i+k.yxy),f.x),mix(hash(i+k.xyy),hash(i+k.yyy),f.x),f.y),f.z);
}
float terrain(vec3 p){
  float a=.5,v=0.;
  for(int i=0;i<LAYERS;i++){v+=noise(p)*a;p=p*2.04+12.31;a*=.49;}
  return v;
}
void main(){
  vec3 n=normalize(facing);
  vec3 p=normalize(point);
  float storm=terrain(p*2.7);
  float h=terrain(p*3.+storm*2.4)+.24*p.y;
  float sun=max(0.,dot(n,normalize(source)));
  float rim=pow(1.-max(0.,n.z),2.4);
  float line=smoothstep(.82,1.,cos(h*117.));

  vec3 color=mix(vec3(.018,.045,.085),tint,min(1.,smoothstep(.27,.8,h)*(.36+sun*intensity)));
  color*=ambient*.8+sun*.85*intensity*lightColor+progress*.3;
  color+=tint*(line*.21+rim*.73+progress*.08);
  #if LAYERS == 3
    color+=tint*(.095+.13*h)+lightColor*rim*.17;
  #endif
  color+=lightColor*intensity*(pow(sun,2.+gloss*5.)*.6*gloss+pow(rim,3.)*.7);
  gl_FragColor=vec4(color,1.);
}`
type Controls={
  visual:Visual; angle:number; moving:boolean; intensity:number
  pointer:RefObject<{x:number;y:number;hover:boolean}>
}
type Props=Controls&{fraction?:number;onFailure:()=>void;onReady?:(object:Visual['object'])=>void}
const rgb=(hex:string)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255)
const rad=Math.PI/180
const motionFrameMs=1000/24

function World({visual:v,fraction,angle,moving,intensity,pointer,onFailure,onReady}:Props){
  const mini=fraction===undefined
  const revealed=useRef<Visual['object']|undefined>(undefined)
  const phase=useRef(0)
  const hover=useRef({x:0,y:0,boost:0})
  const world=useRef<Group>(null)
  const body=useRef<Group>(null)
  const moon=useRef<Group>(null)
  const orbit=useRef<Group>(null)
  const specific=v.animation==='Object-specific'
  const satellite=v.object==='Planet'&&(mini||specific)
  const rings=mini?v.object==='Planet':v.orbit
  const fit=rings?2.9+1.2*Math.abs(Math.sin(v.tilt*rad)):2.9
  const scale=useThree(s=>Math.min(1,s.viewport.width/(rings?4.1:2.9),s.viewport.height/fit))
  const invalidate=useThree(s=>s.invalidate)
  const canvas=useThree(s=>s.gl.domElement)
  const enabled=intensity>0&&v.speed>0&&v.animation!=='Still'
  const running=enabled&&moving
  const isRunning=useRef(running)
  const refreshMotion=useRef<(()=>void)|undefined>(undefined)
  useEffect(()=>{
    isRunning.current=running
    refreshMotion.current?.()
    invalidate()
  },[running,invalidate])
  useEffect(()=>{invalidate()},[angle,v.object,v.yaw,v.animation,intensity,invalidate])
  useEffect(()=>{
    if(!intensity||mini)return
    const arrival=canvas.animate([{opacity:.8},{opacity:1}],{duration:160,easing:'ease-out'})
    return ()=>arrival.cancel()
  },[canvas,v.object,intensity,mini])
  useEffect(()=>{
    canvas.addEventListener('webglcontextlost',onFailure)
    return ()=>canvas.removeEventListener('webglcontextlost',onFailure)
  },[canvas,onFailure])
  useEffect(()=>{
    if(!enabled)return
    let visible=false
    let timer:number|undefined
    const wantsFrames=()=>visible&&!document.hidden&&(isRunning.current||hover.current.boost>0)
    function stop(){
      window.clearInterval(timer)
      timer=undefined
    }
    function sync(){
      if(!wantsFrames()){stop();return}
      if(timer!==undefined)return
      timer=window.setInterval(()=>{
        if(wantsFrames())invalidate()
        else stop()
      },Math.ceil(motionFrameMs))
    }
    refreshMotion.current=sync
    const observer=new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting
      sync()
    })
    observer.observe(canvas)
    document.addEventListener('visibilitychange',sync)
    return ()=>{
      refreshMotion.current=undefined
      observer.disconnect()
      document.removeEventListener('visibilitychange',sync)
      stop()
    }
  },[canvas,enabled,invalidate])
  useFrame((_,delta)=>{
    const node=world.current,object=body.current
    if(!node||!object)return
    if(onReady&&revealed.current!==v.object){
      revealed.current=v.object
      queueMicrotask(()=>onReady(v.object))
    }
    const dt=Math.min(delta,.06)
    const h=hover.current,p=pointer.current,active=running&&p.hover
    const ease=enabled?1-Math.exp(-dt*(active?13:9)):1
    h.x+=((active?p.x:0)-h.x)*ease
    h.y+=((active?p.y:0)-h.y)*ease
    h.boost+=((active?1:0)-h.boost)*ease
    if(!active&&h.boost<.003)h.x=h.y=h.boost=0
    const rate=running?1+(mini?.55:1.2)*h.boost:mini?h.boost*.55:0
    phase.current+=dt*rate*intensity*v.speed/100*(v.reverse?-1:1)
    const t=phase.current
    const floating=v.animation==='Float'||(!mini&&specific)
    node.position.y=floating?(mini?.06:.09)*intensity*Math.sin(2*t):0
    const bloom=specific&&v.object==='Bloom'
    const pulse=v.animation==='Pulse'?.065*intensity*Math.sin(3*t):0
    node.scale.setScalar(1+pulse+(bloom?.09*h.boost:0))
    node.rotation.set((mini?.17:.28)*h.y*intensity,(mini?.23:.38)*h.x*intensity,0)
    let yaw=angle+v.yaw*rad
    if(v.animation==='Spin')yaw+=t*.6
    if(v.animation==='Float')yaw+=.44*Math.sin(t)
    if(specific&&v.object==='Planet')yaw+=t*.46
    if(specific&&v.object==='Crystal')yaw+=t*.74
    const knot=specific&&v.object==='Knot'
    object.rotation.set(knot?.48*Math.sin(t):0,yaw+(knot?.7*Math.sin(.75*t):0),0)
    if(orbit.current)orbit.current.rotation.y=v.animation==='Orbit'?t*.7:0
    if(moon.current)moon.current.rotation.z=2.6+t*1.55
  })
  const color=v.trim
  const x=Math.cos(v.direction*rad),y=Math.sin(v.direction*rad)
  return <>
    <ambientLight intensity={v.ambient*.025}/>
    <directionalLight color={v.light} position={[4*x,4*y,2]} intensity={v.brightness*.038}/>
    <directionalLight color={v.trim} position={[-3*x,-3*y,-2]} intensity={v.brightness*.025}/>
    <group scale={scale*v.scale/100} rotation={[0,0,v.tilt*rad]}>
    <group ref={world}>
    <group ref={orbit}>
    <group ref={body}>
      {v.object==='Planet'?<mesh>
        <sphereGeometry args={mini?[1.09,32,20]:[1.02,80,48]}/>
        <shaderMaterial vertexShader={vertexShader} fragmentShader={fragmentShader}
          defines={{LAYERS:mini?3:6}}
          uniforms={{progress:{value:fraction??0},tint:{value:rgb(v.body)},source:{value:[x,y,.34]},lightColor:{value:rgb(v.light)},
            intensity:{value:v.brightness/100},ambient:{value:v.ambient/100},gloss:{value:v.gloss/100}}}/>
      </mesh>:<Sculpture v={v} fraction={fraction??0} mini={mini} phase={phase}/>}
    </group>
    {satellite&&<group rotation={[1.19,0,0]}>
      {mini&&<>
        <mesh><torusGeometry args={[1.49,.048,8,64]}/><meshStandardMaterial color={color} emissive={color} emissiveIntensity={.34}/></mesh>
        <mesh><torusGeometry args={[1.64,.018,6,64]}/><meshBasicMaterial color={color}/></mesh>
      </>}
      <group ref={moon}>
        <mesh position={[mini?1.72:1.86,0,0]}><sphereGeometry args={[mini?.18:.115,16,10]}/>
          <meshStandardMaterial color={v.light} emissive={color} emissiveIntensity={.22}/>
        </mesh>
      </group>
    </group>}
    {v.orbit&&fraction!==undefined&&<group rotation={[1.19,0,0]}>
      {[1.34,1.53,1.87].map(r=><mesh key={r}>
        <torusGeometry args={[r,.005,6,140]}/>
        <meshBasicMaterial color={color} transparent opacity={.52}/>
      </mesh>)}
      <mesh>
        <torusGeometry args={[1.64,.029,8,180]}/>
        <meshBasicMaterial color={color} transparent opacity={.34}/>
      </mesh>
      {fraction>0&&<mesh rotation={[0,0,Math.PI*(1-fraction)]}>
        <torusGeometry args={[1.64,.038,8,180,Math.PI*2*fraction]}/>
        <meshBasicMaterial color={color}/>
      </mesh>}
      <group rotation={[0,0,Math.PI*(1-fraction)]}>
        <mesh position={[1.64,0,0]}><sphereGeometry args={[.072,18,14]}/><meshBasicMaterial color="white"/></mesh>
        <mesh position={[1.64,0,0]}><sphereGeometry args={[.135,18,14]}/><meshBasicMaterial transparent opacity={.27} color={color}/></mesh>
      </group>
      <mesh position={[-1.13,1.49,0]}><sphereGeometry args={[.042]}/><meshBasicMaterial color={color}/></mesh>
    </group>}
  </group>
    </group>
    </group>
  </>
}
export default function Planet(props:Props){
  return <Canvas dpr={[1,1.5]} gl={{alpha:true,antialias:true,powerPreference:'low-power'}}
    camera={{position:[0,0,6],fov:29}} frameloop='demand'>
    <World {...props}/>
  </Canvas>
}
