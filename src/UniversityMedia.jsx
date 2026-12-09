import {useState} from 'react';
import {ExternalLink} from 'lucide-react';
import {universityAsset} from './universityAssets.js';
import './university-media.css';

export function UniversityLogo({code,large=false,compact=false}) {
  const asset=universityAsset(code),[failed,setFailed]=useState('');
  return <span className={`university-logo ${large?'university-logo--large':''} ${compact?'university-logo--compact':''}`}>
    {asset&&failed!==asset.logo?<img src={asset.logo} alt={`${asset.code} logo`} decoding="async" onError={()=>setFailed(asset.logo)}/>:<span>{code||'—'}</span>}
  </span>;
}

export function UniversityCampus({code,t=(bm,en)=>en}) {
  const asset=universityAsset(code),[failed,setFailed]=useState('');
  if(!asset)return null;
  const caption=t(asset.caption.bm,asset.caption.en);
  const alt=asset.alt?t(asset.alt.bm,asset.alt.en):caption;
  const framing={objectPosition:asset.campusPosition,aspectRatio:asset.campusAspectRatio};
  return <figure className="university-campus">
    {failed===asset.campus?<p role="status">{t('Foto kampus tidak dapat dimuatkan.','Campus photograph could not be loaded.')}</p>:<picture><source type="image/webp" srcSet={`${asset.campus.replace('.jpg','-640.webp')} 640w, ${asset.campus.replace('.jpg','-1280.webp')} 1280w`} sizes="(max-width:960px) 90vw, 40vw"/><img src={asset.campus} alt={alt} style={framing} decoding="async" onError={()=>setFailed(asset.campus)}/></picture>}
    <figcaption>{caption}{asset.campusSourceType==='USER_PROVIDED'?<small style={{display:'block'}}>{t('Foto dibekalkan oleh pengguna','Photo supplied by the user')}</small>:<a href={asset.campusPage} target="_blank" rel="noopener noreferrer">{t('Foto: sumber rasmi','Photo: official source')} <ExternalLink size={12}/></a>}</figcaption>
  </figure>;
}

export function UniversityWebsite({code,t=(bm,en)=>en}) {
  const asset=universityAsset(code);
  if(!asset)return <p>{t('Pautan rasmi tidak tersedia.','Official link unavailable.')}</p>;
  return <div className="university-website-card">
    <UniversityLogo code={code} large/>
    <div><h3>{asset.name}</h3><p>{t('Rujuk laman universiti untuk maklumat terkini tentang kampus, pengajian dan permohonan.','Visit the university website for current campus, study and application information.')}</p>
      <a className="button outline" href={asset.website} target="_blank" rel="noopener noreferrer">{t('Buka laman rasmi','Visit official website')} <ExternalLink size={16}/></a>
      <small>{new URL(asset.website).hostname} · {t('Dibuka dalam tab baharu','Opens in a new tab')}</small>
    </div>
  </div>;
}
