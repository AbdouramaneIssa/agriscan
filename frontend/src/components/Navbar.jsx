import { useState, useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Leaf, Menu, X, Scan, Users, LayoutDashboard, MessageCircle, Home, ChevronDown, Globe, Check } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { db } from '../firebase'
import { collection, query, where, getDocs, Timestamp } from 'firebase/firestore'
import { useLang, LANGUES } from '../i18n'
import Flag from './Flag'

/* ── Sélecteur de langue ── */
function LanguageSwitcher({ mobile = false, dark = false }) {
  const { lang, setLang } = useLang()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const courante = LANGUES.find(l => l.code === lang)

  useEffect(() => {
    // pointerdown couvre la souris ET le tactile (iOS n'émet pas toujours mousedown)
    const onPointer = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', onPointer)
    return () => document.removeEventListener('pointerdown', onPointer)
  }, [])

  const choisir = code => { setLang(code); setOpen(false) }

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(o => !o)} aria-expanded={open}
        className={`flex items-center gap-2 rounded-xl border transition font-medium
          ${dark
            ? 'border-white/20 text-white hover:border-white/40 hover:bg-white/10'
            : 'border-slate-200 text-slate-700 hover:border-leaf-300 hover:bg-leaf-50'}
          ${mobile ? 'w-full justify-between px-4 py-3' : 'px-3 py-2 text-sm'}`}>
        <span className="flex items-center gap-2">
          <Flag code={lang} />
          <span className={mobile ? '' : 'hidden lg:inline'}>{courante?.nom}</span>
          {!mobile && <span className="lg:hidden uppercase text-xs">{courante?.code}</span>}
        </span>
        <ChevronDown size={15} className={`${dark ? 'text-white/60' : 'text-slate-400'} transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      <AnimatePresence>
        {open && (mobile ? (
          /* Mobile : liste dans le flux du menu. Une liste en position absolue serait
             coupée par l'overflow-hidden du menu burger, donc impossible à toucher. */
          <motion.div key="langues-mobile"
            initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden">
            <div className="mt-2 flex flex-col gap-1 rounded-xl bg-white/10 p-1">
              {LANGUES.map(l => (
                <button key={l.code} onClick={() => choisir(l.code)}
                  className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition text-left
                    ${l.code === lang ? 'bg-white text-leaf-800 font-semibold' : 'text-white hover:bg-white/10'}`}>
                  <Flag code={l.code} />
                  <span className="flex-1">{l.nom}</span>
                  {l.code === lang && <Check size={16} className="text-leaf-600" />}
                </button>
              ))}
            </div>
          </motion.div>
        ) : (
          <motion.div key="langues" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
            className="absolute right-0 z-50 mt-2 w-44 bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden">
            <div className="px-3 py-2 border-b border-slate-100 flex items-center gap-2 text-xs font-semibold text-slate-400 uppercase tracking-wide">
              <Globe size={13} /> Langue
            </div>
            {LANGUES.map(l => (
              <button key={l.code} onClick={() => choisir(l.code)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm transition text-left
                  ${l.code === lang ? 'bg-leaf-50 text-leaf-700 font-semibold' : 'text-slate-600 hover:bg-slate-50'}`}>
                <Flag code={l.code} />
                <span className="flex-1">{l.nom}</span>
                {l.code === lang && <Check size={15} className="text-leaf-600" />}
              </button>
            ))}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

export default function Navbar() {
  const [open, setOpen]         = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [unread, setUnread]     = useState(0)
  const location                = useLocation()
  const { t } = useLang()

  const LINKS = [
    { to: '/',           label: t('nav.accueil'),    icon: Home },
    { to: '/diagnostic', label: t('nav.diagnostic'), icon: Scan },
    { to: '/assistant',  label: t('nav.assistant'),  icon: MessageCircle },
    { to: '/dashboard',  label: t('nav.dashboard'),  icon: LayoutDashboard },
    { to: '/communaute', label: t('nav.communaute'), icon: Users },
  ]

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10)
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => { setOpen(false) }, [location])

  // Prévient le robot du chatbot : il se masque tant que le menu burger est ouvert
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('menuMobile', { detail: open }))
  }, [open])

  useEffect(() => {
    const last = localStorage.getItem('lastVisitCommunaute')
    if (!last) return
    const since = new Date(last)
    const q = query(collection(db, 'messages_agri'), where('timestamp', '>', Timestamp.fromDate(since)))
    getDocs(q).then(snap => setUnread(snap.size)).catch(() => {})
  }, [location.pathname])

  return (
    <nav className={`sticky top-0 z-50 bg-gradient-to-r from-leaf-800 via-leaf-700 to-leaf-800 transition-shadow duration-300 ${scrolled ? 'shadow-xl' : 'shadow-md'}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2 group">
            <div className="w-9 h-9 bg-gradient-to-br from-leaf-400 to-maize-400 rounded-xl flex items-center justify-center shadow-md ring-1 ring-white/20 group-hover:scale-105 transition">
              <Leaf size={20} className="text-white" />
            </div>
            <span className="text-xl font-bold text-white">
              Agri<span className="text-maize-300">Scan</span>
            </span>
          </Link>

          {/* Desktop links */}
          <div className="hidden md:flex items-center gap-1">
            {LINKS.map(({ to, label, icon: Icon }) => {
              const active = location.pathname === to
              return (
                <Link key={to} to={to}
                  className={`relative flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-all
                    ${active ? 'text-white bg-white/15' : 'text-leaf-100/80 hover:text-white hover:bg-white/10'}`}>
                  <Icon size={15} />
                  {label}
                  {to === '/communaute' && unread > 0 && (
                    <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs w-4 h-4 rounded-full flex items-center justify-center font-bold">
                      {unread > 9 ? '9+' : unread}
                    </span>
                  )}
                  {active && <motion.div layoutId="nav-indicator" className="absolute bottom-0 left-3 right-3 h-0.5 bg-maize-300 rounded-full" />}
                </Link>
              )
            })}
          </div>

          {/* Langue + CTA + hamburger */}
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden md:block"><LanguageSwitcher dark /></div>
            <Link to="/diagnostic" className="hidden md:flex items-center gap-2 bg-maize-400 hover:bg-maize-300 text-leaf-900 text-sm font-semibold px-4 py-2 rounded-xl transition shadow-md ring-1 ring-white/10">
              <Scan size={15} /> {t('nav.cta')}
            </Link>
            <button onClick={() => setOpen(!open)} className="md:hidden p-2 rounded-lg text-white hover:bg-white/10 transition">
              {open ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </div>

      {/* Liseré d'accent fluo */}
      <div className="h-[3px] bg-gradient-to-r from-leaf-300 via-maize-300 to-leaf-300" />

      {/* Mobile menu */}
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
            className="md:hidden border-t border-white/10 bg-leaf-800 overflow-hidden">
            <div className="px-4 py-3 flex flex-col gap-1">
              {LINKS.map(({ to, label, icon: Icon }) => {
                const active = location.pathname === to
                return (
                  <Link key={to} to={to}
                    className={`relative flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition
                      ${active ? 'bg-white/15 text-white' : 'text-leaf-100/80 hover:bg-white/10 hover:text-white'}`}>
                    <Icon size={17} /> {label}
                    {to === '/communaute' && unread > 0 && (
                      <span className="ml-auto bg-red-500 text-white text-xs px-1.5 py-0.5 rounded-full font-bold">{unread}</span>
                    )}
                  </Link>
                )
              })}
              <div className="mt-2"><LanguageSwitcher mobile dark /></div>
              <Link to="/diagnostic" className="mt-2 flex items-center justify-center gap-2 bg-maize-400 hover:bg-maize-300 text-leaf-900 text-sm font-semibold px-4 py-3 rounded-xl transition">
                <Scan size={16} /> {t('nav.cta')}
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  )
}
