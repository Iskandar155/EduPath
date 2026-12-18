import {isMalayRequirement,requirementBlocks} from './requirementBlocks.js';

export default function RequirementText({text,programme,structured,t}){
  const ms=isMalayRequirement(text);
  const label=ms?t('Teks syarat rasmi (Bahasa Melayu)','Official requirement text (Malay)'):
    t('Teks syarat rasmi (bahasa asal)','Official requirement text (original language)');
  const blocks=structured?[]:requirementBlocks(text,programme);
  const groups=[];
  for(const block of blocks){
    // The full original, including the repeated programme heading, is below.
    if(block.kind==='metadata')continue;
    if(block.kind==='item'&&groups.at(-1)?.kind==='item')groups.at(-1).lines.push(block.text);
    else groups.push({kind:block.kind,lines:[block.text]});
  }
  return <div className="ur-wording">
    <small>{label}</small>
    {groups.length>0&&<div className="ur-clauses" lang={ms?'ms':undefined}>
      {groups.map(({kind,lines},i)=>kind==='item'?
        <ul key={i} role="list">{lines.map((line,j)=><li key={j}>{line}</li>)}</ul>:
        <p key={i} className={'ur-clause-'+kind}>{lines[0]}</p>)}
    </div>}
    <details className="requirement-excerpt">
      <summary>{t('Teks sumber asal','Original Source Text')}</summary>
      <p lang={ms?'ms':undefined} className="course-preserve-lines">{text}</p>
    </details>
  </div>;
}
