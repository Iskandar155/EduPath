// IndexedDB serializes read-write transactions across tabs, including on
// local HTTP origins without Web Locks. Store only a per-owner numeric cursor.
export function claimToasts(userId,after,notes){
  if(!notes.length)return Promise.resolve([]);
  const latest=notes[0].id;
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('edupath-toast',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('cursor');
    request.onerror=reject;
    request.onsuccess=()=>{
      const db=request.result;
      const tx=db.transaction('cursor','readwrite');
      db.close();
      const store=tx.objectStore('cursor');
      const read=store.get(userId);
      let claimed=[];
      read.onsuccess=()=>{
        const previous=Math.max(read.result||0,after);
        claimed=notes.filter(n=>n.id>previous&&!n.readAt).reverse().map(n=>n.id);
        if(latest>previous)store.put(latest,userId);
      };
      tx.oncomplete=()=>resolve(claimed);
      tx.onabort=reject;
    };
  });
}
