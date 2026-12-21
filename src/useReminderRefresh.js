import {useEffect} from 'react';

export const refreshEvent='edupath-reminder-change';
export function useRefresh(load){
  useEffect(()=>{
    const reload=()=>{if(!document.hidden)load();};
    reload();
    const timer=setInterval(reload,30000);
    document.addEventListener('visibilitychange',reload);
    window.addEventListener('online',reload);
    window.addEventListener('focus',reload);
    window.addEventListener(refreshEvent,reload);
    return ()=>{
      clearInterval(timer);
      document.removeEventListener('visibilitychange',reload);
      window.removeEventListener('online',reload);
      window.removeEventListener('focus',reload);
      window.removeEventListener(refreshEvent,reload);
    };
  },[load]);
}
