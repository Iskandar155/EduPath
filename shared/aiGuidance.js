// Never display model prose. Explanations are reconstructed from the saved,
// validated reason and the application's own catalogue and grade facts.
export function aiGuidance(item,t){
  const r=item.aiReason;
  if(!r)return '';
  if(r.subject)return t('Pertimbangkan persediaan dalam ','Consider your preparation in ')+r.subject+' ('+r.grade+').';
  if(r.type==='EVIDENCE')return t('Sebahagian syarat bersumber. Semak syarat penuh.',
    'Some conditions have source evidence. Check the full requirements.');
  if(item.routeOnly)return t('Laluan umum untuk meneroka bidang ini.','A general route to explore this field.');
  return t('Sejajar dengan bidang minat yang dipilih.','Aligned with your chosen field of interest.');
}
