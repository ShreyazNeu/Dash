import {useFrame} from '@react-three/fiber'
import {useRef,type RefObject} from 'react'
import type {Group} from 'three'
import type {Visual} from './visual'

const tau=Math.PI*2
type Props={v:Visual;fraction:number;mini:boolean;phase:RefObject<number>}
export function Sculpture({v,fraction,mini,phase}:Props){
  const parts=useRef<Group>(null)
  const steps=mini?13:23
  const petals=mini?10:18
  useFrame(()=>{
    const group=parts.current
    if(!group)return
    const t=v.animation==='Object-specific'?phase.current:0
    group.children.forEach((part,i)=>{
      if(v.object==='Gyroscope'){
        part.rotation.x=.6*i+t*(i%2?.84:-.74)
        part.rotation.y=.48*i+.5*Math.sin(t*(1+.2*i))
      }
      if(v.object==='Helix'){
        const offset=i/(steps-1)
        part.rotation.y=offset*8.58+t*.82+offset*.88*Math.sin(1.7*t)
      }
      if(v.object==='Bloom')part.rotation.set(.38*(1-Math.cos(t*1.8)),0,i*tau/petals,'ZXY')
    })
  })
  function material(trim=false,flat=false){
    const color=trim?v.trim:v.body
    return <meshStandardMaterial color={color} flatShading={flat} emissive={color}
      emissiveIntensity={.045+.24*fraction} metalness={.32} roughness={1-v.gloss*.009}/>
  }
  if(v.object==='Crystal')return <group rotation={[.19,.36,0]}>
    {[-1,0,1].map(i=><group key={i} position={[i*.56,i?-.28:0,0]} rotation={[0,i,-i*.38]} scale={i?.61:1}>
      <mesh scale={[.66,1.25,.66]}><octahedronGeometry/>{material(!!i,true)}</mesh>
      <mesh scale={[.663,1.254,.663]}><octahedronGeometry/><meshBasicMaterial wireframe color={v.trim} transparent opacity={.64}/></mesh>
    </group>)}
    {!mini&&Array.from({length:10},(_,i)=><mesh key={i} position={[Math.cos(i*tau/10)*1.02,.22+Math.sin(i*2)*.44,Math.sin(i*tau/10)*1.02]}>
      <octahedronGeometry args={[.065]}/>{material(i/10<fraction,true)}
    </mesh>)}
  </group>
  if(v.object==='Gyroscope')return <group>
    <mesh><icosahedronGeometry args={[.43,1]}/>{material(false,true)}</mesh>
    <group ref={parts}>{[0,1,2,3].map(i=><group key={i} rotation={[.6*i,.48*i,i*.67]}>
      <mesh><torusGeometry args={[.62+i*.19,mini?.071:.052,mini?8:12,mini?48:96]}/>{material(i%2===0)}</mesh>
      <mesh position={[Math.cos(tau*fraction)*(.62+i*.19),Math.sin(tau*fraction)*(.62+i*.19),0]}>
        <sphereGeometry args={[.105,12,8]}/>{material(i%2!==0)}
      </mesh>
    </group>)}
    </group>
  </group>
  if(v.object==='Knot')return <group rotation={[.48,0,.3]}>
    <mesh><torusKnotGeometry args={[.68,mini?.24:.21,mini?80:220,mini?8:24,2,3]}/>{material()}</mesh>
    {!mini&&<mesh><torusKnotGeometry args={[.68,.214,110,8,2,3]}/><meshBasicMaterial color={v.trim} transparent opacity={.26} wireframe/></mesh>}
  </group>
  if(v.object==='Helix')return <group ref={parts}>
    {Array.from({length:steps},(_,i)=><group key={i} position={[0,(i/(steps-1)-.5)*2.13,0]} rotation={[0,i/(steps-1)*8.58,0]}>
      {[-1,1].map(x=><mesh key={x} position={[x*.58,0,0]}><sphereGeometry args={[mini?.14:.105,mini?8:16,mini?6:12]}/>{material(x>0)}</mesh>)}
      <mesh rotation={[0,0,Math.PI/2]}><cylinderGeometry args={[mini?.044:.024,mini?.044:.024,1.15,8]}/>
        <meshBasicMaterial color={v.trim} transparent opacity={i/steps<fraction?1:.28}/></mesh>
    </group>)}
  </group>
  return <group rotation={[.15,0,0]}>
    <group ref={parts}>{Array.from({length:petals},(_,i)=><group key={i} rotation={[0,0,i*tau/petals]}>
      <mesh position={[0,.59,.12*Math.sin(i*2)]} rotation={[.4+.3*fraction,.55,.38]} scale={[mini?.24:.175,.69,.13]}>
        <sphereGeometry args={[1,mini?10:20,mini?8:14]}/>{material(i%3===0)}
      </mesh>
    </group>)}
    </group><mesh position={[0,0,.14]}><icosahedronGeometry args={[.32,0]}/>{material(true,true)}</mesh>
  </group>
}
