// Decorative shapes only: no text, student data or embedded reference screenshots.
export function HeaderWave() {
  return <svg className="header-wave" viewBox="0 0 640 90" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="swell" x1="0" x2="1" y1="1" y2="0">
        <stop stopColor="#0a4596" stopOpacity="0" />
        <stop offset=".55" stopColor="#1083de" />
        <stop offset=".73" stopColor="#39cdff" />
        <stop offset="1" stopColor="#1166b9" stopOpacity="0" />
      </linearGradient>
    </defs>
    <path fill="#06478c" opacity=".5" d="M40 90C237 44 273 130 466 0H620Q489 93 271 90Z" />
    <path fill="url(#swell)" d="M0 90C143 21 233 104 380 0H495C247 147 210 42 0 90" />
    <path stroke="#65eaff" strokeOpacity=".34" fill="none" d="M65 78C227 47 274 87 448 0" />
  </svg>;
}

export function TrailSign() {
  return <svg className="trail-sign" aria-hidden="true" viewBox="0 0 270 192" preserveAspectRatio="xMidYMax slice">
    <defs>
      <linearGradient id="skyline" x2="0" y2="1">
        <stop stopColor="#0558a8" stopOpacity="0" />
        <stop offset="1" stopColor="#26d5f5" />
      </linearGradient>
      <linearGradient id="ridge" x2=".15" y2="1">
        <stop stopColor="#10adbf" /><stop offset=".9" stopColor="#062d59" />
      </linearGradient>
      <linearGradient id="wood" x2="0" y2="1">
        <stop stopColor="#ffe595" /><stop offset=".45" stopColor="#ffb555" /><stop offset="1" stopColor="#ca6732" />
      </linearGradient>
      <path id="blade" d="M0 0Q11-12 14-46Q-3-30 0 0" />
    </defs>
    <path fill="url(#skyline)" d="M0 0H270V192H0Z" />
    <path d="M0 64C91 121 125 17 270 5V192H0" fill="url(#skyline)" />
    <path d="M0 114Q35 87 92 110T205 79Q246 44 270 64V192H0" fill="#12599b"/>
    <path d="M0 91Q42 130 128 115T270 84V192H0" fill="url(#ridge)" />
    <path d="M0 104Q58 90 130 137T270 112V192H0" fill="#074879" />
    <path d="M0 152Q67 121 119 150Q156 150 195 130Q255 105 270 114V192H0" fill="#072c55"/>
    <path d="M0 148Q65 135 169 167T270 152V192H0" fill="url(#ridge)" />
    <path d="M-7 152Q62 125 179 173Q72 142 0 167" fill="#87d752" />
    <path d="M178 183C128 151 105 170 121 155C96 167 122 172 142 192H198" fill="#ffda70"/>
    <g transform="translate(199 39) rotate(-4)" stroke="#512d27" strokeLinejoin="round" strokeWidth="2">
      <rect x="-6" y="0" width="13" height="133" rx="3" fill="#a35a35" />
      <path d="M-3 1V127" stroke="#ffb357" />
      <g fill="url(#wood)">
        <path d="M-41 16L22 11L38 22L22 34L-41 39Z" />
        <path d="M-47 57L-31 45L34 50V72L-31 68Z" />
      </g>
      <path d="M-36 19L22 14M-31 48L31 53" stroke="#fff4af" />
      <circle cy="25" r="1.8" /><circle cy="58" r="1.8" />
    </g>
    <g fill="#23a987">
      <use href="#blade" transform="translate(17 200) rotate(-36) scale(1.7)"/>
      <use href="#blade" transform="translate(31 196) rotate(20) scale(1.2)"/>
      <use href="#blade" transform="translate(240 197) rotate(-52)"/>
      <use href="#blade" transform="translate(253 190) scale(1.5)"/>
    </g>
    <g fill="#94d935">
      <use href="#blade" transform="translate(12 194) rotate(-5) scale(1.25)"/>
      <use href="#blade" transform="translate(22 193) rotate(42)"/>
      <use href="#blade" transform="translate(243 194) rotate(-19) scale(.8)"/>
    </g>
  </svg>;
}
