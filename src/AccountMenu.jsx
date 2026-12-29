import {useEffect,useId,useRef,useState} from 'react';
import {NavLink,useLocation} from 'react-router-dom';
import {ChevronDown,LogOut,Settings,UserCircle2} from 'lucide-react';
import {useEducationLanguage} from './useEducationLanguage';
import './account-menu.css';
import ProfilePhoto from './ProfilePhoto';

// These are existing routes. There is intentionally no invented Admin Profile page.
export function accountMenuItems(role) {
 return role==='ADMIN'
  ? [{href:'/admin/settings',label:['Tetapan','Settings'],icon:Settings}]
  : [{href:'/student/profile',label:['Profil Saya','My Profile'],icon:UserCircle2},{href:'/student/settings',label:['Tetapan','Settings'],icon:Settings}];
}

export default function AccountMenu({user,onLogout,role=user?.role||'STUDENT'}) {
 const [open,setOpen]=useState(false),[language]=useEducationLanguage();
 const t=(bm,en)=>language==='bm'?bm:en;
 const root=useRef(null),trigger=useRef(null),menu=useRef(null),initialFocus=useRef(0);
 const id=useId(),location=useLocation();
 const isAdmin=role==='ADMIN';
 const name=user?.name?.trim()||(isAdmin?t('Pentadbir','Administrator'):t('Pelajar','Student'));
 const formClass=isAdmin?t('Pentadbir Sistem','System Admin'):(user?.studentProfile?.formClass||t('Pelajar','Student'));
 useEffect(()=>{setOpen(false);},[location.pathname,location.search,location.hash]);
 useEffect(()=>{
  if(!open)return;
  const items=menu.current?.querySelectorAll('[role="menuitem"]');
  items?.[initialFocus.current===-1?items.length-1:0]?.focus();
  const outside=e=>{if(!root.current?.contains(e.target))setOpen(false);};
  document.addEventListener('pointerdown',outside);
  document.addEventListener('focusin',outside);
  return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('focusin',outside);};
 },[open]);
 function close(restoreFocus=false){setOpen(false);if(restoreFocus)trigger.current?.focus();}
 function openAt(index){initialFocus.current=index;setOpen(true);}
 function keyDown(e){
  if(e.key===' '&&open&&e.target.matches('a[role="menuitem"]')){e.preventDefault();e.target.click();return;}
  if(e.key==='Escape'&&open){e.preventDefault();e.stopPropagation();close(true);return;}
  if(e.key==='Tab'&&open){close(true);return;} // Native Tab continues outside; never trap focus.
  if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
  e.preventDefault();
  const last=e.key==='ArrowUp'||e.key==='End';
  if(!open){openAt(last?-1:0);return;}
  const items=[...menu.current.querySelectorAll('[role="menuitem"]')];
  const current=items.indexOf(document.activeElement);
  const index=e.key==='Home'?0:e.key==='End'?items.length-1:(current+(e.key==='ArrowDown'?1:-1)+items.length)%items.length;
  items[index]?.focus();
 }
 return <div className="account" ref={root} onKeyDown={keyDown}>
  <button ref={trigger} id={`${id}-trigger`} type="button" className="profile-menu account-trigger" aria-label={`${t('Menu akaun','Account menu')}: ${name}, ${formClass}`} aria-haspopup="menu" aria-expanded={open} aria-controls={open?`${id}-menu`:undefined} onClick={()=>{initialFocus.current=0;setOpen(v=>!v);}}>
   <ProfilePhoto user={user||{}} fallback={<span className="avatar account-placeholder" aria-hidden="true"><UserCircle2 size={30}/></span>}/>
   <span className="account-identity"><strong>{name}</strong><small>{formClass}</small></span>
   <ChevronDown size={18} className={`account-chevron${open?' is-open':''}`} aria-hidden="true"/>
  </button>
  {open&&<div ref={menu} id={`${id}-menu`} className="account-dropdown" role="menu" aria-labelledby={`${id}-trigger`}>
   {accountMenuItems(role).map(({href,label,icon:Icon})=><NavLink key={href} role="menuitem" tabIndex={-1} to={href} onClick={()=>close(true)}><Icon size={18} aria-hidden="true"/>{t(...label)}</NavLink>)}
   <button role="menuitem" tabIndex={-1} type="button" className="account-logout" onClick={()=>{close();onLogout();}}><LogOut size={18} aria-hidden="true"/>{t('Log Keluar','Logout')}</button>
  </div>}
 </div>;
}
