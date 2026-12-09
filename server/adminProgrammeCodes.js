// Admin presentation only: never copy a display fallback into stored identifiers.
const clean=value=>typeof value==='string'&&value.trim()&&!/^(?:CAT-|PRG\d+$|UNKNOWN$|N\/?A$|NOT ASSIGNED$|[-—]+$)/i.test(value.trim())?value.trim():null;
const level=value=>({Degree:'BACHELOR_DEGREE',Bachelor:'BACHELOR_DEGREE','Bachelor Degree':'BACHELOR_DEGREE',Diploma:'DIPLOMA',Foundation:'FOUNDATION'})[value]||value;
function officialSource(url,p){
 const domain={UiTM:'uitm.edu.my',UTHM:'uthm.edu.my',UTM:'utm.my',UPSI:'upsi.edu.my'}[p.university?.universityCode];
 try{const u=new URL(url);return !!domain&&u.protocol==='https:'&&!u.username&&!u.password&&(u.hostname===domain||u.hostname.endsWith('.'+domain));}catch{return false;}
}
export function adminProgrammeCode(p,programmes=[]){
 const stored=clean(p.officialCode);if(stored)return {displayOfficialCode:stored,officialCodeOrigin:'STORED',officialCodeReferenceId:null};
 // The existing reviewed duplicate map explicitly identifies the retained award.
 // No fuzzy name matching, code extraction from URLs, or inference from PRG/CAT.
 const review=p.catalogueMetadata?.catalogueReview;
 if(review?.classification==='DUPLICATE'&&review.archivedAt&&review.planHash&&officialSource(review.sourceUrl,p)){
  const retained=programmes.find(r=>r.id===review.retainedProgrammeId);
  if(retained&&retained.id!==p.id&&p.universityId!=null&&p.universityId===retained.universityId&&level(p.level)===level(retained.level)&&clean(retained.officialCode))return {displayOfficialCode:clean(retained.officialCode),officialCodeOrigin:'REVIEWED_DUPLICATE_MAPPING',officialCodeReferenceId:retained.id};
 }
 return {displayOfficialCode:null,officialCodeOrigin:'UNASSIGNED',officialCodeReferenceId:null};
}
export function adminProgrammeRows(programmes,{search='',status='',page=1,limit=10}={}){
 const text=search.toLowerCase();
 const rows=programmes.map(p=>({...p,...adminProgrammeCode(p,programmes)})).filter(p=>(!status||p.status===status)&&(!text||[p.displayOfficialCode,p.officialCode,p.programmeCode,p.name,p.fieldOfStudy,p.level].some(v=>String(v||'').toLowerCase().includes(text))));
 return {data:rows.slice((page-1)*limit,page*limit),total:rows.length};
}
