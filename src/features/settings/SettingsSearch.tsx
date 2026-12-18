import {useId,useRef,type KeyboardEvent} from 'react'
import {ArrowUpRight,Search,X} from 'lucide-react'
import {searchSettings,type SettingResult} from './settingsSearchIndex'
import './settingsSearch.css'

const maxMatches=12

export function SettingsSearch({query,setQuery,choose,disabled}:{
  query:string;setQuery:(value:string)=>void;choose:(result:SettingResult)=>void;disabled:boolean
}){
  const id=useId()
  const inputRef=useRef<HTMLInputElement>(null)
  const resultsRef=useRef<HTMLDivElement>(null)
  const results=searchSettings(query)
  const groups=new Map<SettingResult['section'],SettingResult[]>()
  for(const result of results.slice(0,maxMatches)){
    const group=groups.get(result.section)
    if(group)group.push(result)
    else groups.set(result.section,[result])
  }
  const first=groups.values().next().value?.[0]

  function clear(){
    setQuery('')
    inputRef.current?.focus()
  }
  function onKeys(event:KeyboardEvent<HTMLElement>){
    if(event.nativeEvent.isComposing||disabled)return
    if(event.key==='Escape'&&query){
      event.preventDefault();clear();return
    }
    if(event.key!=='ArrowDown'&&event.key!=='ArrowUp')return
    const options=Array.from(resultsRef.current?.querySelectorAll<HTMLButtonElement>('button')??[])
    if(options.length===0)return
    const input=inputRef.current
    const from=options.indexOf(document.activeElement as HTMLButtonElement)
    if(document.activeElement!==input&&from<0)return
    event.preventDefault()
    const next=event.key==='ArrowDown'?from+1:from<0?options.length-1:from-1
    ;(options[next]??input)?.focus()
  }

  return <section className="settings-search" onKeyDown={onKeys}>
    <form role="search" aria-label="Settings" onSubmit={event=>{
      event.preventDefault()
      if(first&&!disabled)choose(first)
    }}>
      <label className="sr-only" htmlFor={id}>Search settings</label>
      <div className="settings-search-field">
        <Search size={17} aria-hidden="true"/>
        <input ref={inputRef} id={id} type="search" placeholder="Search settings" autoComplete="off"
          disabled={disabled} aria-controls={id+'-results'} value={query} onChange={event=>setQuery(event.target.value)}/>
        {query&&<button type="button" aria-label="Clear settings search" onClick={clear} disabled={disabled}><X size={16} aria-hidden="true"/></button>}
      </div>
    </form>
    <div ref={resultsRef} id={id+'-results'} className="settings-search-results" hidden={!query.trim()}>
      <p role="status">{!query.trim()?'':results.length===0?'No settings match. Try a different term.':
        results.length>maxMatches?'Showing '+maxMatches+' of '+results.length+' matches.':
        results.length+(results.length===1?' match.':' matches.')}</p>
      {Array.from(groups,([section,group])=><div key={section} role="group" aria-label={section+' matches'} className="settings-search-group">
        <h3>{section}</h3>
        <ul>{group.map(result=><li key={result.label}><button type="button" disabled={disabled} onClick={()=>choose(result)}>
          {result.label}<ArrowUpRight size={14} aria-hidden="true"/>
        </button></li>)}</ul>
      </div>)}
    </div>
  </section>
}
