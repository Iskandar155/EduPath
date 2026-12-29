import {useEffect,useState} from 'react';
import {useAuth} from './auth';
import {api} from './api';

// Never send a bearer header to a URL from profile data.
export default function ProfilePhoto({user,alt='',fallback=null}){
  const {token}=useAuth();
  const [picture,setPicture]=useState(null);
  const {id,avatar}=user;
  useEffect(()=>{
    if(!avatar||!token||!Number.isSafeInteger(id))return;
    let active=true,url;
    api('/profile-photos/'+id,{token}).then(blob=>{
      if(active && blob.type==='image/webp'){
        url=URL.createObjectURL(blob);
        setPicture({id,avatar,url});
      }
    }).catch(()=>{if(active)setPicture(null);});
    return ()=>{active=false;if(url)URL.revokeObjectURL(url);};
  },[id,avatar,token]);
  return picture && picture.id===id && picture.avatar===avatar
    ? <img className="avatar" src={picture.url} alt={alt}/> : fallback;
}
