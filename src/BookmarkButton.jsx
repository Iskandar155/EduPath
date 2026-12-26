import {useEffect,useState} from 'react';
import {Heart} from 'lucide-react';
import {api} from './api';
import {useAuth} from './auth';
import './favorites.css';

export const courseKey=id=>String(id).startsWith('programme-')?String(id):'offering-'+id;

export function useBookmarks(){
 const {token}=useAuth();
 const [items,setItems]=useState(null),[pending,setPending]=useState(''),[error,setError]=useState(false);
 const [revision,setRevision]=useState(0);
 const refresh=()=>setRevision(n=>n+1);
 useEffect(()=>{
  let active=true;
  setError(false);
  api('/student/bookmarks',{token}).then(r=>{if(active)setItems(r.bookmarks);})
   .catch(()=>{if(active)setError(true);});
  return ()=>{active=false;};
 },[token,revision]);
 async function toggle(key){
  if(pending||!items)return;
  const saved=items.some(i=>i.key===key);
  setPending(key);setError(false);
  try{
   await api('/student/bookmarks/'+encodeURIComponent(key),{token,method:saved?'DELETE':'PUT'});
   setItems(list=>saved?list.filter(i=>i.key!==key):[...list,{key}]);
  }catch{setError(true);}
  finally{setPending('');}
 }
 return {items,pending,error,refresh,toggle};
}

export function BookmarkButton({store,target,t}){
 const saved=store.items?.some(b=>b.key===target);
 const label=store.error?t('Cuba lagi','Retry'):saved?t('Buang daripada kegemaran','Remove from favorites'):t('Tambah kegemaran','Add to favorites');
 return <button type="button" className="fav-toggle" title={label} aria-label={label} aria-pressed={!!saved}
   disabled={!!store.pending||(!store.items&&!store.error)} onClick={()=>store.error?store.refresh():store.toggle(target)}>
   {store.error?'!':<Heart aria-hidden fill={saved?'currentColor':'none'}/>}
 </button>;
}
