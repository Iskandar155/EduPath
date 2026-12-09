/** The original artwork includes the tagline. Both variants show the entire image. */
export default function Logo({ compact = false, className = '' }) {
  return <div className={`brand-logo ${compact ? 'brand-logo--compact' : 'brand-logo--full'} ${className}`}>
    <img src="/images/edupath-logo.jpg" alt="EduPath – Guiding Your Journey" width="1024" height="559" decoding="async" />
  </div>;
}
