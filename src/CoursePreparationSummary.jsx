import { useRef } from 'react';
import { RequirementRule } from './EntryRequirements';
import { RequirementRecord } from './ProgrammeRequirementsViewer';
import { preparationEvidence } from './coursePreparation';
import { sourceBackedRequirements, requirementPresentationTree, identifiableConditions, hasDetailConditions, qualificationRouteName } from '../shared/courseRoadmapPresentation.js';
import './course-roadmap-presentation.css';

function SummaryTree({ tree, t }) {
  if (tree.type === 'DETAIL') return null; // Grouped below, never dropped from alternatives.
  if (!tree.children) return <RequirementRule rule={tree} compact t={t}/>;
  const title = tree.type === 'ALL' ? t('Semua perkara berikut', 'All of the following') : tree.type === 'ANY' ? t('Salah satu pilihan berikut', 'One of the following alternatives') : t(`Sekurang-kurangnya ${tree.count} perkara berikut`, `At least ${tree.count} of the following`);
  // Mixed alternatives stay complete; never turn a remaining leaf into a must.
  if (tree.type !== 'ALL' && hasDetailConditions(tree)) return <details className="course-condition-details" data-preparation-operator={tree.type}><summary>{title} · {t('lihat pilihan penuh', 'view complete alternatives')}</summary><RequirementRule rule={tree.original || tree} compact t={t}/></details>;
  const known = tree.children.filter(n => identifiableConditions(n)), other = tree.children.filter(n => !identifiableConditions(n));
  const compactGrades = !other.length && tree.children.length > 1 && tree.children.every(n => n.type === 'GRADE' && n.qualification === tree.children[0].qualification && n.minimum === tree.children[0].minimum);
  return <div className="requirement-rule" data-preparation-operator={tree.type}>
    <strong>{tree.label && `${tree.label}: `}{title}</strong>
    {compactGrades ? <RequirementRule rule={tree} compact t={t}/> : <ul>{known.map((n,i) => <li key={i}><SummaryTree tree={n} t={t}/></li>)}</ul>}
    {!!other.length && <details className="course-condition-details"><summary>{t(`Syarat tambahan (${other.length} bahagian) — turut terpakai`, `Additional conditions (${other.length} ${other.length === 1 ? 'section' : 'sections'}) — also apply`)}</summary>{other.map((n,i) => <div key={i}><RequirementRule rule={n.original || n} compact t={t}/></div>)}<p>{t('Rujuk syarat penuh di bawah untuk semua butiran.', 'See the full requirements below for all details.')}</p></details>}
  </div>;
}
export default function CoursePreparationSummary({ offering, provider, officialCode, t, routeAnchorPrefix }) {
  const full = useRef(null);
  const legacy = preparationEvidence(offering, provider, officialCode);
  const evidence = sourceBackedRequirements(offering, provider, officialCode).map(requirement => {
    const legacyTree = legacy.find(e => e.requirement === requirement)?.tree;
    // Legacy projection has no original payload for omitted leaves. Do not
    // present an incomplete alternative as its complete original condition.
    const tree = requirement.conditions?.rules ? requirementPresentationTree(requirement.conditions.rules)
      : legacyTree && !hasDetailConditions(legacyTree) ? legacyTree : { type: 'DETAIL' };
    return { requirement, tree };
  });
  const routes = [...new Set(evidence.map(e => e.requirement.qualificationRoute))];
  const showFull = () => { full.current.open = true; full.current.querySelector('summary').focus(); full.current.scrollIntoView({ block: 'nearest' }); };
  return <div className="course-preparation-summary" data-preparation-offering={offering.offeringId ?? offering.id}>
    <p>{t('Pilih satu laluan kelayakan untuk diteroka. Dalam laluan itu, semak syarat am dan khusus; jangan gabungkan syarat antara laluan. Gred prauniversiti bukan sasaran gred SPM.', 'Explore one qualification route at a time. Within that route, check general and specific conditions; do not combine conditions across routes. Pre-university grades are not SPM grade targets.')}</p>
    {!evidence.some(e => identifiableConditions(e.tree)) && <p data-preparation-unavailable>{t('Ringkasan berstruktur belum tersedia. Ini tidak bermaksud tiada syarat. Buka rujukan penuh dan bincang pilihan subjek dengan sekolah atau universiti.', 'A structured summary is unavailable. This does not mean there are no requirements. Open the full references and discuss subject choices with your school or university.')}</p>}
    {routes.map(route => {
      const records = evidence.filter(e => e.requirement.qualificationRoute === route);
      return <section key={route} id={routeAnchorPrefix ? `${routeAnchorPrefix}-${route}` : undefined} tabIndex={-1} data-preparation-route={route}>
        <h4>{qualificationRouteName(route, t)} · {t('Laluan alternatif', 'Alternative route')}</h4>
        {records.filter(e => identifiableConditions(e.tree)).map(({requirement:r, tree}) => <div key={r.id} className="course-condition-summary">
          <p className="journey-note">{r.scope === 'GENERAL' ? t('Syarat am', 'General conditions') : t('Syarat khusus', 'Specific conditions')} · {r.verificationStatus === 'VERIFIED' ? t('Rujukan disahkan dalam katalog; bukan pengesahan pengambilan semasa.', 'Reference verified in catalogue; not current-intake confirmation.') : t('Rujukan belum disahkan sepenuhnya; semak sumber rasmi.', 'Reference not fully verified; check the official source.')}</p>
          <SummaryTree tree={tree} t={t}/>
        </div>)}
        {records.some(e => !identifiableConditions(e.tree)) && <p className="journey-note">{t('Terdapat juga syarat berbentuk teks untuk laluan ini. Ia tidak ditafsir secara automatik; semak rujukan penuh sebelum merancang.', 'This route also has text-based conditions. They have not been automatically interpreted; check the full references before planning.')}</p>}
        <button type="button" className="course-reference-link" onClick={showFull}>{t('Buka semua syarat penuh', 'Open all full requirements')}</button>
      </section>;
    })}
    <details ref={full} className="requirements-full" data-course-full-requirements><summary>{t('Syarat penuh rasmi / rujukan', 'Full official / reference requirements')}</summary>{offering.requirements?.length ? offering.requirements.map(r => <section key={r.id}><h4>{qualificationRouteName(r.qualificationRoute, t)}</h4><RequirementRecord requirement={r} provider={provider} t={t}/></section>) : <p>{t('Syarat belum tersedia dalam snapshot ini.', 'Requirements are unavailable in this snapshot.')}</p>}</details>
  </div>;
}
