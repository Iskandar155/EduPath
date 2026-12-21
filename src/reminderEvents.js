export const refreshEvent='edupath-reminder-change';

// Only an invalidation signal crosses tabs. Each tab reloads with its own token.
const channel=globalThis.window?.BroadcastChannel?new BroadcastChannel(refreshEvent):null;
const refreshHere=()=>window.dispatchEvent(new Event(refreshEvent));
if(channel)channel.onmessage=refreshHere;
if(import.meta.hot)import.meta.hot.dispose(()=>channel?.close());

export function refreshReminders(){
  refreshHere();
  channel?.postMessage('refresh');
}
