import {useState} from 'react';
import {Link} from 'react-router-dom';
import {Compass, Eye, EyeOff, GraduationCap, Lock, Mail, Phone, User, UserPlus} from 'lucide-react';
import {Button, LanguageSwitch} from './Interface';
import Logo from './Logo';
import {useEducationLanguage} from './useEducationLanguage';

function Field({name, label, icon: Icon, type = 'text', hint, bm, invalid, ...props}) {
  const [visible, setVisible] = useState(false);
  const id = 'auth-' + name;
  const action = visible ? (bm ? 'Sembunyikan' : 'Hide') : (bm ? 'Tunjukkan' : 'Show');
  return <div className="access-field">
    <label htmlFor={id}>{label}</label>
    <div className="access-input">
      <Icon aria-hidden="true" />
      <input id={id} name={name} type={visible ? 'text' : type} required={!props.readOnly}
        aria-describedby={hint ? id + '-hint' : undefined}
        aria-invalid={invalid || undefined} {...props} />
      {type === 'password' && <button type="button" aria-label={action + ' ' + label}
        aria-controls={id} onClick={() => setVisible(!visible)}>
        {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
      </button>}
      {props.readOnly && <Lock aria-hidden="true" />}
    </div>
    {hint && <small id={id + '-hint'}>{hint}</small>}
  </div>;
}

import {api,retryMessage} from './api';

// Keep the server authoritative. Translate known validation errors, never echo submitted values.
function feedback(error, t) {
  if(error.code==='GUARDIAN_INVALID'||error.fields?.guardian)return t(
    'Semak kebenaran penjaga dan tarikh lahir atau teruskan tanpa AI.',
    'Check guardian permission and date of birth, or continue without AI.');
  if (error.status === 429) return retryMessage(t, error.retryAfter);
  if (error === 'reset') return t(
    'Hubungi pentadbir sekolah untuk menetapkan semula kata laluan. Pemulihan melalui e-mel belum tersedia.',
    'Contact your school administrator to reset your password. Email recovery is not configured.');
  if (error.status === 401) return t('Alamat e-mel atau kata laluan tidak sah.', 'Invalid email address or password.');
  if (error.status === 403) return t('Akses ditolak. Sila hubungi pentadbir sekolah.', error.message);
  if (error.fields) {
    const messages = {
      dateOfBirth:t('Semak tarikh lahir.', 'Check your date of birth.'),
      name: t('Nama penuh mesti mengandungi 3 hingga 120 aksara.', 'Full name must contain 3 to 120 characters.'),
      phone: t('Nombor telefon mesti mengandungi 7 hingga 30 aksara.', 'Phone number must contain 7 to 30 characters.'),
      email: t('Masukkan alamat e-mel yang sah.', 'Enter a valid email address.'),
      password: t('Gunakan sekurang-kurangnya 8 aksara dan maksimum 72 bait UTF-8.', 'Use at least 8 characters and at most 72 UTF-8 bytes.'),
      confirmPassword: t('Kata laluan tidak sepadan.', 'Passwords do not match.'),
      acceptedTerms: t('Sila setuju dengan terma dan dasar privasi.', 'Please accept the terms and privacy policy.')
    };
    const known = Object.keys(error.fields).map(key => messages[key]).filter(Boolean);
    if (known.length) return known.join(' ');
  }
  return t('Permintaan tidak berjaya. Sila cuba lagi.', error.message);
}

function AccessArt({register, t}) {
  return <div className="access-story">
    <img className="access-scene" src={register ? '/images/study-map.webp' : '/images/campus-path.webp'}
      alt="" fetchPriority="high" />
    <div className="access-slogan">
      <div><Compass aria-hidden="true" /><span>{t('Teroka', 'Explore')} <em>{t('Masa Depan Anda', 'Your Future')}</em></span></div>
      <p>{register
        ? t('Mulakan perancangan pendidikan anda hari ini.', 'Start planning your education journey today.')
        : t('Rancang pendidikan dan terokai laluan yang sesuai untuk anda.', 'Plan your education and discover the right pathway for you.')}</p>
    </div>
  </div>;
}

import GuardianWorkerFields from './GuardianWorkerFields';
function GuardianSection({t,bm}) {
  const [minor,setMinor]=useState(false);
  const [policy,setPolicy]=useState(null);
  const [optIn,setOptIn]=useState(false);
  return <div className="access-guardian">
    <label className="access-consent"><input type="checkbox" checked={minor} onChange={event=>{
      const checked=event.target.checked;
      setMinor(checked);
      setOptIn(false);
      if(checked)api('/auth/guardian-policy').then(setPolicy).catch(()=>setPolicy({available:false}));
    }}/>{t('Saya berumur bawah 18 tahun','I am under 18')}</label>
    {minor&&<>
      <Field name="dateOfBirth" label={t('Tarikh lahir','Date of birth')} icon={User} type="date" bm={bm}/>
      <p><a href="/privacy/guardian" target="_blank" rel="noreferrer">{t('Notis privasi penjaga','Guardian privacy notice')}</a></p>
      {!policy?<p role="status">{t('Menyemak…','Checking…')}</p>:!policy.available?
        <p role="status">{t('Persetujuan AI penjaga tidak tersedia di sini. Pengesahan umur dan penerimaan terma bukan kebenaran AI. Anda masih boleh menggunakan katalog.',
          'Guardian AI consent is unavailable here. Confirming age and accepting the terms do not authorize AI. You can still browse the catalogue.')}</p>:<>
        <p>{policy.ollama?t('AI tempatan sahaja.','Local AI only.'):t('AI pilihan untuk umur','Optional AI for ages')+' '+policy.minimumAge+'–17.'} {t('Teruskan tanpa AI atau serahkan kepada ibu bapa atau penjaga sah.',
          'Continue without AI or hand over to your parent or legal guardian.')}</p>
        <label className="access-consent"><input type="checkbox" checked={optIn} onChange={e=>setOptIn(e.target.checked)}/>
          {t('Persetujuan penjaga untuk AI (pilihan)','Guardian consent for AI (optional)')}</label>
        {optIn&&<>
          <input type="hidden" name="guardianNotice" value={policy.notice}/>
          {policy.worker?<GuardianWorkerFields t={t}/>:<>
          <label className="access-consent"><input type="checkbox" required name="reviewedTogether"/>
            {policy.ollama?t('Saya ibu bapa atau penjaga sah. Kami telah membaca notis AI tempatan bersama.','I am the parent or legal guardian. We reviewed the local AI notice together.'):t('Saya ibu bapa atau penjaga sah. Kami telah membaca notis dan syarat DeepSeek bersama.',
              'I am the parent or legal guardian. We reviewed the notice and DeepSeek terms together.')}</label>
          <label className="access-consent"><input type="checkbox" required name={policy.ollama?'authorizeLocalRanking':'authorizeOverseasRanking'}/>
            {policy.ollama?t('Saya membenarkan AI pada komputer FYP menyusun pilihan berdasarkan bidang dan julat gred tanpa API luaran.','I authorize AI on the FYP computer to rank choices using interests and grade bands without an external API.'):t('Saya membenarkan DeepSeek di luar negara menyusun pilihan berdasarkan bidang, mod dan katalog tanpa gred atau identiti. Pelajar mesti bersetuju dan boleh menarik diri dalam Tetapan.',
              'I authorize overseas DeepSeek ranking using the field, mode and catalogue options, without grades or identity. The student must opt in and can withdraw in Settings.')}</label>
          <Field name="guardianCode" type="password" icon={Lock} bm={bm} autoComplete="off" maxLength={24}
            label={t('Kod sekali guna penjaga','One-time guardian code')}
            hint={t('Dapatkan daripada pengendali selepas pengesahan. Sah 10 minit.','Obtain from the operator after verification. Valid for 10 minutes.')}/>
          </>}
        </>}
      </>}
    </>}
  </div>;
}

export default function AuthScreen({register, authenticate, registrationProcessed}) {
  const [language] = useEducationLanguage();
  const bm = language === 'bm';
  const t = (malay, english) => bm ? malay : english;
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);
  const Symbol = register ? UserPlus : GraduationCap;
  async function submit(event) {
    event.preventDefault();
    if (sending) return;
    const form = event.currentTarget;
    const {email, password, name, phone, confirmPassword, acceptedTerms, remember,
      dateOfBirth,guardianCode,guardianNotice,reviewedTogether,authorizeOverseasRanking,authorizeLocalRanking,authorizeWorkerRanking} =
      Object.fromEntries(new FormData(form));
    const body = register
      ? {name, email, password, phone, confirmPassword, acceptedTerms: Boolean(acceptedTerms), role: 'STUDENT'}
      : {email, password};
    if(register&&dateOfBirth)body.dateOfBirth=dateOfBirth;
    if(register&&guardianNotice)body.guardian={notice:guardianNotice,...(guardianCode&&{code:guardianCode.trim().toLowerCase()}),
      reviewedTogether:Boolean(reviewedTogether),...(authorizeWorkerRanking?{authorizeWorkerRanking:true}:authorizeLocalRanking?{authorizeLocalRanking:true}:
        {authorizeOverseasRanking:Boolean(authorizeOverseasRanking)})};
    setSending(true);
    setError(null);
    try {
      await authenticate(body, Boolean(remember));
    } catch (failure) {
      setError(failure);
      const field = Object.keys(failure.fields || {})[0];
      if (field) form.elements.namedItem(field)?.focus();
    } finally {
      setSending(false);
    }
  }

  const field = name => ({name, bm, invalid: Boolean(error?.fields?.[name])});
  return <main className={'auth-page access' + (register ? ' access-register' : '')} lang={bm ? 'ms' : 'en'}>
    <div className="access-layout">
      <header className="access-toolbar"><Logo compact /><LanguageSwitch /></header>
      <AccessArt register={register} t={t} />
      <section className="access-panel" aria-labelledby="access-heading">
        <header>
          <span className="access-symbol"><Symbol aria-hidden="true" strokeWidth={2.3} /></span>
          <h1 id="access-heading">{register ? t('Cipta Akaun Anda', 'Create Your Account') : t('Selamat Kembali!', 'Welcome Back!')}</h1>
          <p>{register ? t('Daftar untuk memulakan perjalanan EduPath anda.', 'Sign up to start your EduPath journey.')
            : t('Log masuk ke akaun EduPath anda.', 'Sign in to your EduPath account.')}</p>
        </header>
        <form onSubmit={submit} aria-busy={sending} onInput={() => setError(null)}>
          {register && <Field {...field('name')} label={t('Nama Penuh', 'Full Name')} icon={User}
            autoComplete="name" placeholder={t('Masukkan nama penuh', 'Enter your full name')} />}
          <Field {...field('email')} label={t('Alamat E-mel', 'Email Address')} icon={Mail} type="email"
            autoComplete={register ? 'email' : 'username'} placeholder={t('Masukkan e-mel', 'Enter your email')} />
          {register && <div className="access-pair">
            <Field name="role" label={t('Peranan', 'Role')} icon={GraduationCap}
              value={t('Pelajar', 'Student')} readOnly hint={t('Untuk pelajar sahaja.', 'Student registration only.')} />
            <Field {...field('phone')} label={t('Nombor Telefon', 'Phone Number')} icon={Phone} type="tel"
              autoComplete="tel" placeholder={t('Nombor telefon', 'Phone number')} />
          </div>}
          <Field {...field('password')} label={t('Kata Laluan', 'Password')} icon={Lock} type="password"
            autoComplete={register ? 'new-password' : 'current-password'}
            placeholder={register ? t('Sekurang-kurangnya 8 aksara', 'At least 8 characters') : t('Masukkan kata laluan', 'Enter your password')} />
          {register && <Field {...field('confirmPassword')} label={t('Sahkan Kata Laluan', 'Confirm Password')}
            icon={Lock} type="password" autoComplete="new-password" placeholder={t('Masukkan sekali lagi', 'Confirm your password')} />}
          {register&&<GuardianSection t={t} bm={bm}/>}
          {register ? <div className="access-consent">
            <input type="checkbox" name="acceptedTerms" id="agree" required aria-labelledby="terms-copy" />
            <span id="terms-copy"><label htmlFor="agree">{t('Saya bersetuju dengan', 'I agree to the')}</label>{' '}
              <button type="button" onClick={() => window.alert(t(
                'EduPath menyediakan panduan pendidikan, bukan jaminan kemasukan. Bincangkan rancangan anda dengan kaunselor sekolah.',
                'EduPath provides educational guidance, not admission guarantees. Discuss your plan with a school counsellor.'
              ))}>{t('Terma Penggunaan', 'Terms of Use')}</button> {t('dan', 'and')}{' '}
              <button type="button" onClick={() => window.alert(t(
                'Profil, gred dan jawapan anda disimpan dalam pangkalan data projek dan boleh diakses oleh pentadbir yang dibenarkan. Hubungi pentadbir sekolah untuk akses atau pembetulan.',
                'Your profile, grades and answers are stored in the project database and accessible to authorized administrators. Contact your school administrator about access or correction.'
              ))}>{t('Dasar Privasi', 'Privacy Policy')}</button>
            </span>
          </div> : <div className="access-options">
            <label><input type="checkbox" name="remember" />{t('Ingat saya', 'Remember me')}</label>
            <button type="button" onClick={() => setError('reset')}>{t('Lupa kata laluan?', 'Forgot Password?')}</button>
          </div>}
          {!error && !register && registrationProcessed && <p role="status" className="access-feedback">{t('Permintaan pendaftaran diproses. Sila log masuk.', 'Registration request processed. Please sign in.')}</p>}
          {error && <p role="alert" className="access-feedback">{feedback(error, t)}</p>}
          <Button type="submit" className="access-submit" disabled={sending}>
            {sending ? t('Sila tunggu…', 'Please wait…') : register ? t('Daftar', 'Register') : t('Log Masuk', 'Login')}
          </Button>
        </form>
        <p className="access-link">{register ? t('Sudah ada akaun?', 'Already have an account?') : t('Belum ada akaun?', 'Don’t have an account?')}{' '}
          <Link to={register ? '/login' : '/register'}>{register ? t('Log Masuk', 'Login') : t('Daftar', 'Register')}</Link>
        </p>
      </section>
    </div>
  </main>;
}
