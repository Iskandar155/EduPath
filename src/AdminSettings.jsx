import {Settings,UserRound,Globe,LockKeyhole} from 'lucide-react';
import {useAuth} from './auth';
import {useEducationLanguage} from './useEducationLanguage';
import {PasswordPanel} from './StudentSettings';
import './admin-settings.css';

export default function AdminSettings(){
 const {user,token}=useAuth();
 const [language,setLanguage]=useEducationLanguage();
 const t=(bm,en)=>language==='bm'?bm:en;
 return <div className="admin-prefs" lang={language==='bm'?'ms':'en'}>
  <div className="epstudents">
   <header>
    <img src="/images/admin-settings-hero.webp" alt=""/>
    <h1><Settings/>{t('Tetapan','Admin')} <em>{t('Pentadbir','Settings')}</em></h1>
    <p>{t('Urus akaun pentadbir dan pilihan anda.','Manage your administrator account and preferences.')}</p>
   </header>
  </div>
  <PasswordPanel token={token} t={t} actionIcon={<LockKeyhole aria-hidden="true"/>}/>
  <section>
   <h2><UserRound/>{t('Akaun Pentadbir','Admin Account')}</h2>
   <div className="prefs-identity">
    <UserRound aria-hidden="true"/>
    <dl>
     <dt>{t('Nama','Name')}</dt><dd>{user.name||'—'}</dd>
     <dt>{t('E-mel','Email')}</dt><dd>{user.email||'—'}</dd>
     <dt>{t('Peranan','Role')}</dt><dd><LockKeyhole aria-hidden="true"/>{user.role==='ADMIN'?t('Pentadbir','Admin'):user.role}</dd>
    </dl>
   </div>
  </section>
  <section>
   <h2><Globe/>{t('Pilihan Bahasa','Language Preferences')}</h2>
   <div className="prefs-languages">
    <p id="prefs-language">{t('Pilih bahasa pilihan anda.','Choose your preferred language.')}</p>
    <div role="group" aria-labelledby="prefs-language">
     {['bm','en'].map(code=><label key={code}>
      <input type="radio" name="language" checked={language===code} value={code} onChange={()=>setLanguage(code)}/>
      {code==='bm'?'Bahasa Melayu':'English'}
     </label>)}
    </div>
   </div>
  </section>
 </div>;
}
