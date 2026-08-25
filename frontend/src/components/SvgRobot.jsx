import './SvgRobot.css'

/**
 * Mascotte robot d'AgriScan : un petit robot vert avec une antenne-feuille.
 * Props :
 *  - marche  : animation de "marche" pendant les déplacements sur la page
 *  - touched : sourire élargi au survol
 *  - width   : largeur en px
 */
export default function SvgRobot({ marche = false, touched = false, width = 88 }) {
  return (
    <svg
      className={`svg-robot ${marche ? 'walk' : 'float'}`}
      width={width} height={width} viewBox="0 0 120 120" fill="none"
      xmlns="http://www.w3.org/2000/svg" aria-hidden="true">

      {/* Antenne + feuille */}
      <line x1="60" y1="30" x2="60" y2="20" stroke="#15803d" strokeWidth="3" strokeLinecap="round" />
      <g className="antenna-leaf">
        <path d="M60 18 C66 8, 78 10, 76 20 C74 26, 64 26, 60 18 Z" fill="#22c55e" />
        <path d="M61 18 C66 14, 71 14, 75 17" stroke="#15803d" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      </g>

      {/* Corps */}
      <rect x="34" y="70" width="52" height="34" rx="14" fill="#16a34a" />
      <rect x="34" y="70" width="52" height="34" rx="14" fill="url(#bodyShine)" opacity="0.25" />

      {/* Tête */}
      <rect x="26" y="32" width="68" height="46" rx="18" fill="#22c55e" />
      <rect x="26" y="32" width="68" height="46" rx="18" fill="url(#headShine)" opacity="0.3" />

      {/* Visage (écran) */}
      <rect x="36" y="42" width="48" height="28" rx="12" fill="#0f3d24" />

      {/* Yeux */}
      <circle className="eye" cx="50" cy="56" r="5" fill="#7CFFB2" />
      <circle className="eye" cx="70" cy="56" r="5" fill="#7CFFB2" />

      {/* Sourire */}
      <path
        d={touched ? "M48 63 Q60 73 72 63" : "M50 64 Q60 70 70 64"}
        stroke="#7CFFB2" strokeWidth="2.5" fill="none" strokeLinecap="round" />

      {/* Oreilles / boutons latéraux */}
      <circle cx="24" cy="55" r="5" fill="#15803d" />
      <circle cx="96" cy="55" r="5" fill="#15803d" />

      {/* Bras */}
      <rect x="22" y="74" width="10" height="22" rx="5" fill="#15803d" />
      <rect x="88" y="74" width="10" height="22" rx="5" fill="#15803d" />

      {/* Pieds */}
      <rect x="44" y="102" width="12" height="8" rx="4" fill="#0f3d24" />
      <rect x="64" y="102" width="12" height="8" rx="4" fill="#0f3d24" />

      <defs>
        <linearGradient id="headShine" x1="26" y1="32" x2="94" y2="78">
          <stop stopColor="#ffffff" /><stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="bodyShine" x1="34" y1="70" x2="86" y2="104">
          <stop stopColor="#ffffff" /><stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  )
}
