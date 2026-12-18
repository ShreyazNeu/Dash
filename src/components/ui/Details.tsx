import {useId} from 'react'
const colors=['#6ce6bc','#77baff','#be9afa','#f9b25d','#fd838f','#a5b1c6']
export function Details({item,categories}:{item?:{category?:string;color?:string};categories:string[]}){
  const id=useId()
  return <div className="pair">
    <label>Category<input name="category" list={id} defaultValue={item?.category} placeholder="Choose or create"/>
      <datalist id={id}>{categories.map(c=><option key={c} value={c}/>)}</datalist>
    </label>
    <fieldset><legend>Color</legend><div className="swatches">
      {colors.map((c,i)=><label key={c} title={['Mint','Blue','Violet','Amber','Rose','Slate'][i]}>
        <input type="radio" name="color" value={c} aria-label={['Mint','Blue','Violet','Amber','Rose','Slate'][i]} defaultChecked={(item?.color??colors[0])===c} style={{background:c}}/>
      </label>)}
    </div></fieldset>
  </div>
}
