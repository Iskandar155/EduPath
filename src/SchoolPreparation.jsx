import {preparationGroups} from '../shared/schoolPreparation.js';
import {scopeName} from '../shared/studentScope.js';

function Chips({values}){
  return <ul>{values.map(value=><li key={value}>{value}</li>)}</ul>;
}

export default function SchoolPreparation({snapshot,t}){
  const {core,relevant,other,practice}=preparationGroups(snapshot,t);
  const field=scopeName(snapshot.selection.field,t('bm','en'));
  return <div className="ur-school">
    <p>{t('Bandingkan pilihan ini dengan pakej Tingkatan 4. Semak semula sasaran SPM di Tingkatan 5.',
      'Compare these options with Form 4 packages. Revisit your SPM goals in Form 5.')}</p>
    <div className="ur-core">
      <h4>{t('Subjek teras','Core subjects')}</h4>
      {core.length?<Chips values={core}/>:<small>{t('Semak subjek teras dengan guru.','Check core subjects with your teacher.')}</small>}
    </div>
    <div className="ur-relevant">
      <h4>{t('Pilihan subjek berkaitan','Relevant subject options')} · {field}</h4>
      {relevant.length?<Chips values={relevant}/>:<small>{t('Tiada pilihan khusus direkodkan.','No field-specific options recorded.')}</small>}
    </div>
    {practice.length>0&&<p>{t('Berdasarkan gred Tingkatan 3 yang lebih rendah, lebihkan latihan: ',
      'Based on your comparatively lower Form 3 grades, practise: ')}{practice.map(g=>g.name+' ('+g.grade+')').join(', ')}.</p>}
    {other.length>0&&<details><summary>{t('Lihat pilihan subjek lain','View other subject options')} ({other.length})</summary>
      <Chips values={other}/></details>}
    <small>{t('Panduan sahaja, bukan pakej wajib. Semak pilihan sekolah dengan guru dan syarat setiap program.',
      'Guidance only, not a required package. Check availability with your teacher and review each programme separately.')}</small>
  </div>;
}
