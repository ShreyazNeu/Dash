import {useEffect,useId,useRef,useState,type DragEvent} from 'react'
import {ArrowDown,ArrowUp,Check,ChevronDown,Copy,Maximize2,GripVertical,LayoutGrid,Pencil,Trash2,X,Eye,EyeOff} from 'lucide-react'
import {defaults,moveTile,storeLayouts,type Layouts,type Layout,type Id} from './layout'

import '../../app/dialogs.css'
import './layoutEditor.css'

const widths=Array.from({length:10},(_,i)=>i+3)
type CardDrop={row:Id;edge:'before'|'after';to:number}

function Sketch({layout}:{layout:Layout}){
  return <span className="layout-sketch" data-compact={layout.compact} aria-hidden="true">
    {layout.tiles.filter(tile=>!tile.hidden).map(tile=><i key={tile.id} style={{gridColumn:'span '+tile.width}}/>)}
  </span>
}

export function LayoutEditor({layouts,adjust,triggerClassName}:{layouts:Layouts;adjust?:(draft:Layouts)=>void;triggerClassName?:string}){
  const uid=useId()
  const dialog=useRef<HTMLDialogElement>(null)
  const cardInputs=useRef<Partial<Record<Id,HTMLInputElement>>>({})
  const [draft,set]=useState(layouts)
  const [error,fail]=useState('')
  const drag=useRef<{layout:Layout;id:Id;from:number}>(undefined)
  const [moving,setMoving]=useState<Id>()
  const [drop,markDrop]=useState<CardDrop>()
  const [expanded,expand]=useState<Id>()
  const [action,setAction]=useState<'copy'|'rename'|'remove'>()
  const [name,setName]=useState('')
  const current=draft.items.find(l=>l.name===draft.active)!
  const previewFrom=moving?current.tiles.findIndex(tile=>tile.id===moving):-1
  const preview=drop&&previewFrom>=0?moveTile(current,previewFrom,drop.to):current
  const visible=current.tiles.filter(tile=>!tile.hidden).length
  function endDrag(){
    drag.current=undefined
    setMoving(undefined)
    markDrop(undefined)
  }
  function destination(event:DragEvent<HTMLDivElement>,id:Id,index:number):CardDrop|undefined{
    const active=drag.current
    if(!active||active.layout!==current||active.id===id)return
    const bounds=event.currentTarget.getBoundingClientRect()
    const after=event.clientY>=bounds.top+bounds.height/2
    const next=index+(after?1:0)
    const to=next-(active.from<next?1:0)
    if(active.from!==to)return {row:id,edge:after?'after':'before',to}
  }
  function update(next:Layout){
    set({...draft,active:next.name,items:draft.items.map(l=>l===current?next:l)})
  }
  function change(index:number,fields:Partial<Layout['tiles'][number]>){
    update({...current,tiles:current.tiles.map((t,i)=>i===index?{...t,...fields}:t)})
  }
  useEffect(()=>{if(!dialog.current?.open)set(layouts)},[layouts])
  function valid(){
    if(draft.items.some(l=>!l.name.trim()||l.tiles.every(t=>t.hidden)||l.tiles.some(t=>!t.title.trim()))){
      fail('Give each layout and card a name and keep at least one card visible.')
      return false
    }
    return true
  }
  async function save(){
    if(!valid())return
    try {await storeLayouts(draft);dialog.current?.close()}catch{fail('Unable to save layout.')}
  }
  function startAction(kind:'copy'|'rename'|'remove'){
    fail('')
    setName(kind==='copy'?current.name+' copy':current.name)
    setAction(kind)
  }
  function applyAction(){
    if(action==='remove'){
      const items=draft.items.filter(l=>l!==current)
      if(items.length)set({items,active:items[0].name})
      expand(undefined)
    }else{
      const next=name.trim()
      if(!next){fail('Enter a layout name.');return}
      if(draft.items.some(l=>(action==='copy'||l!==current)&&l.name.toLowerCase()===next.toLowerCase())){
        fail('That layout name is already in use.');return
      }
      if(action==='copy')set({active:next,items:[...draft.items,{...current,name:next}]})
      else update({...current,name:next})
    }
    fail('')
    setAction(undefined)
  }
  return <>
    <button type="button" className={triggerClassName?"control "+triggerClassName:"control"} onClick={()=>{
      fail('');set(layouts);setAction(undefined);expand(undefined);endDrag();dialog.current?.showModal()
    }}><LayoutGrid size={16}/><span className="workspace-action-label">Edit layout</span></button>
    <dialog className="layout-dialog visual-layout-editor" ref={dialog} aria-label="Edit layout" onClose={endDrag}>
      <div className="bar layout-heading">
        <div><h2>Edit layout</h2><p>Choose what Home looks like and which cards appear.</p></div>
        <button aria-label="Close" onClick={()=>dialog.current?.close()}><X size={19}/></button>
      </div>
      <fieldset className="layout-chooser">
        <legend>Workspace layouts</legend>
        <div className="layout-choices">
          {draft.items.map(layout=><label key={layout.name} className="layout-choice">
            <input className="sr-only" type="radio" name={uid+'-layout'} checked={layout===current}
              onChange={()=>{set({...draft,active:layout.name});expand(undefined);setAction(undefined);fail('')}}/>
            <Sketch layout={layout}/>
            <span className="layout-choice-name">{layout.name}{layout===current&&<Check size={14} aria-hidden="true"/>}</span>
          </label>)}
        </div>
      </fieldset>
      <div className="layout-actions layout-manage">
        <button type="button" onClick={()=>startAction('copy')}><Copy size={14}/>Save a copy</button>
        <button type="button" onClick={()=>startAction('rename')}><Pencil size={14}/>Rename</button>
        {draft.items.length>1&&<button type="button" className="danger" onClick={()=>startAction('remove')}><Trash2 size={14}/>Remove</button>}
      </div>
      {action&&<form className="layout-name-form" onSubmit={event=>{event.preventDefault();applyAction()}}>
        {action==='remove'?<p>Remove <strong>{current.name}</strong>? Your tasks will stay.</p>:
          <label>Layout name<input autoFocus aria-label="Layout name" maxLength={80} value={name} onChange={event=>setName(event.target.value)}/></label>}
        <button type="button" onClick={()=>{setAction(undefined);fail('')}}>Keep editing</button>
        <button type="submit" className={action==='remove'?'danger':'add'}>{action==='remove'?'Remove layout':action==='copy'?'Create copy':'Rename layout'}</button>
      </form>}
      <div className="layout-workbench">
        <section className="layout-preview-panel" aria-label="Live layout preview">
          <div className="layout-panel-heading"><h3>Live preview</h3><span>{visible} of {current.tiles.length} cards</span></div>
          <div className="mini" data-compact={current.compact}>{preview.tiles.filter(t=>!t.hidden).map(t=>
            <button type="button" key={t.id} style={{gridColumn:'span '+t.width}} data-selected={expanded===t.id} data-dragging={moving===t.id} aria-label={'Edit card '+t.title}
              onClick={()=>{expand(t.id);cardInputs.current[t.id]?.focus();cardInputs.current[t.id]?.select()}}>
              <span>{t.title || 'Untitled'}</span>
            </button>)}</div>
          {!visible&&<p className="layout-preview-empty">Show a card to add it back to Home.</p>}
          <fieldset className="layout-density">
            <legend>Card spacing</legend>
            <div className="layout-density-choices">
              {[false,true].map(compact=><label key={String(compact)}>
                <input className="sr-only" type="radio" name={uid+'-density'} checked={current.compact===compact}
                  onChange={()=>update({...current,compact})}/>
                <span className="layout-density-swatch" data-compact={compact} aria-hidden="true"><i/><i/><i/><i/></span>
                <span>{compact?'Compact':'Comfortable'}</span>
              </label>)}
            </div>
          </fieldset>
        </section>
        <section className="layout-card-panel" aria-label="Customize cards" onDragLeave={event=>{
          const next=event.relatedTarget
          if(!(next instanceof Node)||!event.currentTarget.contains(next))markDrop(undefined)
        }}>
          <div className="layout-panel-heading"><h3>Cards</h3><span>Drag or use arrows</span></div>
          {current.tiles.map((t,i)=><div key={t.id} className="layout-card-edit" data-hidden={t.hidden} data-expanded={t.id===expanded}
            data-dragging={moving===t.id} data-drop-edge={drop?.row===t.id?drop.edge:undefined}
            onDragOver={event=>{
              if(!drag.current)return
              event.preventDefault()
              event.dataTransfer.dropEffect='move'
              const target=destination(event,t.id,i)
              markDrop(last=>last?.row===target?.row&&last?.edge===target?.edge?last:target)
            }}
            onDrop={event=>{
              if(!drag.current)return
              event.preventDefault()
              const target=destination(event,t.id,i)
              if(target)update(moveTile(current,drag.current.from,target.to))
              endDrag()
            }}>
            <div className="layout-row" data-hidden={t.hidden}>
              <span className="layout-drag-handle" draggable title={'Drag '+t.title} onDragStart={event=>{
                drag.current={id:t.id,from:i,layout:current}
                event.dataTransfer.effectAllowed='move'
                event.dataTransfer.setData('text/plain',t.id)
                const row=event.currentTarget.closest('.layout-row')
                if(row){
                  const bounds=row.getBoundingClientRect()
                  event.dataTransfer.setDragImage(row,event.clientX-bounds.left,event.clientY-bounds.top)
                }
                setMoving(t.id)
              }} onDragEnd={endDrag}>
                <GripVertical size={17} aria-hidden="true"/>
              </span>
              <input ref={el=>{if(el)cardInputs.current[t.id]=el;else delete cardInputs.current[t.id]}}
                aria-label={'Card name '+(i+1)} value={t.title} maxLength={45} onChange={e=>change(i,{title:e.target.value})}/>
              <button type="button" className="layout-width-toggle" aria-label={'Width of '+t.title}
                aria-expanded={expanded===t.id} aria-controls={uid+'-width-'+t.id}
                onClick={()=>expand(t.id===expanded?undefined:t.id)}>
                <span className="layout-width-meter" aria-hidden="true"><i style={{width:(t.width/12*100)+'%'}}/></span>
                <span className="layout-width-number">{t.width}/12</span><ChevronDown size={12} aria-hidden="true"/>
              </button>
              <div className="layout-card-tools">
                <button type="button" aria-label={'Move '+t.title+' up'} title="Move up" disabled={!i} onClick={()=>update(moveTile(current,i,i-1))}><ArrowUp size={16}/></button>
                <button type="button" aria-label={'Move '+t.title+' down'} title="Move down" disabled={i===current.tiles.length-1} onClick={()=>update(moveTile(current,i,i+1))}><ArrowDown size={16}/></button>
                <button type="button" aria-label={(t.hidden?'Show ':'Hide ')+t.title} title={t.hidden?'Show card':'Hide card'} onClick={()=>change(i,{hidden:!t.hidden})}>{t.hidden?<EyeOff size={17}/>:<Eye size={17}/>}</button>
              </div>
            </div>
            <fieldset className="layout-widths" id={uid+'-width-'+t.id} hidden={expanded!==t.id}>
              <legend>Card width</legend>
              <div className="layout-width-choices">
                {widths.map(width=><label key={width}>
                  <input className="sr-only" type="radio" name={uid+'-choice-'+t.id} checked={t.width===width}
                    aria-label={width+' of 12 columns'} onChange={()=>change(i,{width})}/>
                  <span className="layout-width-meter" aria-hidden="true"><i style={{width:(width/12*100)+'%'}}/></span>
                  <span>{width}</span>
                </label>)}
              </div>
            </fieldset>
          </div>)}
        </section>
      </div>
      {error&&<p role="alert">{error}</p>}
      <div className="layout-actions layout-footer"><button type="button" onClick={()=>{update(defaults(current.name));fail('')}}>Reset layout</button>
        {adjust&&<button type="button" className="control" onClick={()=>{
          if(!valid())return
          dialog.current?.close();adjust(draft)
        }}><Maximize2 size={14}/>Adjust Home</button>}
        <button type="button" className="ml-auto" onClick={()=>dialog.current?.close()}>Cancel</button>
        <button type="button" className="add" onClick={save}>Save layout</button>
      </div>
    </dialog>
  </>
}
