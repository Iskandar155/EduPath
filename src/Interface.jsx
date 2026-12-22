import {forwardRef} from 'react';
import {Sparkles} from 'lucide-react';
import {useEducationLanguage} from './useEducationLanguage';

export function LanguageSwitch() {
  const [language, setLanguage] = useEducationLanguage();
  return <div className="language-switch" role="group" aria-label="Language / Bahasa">
    {['bm', 'en'].map(code => <button key={code} type="button"
      aria-pressed={language === code} onClick={() => setLanguage(code)}>
      {code.toUpperCase()}
    </button>)}
  </div>;
}

export function Button({variant = 'primary', type = 'button', className = '', ...props}) {
  return <button type={type} className={`button ${variant} ${className}`} {...props} />;
}

export const IconButton = forwardRef(function IconButton({title, className = '', ...props}, ref) {
  return <button ref={ref} type="button" title={title} aria-label={title}
    className={`icon-button ${className}`} {...props} />;
});

export function PageHeader({title, subtitle, action, crumbs}) {
  return <div className="page-header">
    <div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>
    <div className="header-side">{crumbs && <div className="crumbs">{crumbs}</div>}{action}</div>
  </div>;
}

export function Badge({children, status}) {
  const kind = (status || children || '').toString().toLowerCase();
  const tone = kind.includes('inactive') || kind.includes('scheduled') ? 'red'
    : kind.includes('degree') ? 'purple' : kind.includes('diploma') ? 'amber' : 'green';
  return <span className={`badge ${tone}`}>{children}</span>;
}

export function EmptyState({title, text, action}) {
  return <div className="empty-state">
    <Sparkles size={32} aria-hidden="true" /><h3>{title}</h3><p>{text}</p>{action}
  </div>;
}
