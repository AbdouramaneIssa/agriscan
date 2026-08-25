/**
 * Petits drapeaux SVG (France, Royaume-Uni, Arabie Saoudite).
 * On utilise des SVG plutôt que des emojis-drapeaux car Windows ne les affiche pas.
 */
const FLAGS = {
  fr: (
    <>
      <rect width="8" height="16" fill="#0055A4" />
      <rect x="8" width="8" height="16" fill="#ffffff" />
      <rect x="16" width="8" height="16" fill="#EF4135" />
    </>
  ),
  en: (
    <>
      <rect width="24" height="16" fill="#012169" />
      <path d="M0 0 L24 16 M24 0 L0 16" stroke="#ffffff" strokeWidth="3.2" />
      <path d="M0 0 L24 16 M24 0 L0 16" stroke="#C8102E" strokeWidth="1.6" />
      <rect x="9.5" width="5" height="16" fill="#ffffff" />
      <rect y="5.5" width="24" height="5" fill="#ffffff" />
      <rect x="10.5" width="3" height="16" fill="#C8102E" />
      <rect y="6.5" width="24" height="3" fill="#C8102E" />
    </>
  ),
  ar: (
    <>
      <rect width="24" height="16" fill="#006C35" />
      <rect x="4" y="7.4" width="16" height="1.3" rx="0.6" fill="#ffffff" />
      <rect x="4" y="4.2" width="9" height="1.1" rx="0.5" fill="#ffffff" opacity="0.9" />
    </>
  ),
}

export default function Flag({ code, className = '' }) {
  return (
    <span className={`inline-block overflow-hidden rounded-[3px] ring-1 ring-black/10 shrink-0 ${className}`}
      style={{ width: 22, height: 15, lineHeight: 0 }}>
      <svg viewBox="0 0 24 16" width="22" height="15" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        {FLAGS[code] || FLAGS.fr}
      </svg>
    </span>
  )
}
