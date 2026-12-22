import {useState} from 'react';
// Reuse each stage's original contents; only comparison changes disclosure.
export default function JourneyStage({compact=false,step,title,layer,children}) {
 const [open,setOpen]=useState(false);
 if(!compact)return <section tabIndex={-1} className="journey-stage" data-layer={layer}><span className="journey-step">{step}</span><h3>{title}</h3>{children}</section>;
 return <details className="journey-stage compare-stage" data-layer={layer} open={open} onToggle={e=>setOpen(e.currentTarget.open)}><summary><span className="journey-step">{step}</span><span>{title}</span></summary>{open&&<div className="compare-stage-content">{children}</div>}</details>;
}
