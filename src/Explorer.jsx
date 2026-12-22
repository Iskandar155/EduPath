import {BookOpen, School, Signpost, GraduationCap, Flag} from 'lucide-react';

// Original landscape, shared by the launch screen and journey map. No data marks.
export function Highlands(){
 return <svg className="highlands" viewBox="0 0 550 260" fill="none" aria-hidden="true" focusable="false">
  <circle cx="380" cy="107" r="77" fill="#ffce63"/>
  <g fill="#fff"><path d="M222 62q4-12 20-10 18-36 43 0 22-4 29 10ZM426 89q9-16 23-11 18-32 40 0 17-3 29 11Z"/></g>
  <path fill="#9bbfe6" d="M15 260 195 96l37 28 67-58 92 77 81-39 78 25v131Z"/>
  <path fill="#558bcb" d="m130 224 182-115 79 34 81-39 78 25v131H130Z"/>
  <path fill="#315f9d" d="M0 260Q136 122 245 155T550 109v151Z"/>
  <g transform="translate(285 78)">
   <path fill="#fff8e7" d="M7 52h176v53H7z"/><path fill="#22477f" d="M0 55l10-17h169l10 17Z"/>
   {Array.from({length:11},(_,i)=><path key={i} fill="#558bcb" d={`M${15+i*15} 63h8v16h-8z`}/>)}
   <path fill="#ffd372" d="M62 38h64v64H62Z"/><path d="M94 29V-19" stroke="#1a477d" strokeWidth="3"/>
   <path fill="#f56644" d="M95-19l32 7-32 9Z"/><path fill="#fff" stroke="#193d74" strokeWidth="4" d="m53 44 41-26 41 26Z"/>
   <path fill="#163c73" d="M82 98V72a12 12 0 0 1 24 0v26Z"/><path stroke="#fff" strokeWidth="8" d="M69 47v45m50-45v45"/>
  </g>
  <path fill="#26aba2" d="M9 260Q225 84 550 221v39Z"/>
  <path fill="#116e7e" d="M110 260Q300 205 550 148v112Z"/>
  <path fill="#ffefbc" d="M375 173c-145 26 95 13 57 48-20 18-94 21-98 39h-96c11-29 157-24 169-44 13-20-166-15-32-43Z"/>
  {[[189,211,1],[219,204,.66],[495,193,1.2],[522,188,.8],[278,244,.72]].map(([x,y,s])=><g key={x} transform={`translate(${x} ${y}) scale(${s})`}><path fill="#123d60" d="M-3 0v-30h6V0Z"/><path fill="#094863" d="M-19-15 0-86l19 71Z"/><path fill="#13958a" d="M0-86v71h-19Z"/></g>)}
  <path stroke="#2d68b8" strokeWidth="2.5" strokeDasharray="5 7" strokeLinecap="round" d="M26 182c80 0 124-94 77-89S81 169 187 60"/>
  <path fill="#224d94" d="m150 52 81-31-31 65-19-23-8 12-1-16Z"/><path fill="white" d="m150 52 81-31-59 38Zm31 11 50-42-31 65Z"/>
 </svg>;
}

const stops=[BookOpen,School,Signpost,GraduationCap,Flag];
export function Trail({t,interactive=false}){
 const labels=[t('Tingkatan 3','Form 3'),t('Tingkatan 4–5','Form 4–5'),t('Selepas SPM','Post-SPM'),t('Ijazah','Degree'),t('Kerjaya','Career')];
 return <ol className="trail" aria-label={t('Peringkat pendidikan','Education stages')}>
  {stops.map((Icon,i)=>{
   const label=<><span><Icon aria-hidden size={23}/></span>{labels[i]}</>;
   return <li key={i}>{interactive?<button type="button" onClick={e=>{
    const stage=e.currentTarget.closest('.unified-plan').querySelectorAll('.journey-stage')[i];
    stage.focus({preventScroll:true});stage.scrollIntoView({block:'start'});
   }}>{label}</button>:<div>{label}</div>}</li>;
  })}
 </ol>;
}
