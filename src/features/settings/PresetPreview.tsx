import './presetPreview.css'

type PresetId='paper'|'slate'|'dusk'
type PreviewMotion='Off'|'Subtle'|'Balanced'

const series=[22,13,28,20,35,27,40] as const
const line='M 8 40 L 27 24 L 45 32 L 64 18 L 82 23 L 101 12 L 120 17'
const area='M 8 43 C 19 42 22 30 32 29 S 45 39 54 32 S 67 18 76 24 S 88 28 97 19 S 111 15 120 8'

function PreviewChart({id}:{id:PresetId}){
  return <svg className="preset-preview__chart" viewBox="0 0 128 56" focusable="false">
    <path className="preset-preview__grid" d="M 5 13 H 123 M 5 30 H 123 M 5 47 H 123" fill="none"/>
    <g className="preset-preview__series">
      {id==='paper'?series.map((height,index)=>
        <rect key={index} x={8+index*17} y={47-height} width="9" height={height} rx="2.5" opacity={index===6?1:.54}/>
      ):id==='slate'?<>
        <path className="preset-preview__line" d={line}/>
        <circle cx="120" cy="17" r="3"/>
      </>:<>
        <path d={area+' L 120 47 H 8 Z'} opacity=".24"/>
        <path className="preset-preview__line" d={area}/>
      </>}
    </g>
  </svg>
}

function PreviewDial({id}:{id:PresetId}){
  return <svg className="preset-preview__dial" viewBox="0 0 48 48" focusable="false">
    {id==='slate'?<>
      <path className="preset-preview__dial-track" d="M 8 35 A 20 20 0 1 1 40 35"/>
      <path className="preset-preview__dial-value" d="M 8 35 A 20 20 0 1 1 40 35" pathLength="100" strokeDasharray="68 100"/>
    </>:<>
      <circle className="preset-preview__dial-track" cx="24" cy="24" r="16"/>
      <circle className="preset-preview__dial-value" cx="24" cy="24" r="16" pathLength="100"
        strokeDasharray={id==='dusk'?'10 6 10 6 10 6 10 6 10 36':'70 100'} transform="rotate(-90 24 24)"/>
    </>}
    <rect x="18.5" y="22.5" width="11" height="3" rx="1.5" fill="currentColor"/>
  </svg>
}

/** Decorative illustration; the surrounding tile provides the preview's name and controls. */
export function PresetPreview({id,motion}:{id:PresetId;motion:PreviewMotion}){
  return <span className="preset-preview" aria-hidden="true" data-preset={id} data-texture={id==='paper'?'Fibers':id==='slate'?'Circuit':'Satin'} data-preview-motion={motion}>
    <span className="preset-preview__rail">
      <span className="preset-preview__brand"><i/></span>
      <span className="preset-preview__nav"><i/><i/><i/></span>
      <span className="preset-preview__rail-bottom"><i/></span>
    </span>
    <span className="preset-preview__workspace">
      <span className="preset-preview__toolbar">
        <span className="preset-preview__search"><i/></span>
        <span className="preset-preview__cta"><i/></span>
      </span>
      <span className="preset-preview__heading"><i/><i/></span>
      <span className="preset-preview__cards">
        <span className="preset-preview__card"><i/><PreviewChart id={id}/></span>
        <span className="preset-preview__card"><i/><PreviewDial id={id}/></span>
      </span>
      <span className="preset-preview__summary"><i/><i/><i/></span>
    </span>
  </span>
}
