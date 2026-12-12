import {historyOutsideScope,scopeName} from '../shared/studentScope.js';
// Display formatting only. Official database values and history are never changed.
export function dashboardProgrammeTitle(value='') {
  if(value!==value.toUpperCase())return value;
  const acronyms=new Set(['AI','IT','ICT','TESL','TESOL','SPM','STPM','TVET','UTM','UTHM','UPSI','II','III','IV']);
  return value.replace(/[\p{L}\p{N}]+/gu,word=>word==='UITM'?'UiTM':acronyms.has(word)||/\d/.test(word)?word:word[0]+word.slice(1).toLowerCase());
}

export function unifiedTitle(snapshot,language='en'){
  return (language==='bm'?'Peta Laluan Pendidikan':'Education Roadmap')+' · '+scopeName(snapshot.selection.field,language);
}
export function dashboardRecommendation(item,language='en') {
  if(item.decisionTrace?.unifiedRoadmap)return {id:item.id,createdAt:item.createdAt,href:'/student/roadmap/'+item.id,
    outsideCurrentScope:historyOutsideScope(item),title:unifiedTitle(item.decisionTrace.unifiedRoadmap,language)};
  const snapshot=item.decisionTrace?.roadmapSnapshot;
  const plan=snapshot?.recommended?.degrees?.length||snapshot?.recommended?.postSpm?.length?snapshot.recommended:snapshot?.interest||snapshot?.recommended;
  // New roadmaps contain their own immutable programme choices; do not substitute
  // an edited live catalogue row for a historical snapshot.
  const p=item.decisionTrace?.courseRoadmap?.programme||(snapshot?(plan?.degrees?.[0]||plan?.postSpm?.[0]):(item.decisionTrace?.catalogueSnapshot?.programme||item.programme));
  return {id:item.id,outsideCurrentScope:historyOutsideScope(item),title:dashboardProgrammeTitle(p?.name||''),university:p?.providerName||p?.university?.name||'',createdAt:item.createdAt,
    href:snapshot?`/student/roadmap?plan=${item.id}`:`/student/roadmap/${item.id}`};
}
