import {Component,useSyncExternalStore,type ReactNode} from 'react'
let webgl:boolean|undefined
export function available(){
  if(webgl!==undefined)return webgl
  const context=document.createElement('canvas').getContext('webgl2')
  webgl=!!context
  context?.getExtension('WEBGL_lose_context')?.loseContext()
  return webgl
}
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
function subscribe(fn:()=>void){reduced.addEventListener('change',fn);return ()=>reduced.removeEventListener('change',fn)}
export class Fallback extends Component<{children:ReactNode;still:ReactNode;onFailure?:()=>void}>{
  state={error:false}
  static getDerivedStateFromError(){return {error:true}}
  componentDidCatch(){this.props.onFailure?.()}
  render(){return this.state.error?this.props.still:this.props.children}
}

export function useSceneMotion(setting:string){
  const reduce=useSyncExternalStore(subscribe,()=>reduced.matches)
  const intensity=reduce||setting==='Off'?0:setting==='Expressive'?1.5:setting==='Balanced'?1:.5
  return {reduce,intensity}
}
