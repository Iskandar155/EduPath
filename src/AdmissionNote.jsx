import {admissionLabel,bookNotes} from '../shared/planningText.js';

export function AdmissionNote({review,t}){
  const notes=bookNotes(review.reference,t);
  return <>
    <small>{admissionLabel(review,t)}</small>
    {notes.length>0&&<details>
      <summary>{t('Nota syarat dan sumber rasmi','Entry notes and official sources')}</summary>
      {notes.map(({label,url})=><p key={label}>{url?<a href={url} target="_blank" rel="noreferrer">{label}</a>:label}</p>)}
    </details>}
  </>;
}
