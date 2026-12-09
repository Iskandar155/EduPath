import {useEffect,useId,useRef} from 'react';
import {X} from 'lucide-react';

// Native modal dialogs provide inert background content and keyboard trapping.
export default function AccessibleDialog({title,closeLabel,onClose,children,className=''}) {
 const dialog=useRef(null),titleId=useId(),close=useRef(onClose);
 close.current=onClose;
 useEffect(()=>{const previous=document.activeElement,node=dialog.current,overflow=document.body.style.overflow;
  node.showModal();document.body.style.overflow='hidden';
  return()=>{node.close();document.body.style.overflow=overflow;if(previous?.isConnected)previous.focus();};
 },[]);
 function trapTab(event){
  if(event.key!=='Tab')return;
  const items=[...dialog.current.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]')].filter(el=>el.getClientRects().length);
  const first=items[0],last=items.at(-1);
  if(!items.length){event.preventDefault();return;}
  if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
  else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
 }
 return <dialog ref={dialog} className={'edupath-dialog '+className} aria-labelledby={titleId} onKeyDown={trapTab} onCancel={e=>{e.preventDefault();close.current();}}>
  <header><h2 id={titleId}>{title}</h2><button type="button" className="dialog-close" aria-label={closeLabel} onClick={onClose}><X size={20}/></button></header>
  {children}
 </dialog>;
}
